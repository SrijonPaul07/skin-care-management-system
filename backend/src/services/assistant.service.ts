import Anthropic from '@anthropic-ai/sdk';
import { query, queryOne } from '../db/pool';

/**
 * Glowwy Assistant.
 *
 * - With Claude credentials (ANTHROPIC_API_KEY, or an `ant auth login` profile on a dev machine)
 *   replies come from Claude, grounded in the user's skin profile and the product catalog.
 * - Without them (or if the API is unreachable) a built-in responder answers common
 *   questions straight from the database, so the feature always works for free.
 *
 * It gives general skincare education only: no diagnoses, no prescription advice.
 */

export const DISCLAIMER = 'General skincare education only, not a diagnosis.';

// Claude Opus 5.5 is the default; set ANTHROPIC_MODEL to use another model.
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-opus-5-5';
const HISTORY_LIMIT = 20; // earlier messages sent to Claude as context

type Provider = 'claude' | 'builtin';

/** ASSISTANT_PROVIDER=builtin forces the free responder (tests always use it). */
function claudeEnabled(): boolean {
  return (process.env.ASSISTANT_PROVIDER ?? 'auto') !== 'builtin';
}

// After an auth/connection failure, skip Claude for a while instead of failing every message.
let claudeUnavailableUntil = 0;
let client: Anthropic | null = null;

// ------------------------------------------------------------------
// User context, from the database
// ------------------------------------------------------------------

interface UserContext {
  first_name: string;
  skin_type: string | null;
  sensitivity: string | null;
  primary_goal: string | null;
  budget_min: number | null;
  budget_max: number | null;
  concerns: string[];
  allergies: string[];
  routines: { routine_type: string; steps: string[] }[];
  last_entry: { recorded_date: string; mood: string | null; overall_condition_score: number } | null;
}

async function loadContext(userId: number): Promise<UserContext> {
  const base = await queryOne<Omit<UserContext, 'routines' | 'last_entry'>>(
    `SELECT split_part(u.full_name, ' ', 1) AS first_name, st.name AS skin_type,
            sp.sensitivity, sp.primary_goal, sp.budget_min, sp.budget_max,
            COALESCE((SELECT array_agg(sc.name ORDER BY usc.severity DESC)
                      FROM user_skin_concerns usc JOIN skin_concerns sc ON sc.id = usc.concern_id
                      WHERE usc.user_id = u.id), '{}') AS concerns,
            COALESCE((SELECT array_agg(i.name ORDER BY i.name)
                      FROM user_allergies ua JOIN ingredients i ON i.id = ua.ingredient_id
                      WHERE ua.user_id = u.id), '{}') AS allergies
     FROM users u
     LEFT JOIN skin_profiles sp ON sp.user_id = u.id
     LEFT JOIN skin_types st    ON st.id = sp.skin_type_id
     WHERE u.id = $1`,
    [userId],
  );
  const routines = await query<{ routine_type: string; steps: string[] }>(
    `SELECT r.routine_type, array_agg(p.name ORDER BY rp.step_order) AS steps
     FROM routines r
     JOIN routine_products rp ON rp.routine_id = r.id
     JOIN products p          ON p.id = rp.product_id
     WHERE r.user_id = $1 AND r.is_active AND r.routine_type IN ('MORNING', 'NIGHT')
     GROUP BY r.id, r.routine_type
     ORDER BY r.routine_type`,
    [userId],
  );
  const last_entry = await queryOne<UserContext['last_entry'] & object>(
    `SELECT recorded_date, mood, overall_condition_score FROM progress_records
     WHERE user_id = $1 ORDER BY recorded_date DESC LIMIT 1`,
    [userId],
  );
  return {
    first_name: base?.first_name ?? 'there',
    skin_type: base?.skin_type ?? null,
    sensitivity: base?.sensitivity ?? null,
    primary_goal: base?.primary_goal ?? null,
    budget_min: base?.budget_min ?? null,
    budget_max: base?.budget_max ?? null,
    concerns: base?.concerns ?? [],
    allergies: base?.allergies ?? [],
    routines,
    last_entry,
  };
}

const GOALS: Record<string, string> = {
  CLEAR_SKIN: 'clear skin',
  GLOW: 'glow',
  HYDRATION_REPAIR: 'hydration and barrier repair',
  OIL_CONTROL: 'oil control',
};

const taka = (n: number) => `৳${Math.round(n).toLocaleString('en-US')}`;

// ------------------------------------------------------------------
// Claude
// ------------------------------------------------------------------

const INSTRUCTIONS = `You are Glowwy Assistant, the skincare helper inside the Glowwy app (a skin care management system used in Bangladesh; prices are in Bangladeshi taka, ৳).

How to answer:
- Give practical, general skincare education: routines, layering order, how to use a product, what an ingredient does, what to try for common everyday issues like dryness, oiliness or mild breakouts.
- Personalize with the user's profile below (skin type, concerns, allergies, budget, routines). Never recommend a product that contains one of their listed allergies; if they ask about one, warn them.
- When you suggest products, only suggest products from the Glowwy catalog below, by exact name and price, and prefer ones that fit their skin type and budget.
- You are not a doctor. Never diagnose a condition, never name a prescription medicine or dose. For anything severe, painful, spreading, bleeding, infected, sudden, or lasting more than a few weeks, tell them to see a dermatologist and that they can book a consultation from the Appointments page.
- Keep replies short and friendly: usually 2-5 sentences or a short list, under 150 words. Plain text; simple dashes for lists; no headings, no markdown tables.
- If a question has nothing to do with skin, skincare, or using this app, say briefly that you can only help with skincare.`;

async function catalogText(): Promise<string> {
  const rows = await query<{ name: string; category_name: string; price: number | null; skin_types: string; concerns: string; ingredients: string }>(
    `SELECT name, category_name, price, skin_types, concerns, ingredients
     FROM vw_product_catalog WHERE is_active ORDER BY category_name, name`,
  );
  return rows
    .map((p) => `- ${p.name} (${p.category_name}, ${p.price === null ? 'no price' : taka(p.price)}); suits: ${p.skin_types || 'any'}; best for: ${p.concerns || '-'}; ingredients: ${p.ingredients}`)
    .join('\n');
}

function profileText(c: UserContext): string {
  const lines = [
    `Name: ${c.first_name}`,
    `Skin type: ${c.skin_type ?? 'not set'}`,
    `Sensitivity: ${c.sensitivity?.toLowerCase() ?? 'not set'}`,
    `Main goal: ${c.primary_goal ? GOALS[c.primary_goal] : 'not set'}`,
    `Monthly budget: ${c.budget_min !== null && c.budget_max !== null ? `${taka(c.budget_min)} to ${taka(c.budget_max)}` : 'not set'}`,
    `Concerns: ${c.concerns.join(', ') || 'none listed'}`,
    `Allergies / ingredients to avoid: ${c.allergies.join(', ') || 'none listed'}`,
    ...c.routines.map((r) => `${r.routine_type === 'MORNING' ? 'Morning' : 'Night'} routine: ${r.steps.join(' -> ')}`),
    c.last_entry
      ? `Latest journal entry (${c.last_entry.recorded_date}): overall ${c.last_entry.overall_condition_score}/5${c.last_entry.mood ? `, felt ${c.last_entry.mood.toLowerCase()}` : ''}`
      : 'No journal entries yet',
  ];
  return lines.join('\n');
}

class RefusedError extends Error {}

async function askClaude(userId: number, ctx: UserContext): Promise<string> {
  client ??= new Anthropic(); // credentials from ANTHROPIC_API_KEY or an `ant auth login` profile

  // Conversation so far (the new user message is already saved), oldest first.
  const history = await query<{ role: 'USER' | 'ASSISTANT'; content: string }>(
    `SELECT role, content FROM (
       SELECT id, role, content FROM chat_messages WHERE user_id = $1 ORDER BY id DESC LIMIT $2
     ) recent ORDER BY id`,
    [userId, HISTORY_LIMIT],
  );
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map((m) => ({
    role: m.role === 'USER' ? 'user' : 'assistant',
    content: m.content,
  }));
  while (messages.length > 0 && messages[0].role !== 'user') messages.shift(); // must start with the user

  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: 'low' }, // short chat answers
    // If Claude declines for safety reasons, the API retries on a suitable fallback model.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: [
      // Stable part first and cached: instructions + catalog are the same for every user.
      {
        type: 'text',
        text: `${INSTRUCTIONS}\n\nGlowwy product catalog:\n${await catalogText()}`,
        cache_control: { type: 'ephemeral' },
      },
      { type: 'text', text: `About this user:\n${profileText(ctx)}` },
    ],
    messages,
  });

  if (response.stop_reason === 'refusal') throw new RefusedError();
  const text = response.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
    .trim();
  if (!text) throw new RefusedError();
  return text.slice(0, 4000);
}

// ------------------------------------------------------------------
// Built-in responder (no AI): answers common questions from the database
// ------------------------------------------------------------------

const URGENT =
  /\b(bleed|bleeding|pus|infect|infected|swell|swelling|swollen|blister|burn(ing)?|severe|spreading|fever|painful|pain|hives|can'?t breathe)\b/i;

const CATEGORY_WORDS: [RegExp, string][] = [
  [/moisturi[sz]er|cream|gel cream/i, 'Moisturizer'],
  [/cleanser|face ?wash/i, 'Cleanser'],
  [/serum/i, 'Serum'],
  [/toner/i, 'Toner'],
  [/sunscreen|spf|sun ?block/i, 'Sunscreen'],
  [/exfoliant|exfoliat/i, 'Exfoliant'],
  [/mask/i, 'Face mask'],
  [/eye/i, 'Eye care'],
];

async function suggestProducts(userId: number, category: string | null, ctx: UserContext): Promise<string> {
  const rows = await query<{ name: string; price: number; category_name: string }>(
    `SELECT p.name, p.price, c.name AS category_name
     FROM products p
     JOIN product_categories c ON c.id = p.category_id
     LEFT JOIN skin_profiles sp ON sp.user_id = $1
     WHERE p.is_active AND p.price IS NOT NULL
       AND ($2::text IS NULL OR c.name = $2)
       AND (sp.skin_type_id IS NULL OR EXISTS (
             SELECT 1 FROM product_skin_types pst
             WHERE pst.product_id = p.id AND pst.skin_type_id = sp.skin_type_id))
       AND p.price BETWEEN COALESCE(sp.budget_min, 0) AND COALESCE(sp.budget_max, p.price)
       AND NOT EXISTS (
             SELECT 1 FROM product_ingredients pi
             JOIN user_allergies ua ON ua.ingredient_id = pi.ingredient_id
             WHERE pi.product_id = p.id AND ua.user_id = $1)
     ORDER BY (SELECT COUNT(*) FROM product_concerns pc
               JOIN user_skin_concerns usc ON usc.concern_id = pc.concern_id AND usc.user_id = $1
               WHERE pc.product_id = p.id) DESC,
              p.price
     LIMIT 3`,
    [userId, category],
  );
  const what = category ? category.toLowerCase() : 'product';
  if (rows.length === 0) {
    return `I couldn't find a ${what} that fits your skin type, budget and allergies right now. Try widening your budget in the skin quiz, or browse Products with fewer filters.`;
  }
  const budget =
    ctx.budget_min !== null && ctx.budget_max !== null ? ` within your ${taka(ctx.budget_min)}-${taka(ctx.budget_max)} budget` : '';
  const fit = ctx.skin_type ? ` for ${ctx.skin_type.toLowerCase()} skin` : '';
  const avoid = ctx.allergies.length ? `, and none contain ${ctx.allergies.join(' or ')}` : '';
  return [
    `Here ${rows.length === 1 ? 'is a pick' : 'are some picks'}${fit}${budget}${avoid}:`,
    ...rows.map((r) => `- ${r.name} (${r.category_name}), ${taka(r.price)}`),
    'Patch test anything new on a small area for a couple of days first.',
  ].join('\n');
}

const LAYERING = [
  'A simple order is thinnest to thickest:',
  '- Morning: cleanser -> toner -> serum -> moisturizer -> sunscreen (always last).',
  '- Night: cleanser -> toner -> treatment or serum -> moisturizer.',
  'Let each layer sink in for about a minute. Use strong actives like retinol and exfoliating acids on different nights, not together.',
].join('\n');

const AVOID_BY_TYPE: Record<string, string> = {
  Dry: 'drying alcohol (Alcohol Denat.) and strong foaming cleansers',
  Oily: 'very heavy oils and thick butters on oily areas',
  Combination: 'heavy creams on the T-zone and harsh scrubs on the cheeks',
  Sensitive: 'fragrance, drying alcohol and strong acids or retinol until your skin is calm',
  Normal: 'over-exfoliating; more products is not always better',
};

async function builtinReply(userId: number, text: string, ctx: UserContext): Promise<string> {
  const t = text.toLowerCase();

  if (URGENT.test(text)) {
    return 'That sounds like it needs a professional look. Please stop using any new product and see a dermatologist soon. You can book a consultation from the Appointments page. If it is severe or spreading fast, get medical help straight away.';
  }
  if (/^(hi|hello|hey|salam|assalamu|good (morning|afternoon|evening))\b/.test(t)) {
    return `Hi ${ctx.first_name}! How can I help your skin today? You can ask about products for your budget, how to layer your routine, or ingredients to avoid.`;
  }
  if (/budget|afford|cheap|price|recommend|suggest|which .*(buy|use)|best .*for me|fits? my/.test(t)) {
    const category = CATEGORY_WORDS.find(([re]) => re.test(t))?.[1] ?? null;
    return suggestProducts(userId, category, ctx);
  }
  if (/layer|order|which (one )?first|apply first|sequence/.test(t)) {
    const mine = ctx.routines.find((r) => r.routine_type === 'MORNING');
    return mine ? `${LAYERING}\nYour morning routine already follows this: ${mine.steps.join(' -> ')}.` : LAYERING;
  }
  if (/avoid|ingredient|allerg|irritat|react/.test(t)) {
    const parts = [];
    if (ctx.allergies.length) parts.push(`You listed ${ctx.allergies.join(', ')} as allergies; Glowwy flags every product that contains them.`);
    if (ctx.skin_type && AVOID_BY_TYPE[ctx.skin_type]) parts.push(`For ${ctx.skin_type.toLowerCase()} skin, go easy on ${AVOID_BY_TYPE[ctx.skin_type]}.`);
    parts.push('Add new products one at a time and patch test first, so you know what caused a reaction.');
    return parts.join(' ');
  }
  if (/dry|tight|flak/.test(t) && /cleans|wash/.test(t)) {
    return 'Try a low-foam cleanser, use lukewarm water instead of hot, and pat dry. Apply moisturizer while your skin is still slightly damp to lock the water in.';
  }
  if (/dry|dehydrat|tight|flak/.test(t)) {
    return 'For dryness: a gentle cleanser, a hydrating serum (hyaluronic acid or glycerin) on damp skin, then a moisturizer with ceramides. Avoid hot water and drying alcohol. ' +
      (await suggestProducts(userId, 'Moisturizer', ctx));
  }
  if (/acne|pimple|breakout|spot|blackhead|pore/.test(t)) {
    return 'For mild breakouts: cleanse twice a day gently, use a niacinamide or salicylic acid product, keep using a light moisturizer, and do not pick. Give a new product 6-8 weeks. If breakouts are painful, deep or leave scars, please see a dermatologist.';
  }
  if (/oil|shin|greasy/.test(t)) {
    return 'For oiliness: a gentle gel cleanser, a light gel moisturizer (skipping moisturizer can make skin oilier), and niacinamide can help with shine. A clay mask once a week is enough.';
  }
  if (/sunscreen|spf|sun/.test(t)) {
    return 'Use sunscreen every morning as the last step, about two finger lengths for face and neck, and reapply every 2 hours outdoors. SPF 30 or higher is a good everyday choice.';
  }
  if (/redness|red|sensitive|sting/.test(t)) {
    return 'For redness or sensitivity: keep the routine short, choose fragrance-free products with soothing ingredients like centella or panthenol, and pause exfoliants and retinol. If redness lasts or burns, see a dermatologist.';
  }
  if (/routine|start|beginner|basic/.test(t)) {
    return 'A good basic routine is three steps: a gentle cleanser, a moisturizer for your skin type, and sunscreen in the morning. Add one treatment serum for your main concern once that feels easy. You can build and track it on the Routine page.';
  }
  if (/appointment|doctor|dermatolog|consult/.test(t)) {
    return 'You can request a free consultation on the Appointments page. Pick a date and a 30-minute slot, and the clinic will confirm it.';
  }
  if (/order|deliver|cart|cash/.test(t)) {
    return 'Your orders are on the Orders page. Glowwy uses cash on delivery, and you can cancel an order until the clinic confirms it.';
  }
  return `I can help with skincare questions like these:\n- What moisturizer fits my budget?\n- How do I layer products?\n- What ingredients should I avoid?\n- My skin feels dry after cleansing.`;
}

// ------------------------------------------------------------------
// Entry point
// ------------------------------------------------------------------

export async function reply(userId: number, text: string): Promise<{ text: string; provider: Provider }> {
  const ctx = await loadContext(userId);

  if (claudeEnabled() && Date.now() >= claudeUnavailableUntil) {
    try {
      return { text: await askClaude(userId, ctx), provider: 'claude' };
    } catch (err) {
      if (err instanceof RefusedError) {
        return {
          text: "I can't help with that one. I can answer questions about skincare, your routine and products. For medical concerns, please book a consultation.",
          provider: 'claude',
        };
      }
      // Most specific first. Any failure falls back to the built-in responder.
      if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
        console.warn('Glowwy Assistant: Claude credentials are missing or invalid; using built-in replies.');
        claudeUnavailableUntil = Date.now() + 10 * 60_000;
      } else if (err instanceof Anthropic.RateLimitError) {
        console.warn('Glowwy Assistant: Claude rate limit reached; using built-in replies for a minute.');
        claudeUnavailableUntil = Date.now() + 60_000;
      } else if (err instanceof Anthropic.APIConnectionError) {
        console.warn('Glowwy Assistant: cannot reach the Claude API; using built-in replies.');
        claudeUnavailableUntil = Date.now() + 2 * 60_000;
      } else if (err instanceof Anthropic.APIError) {
        console.warn(`Glowwy Assistant: Claude API error ${err.status}; using a built-in reply.`);
      } else {
        // No credentials configured at all: the SDK throws before sending.
        console.warn(`Glowwy Assistant: Claude is not configured (${(err as Error).message}); using built-in replies.`);
        claudeUnavailableUntil = Date.now() + 10 * 60_000;
      }
    }
  }
  return { text: await builtinReply(userId, text, ctx), provider: 'builtin' };
}

/** Which kind of replies the user will get right now (shown in the chat header). */
export function currentMode(): Provider {
  return claudeEnabled() && Date.now() >= claudeUnavailableUntil ? 'claude' : 'builtin';
}
