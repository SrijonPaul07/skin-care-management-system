import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { PoolClient } from 'pg';
import { pool, withTransaction } from './pool';

/**
 * Seeds the database:
 *  1. reference + catalog data from database/seed/*.sql
 *  2. one admin and three demo users (passwords come from .env, never hard-coded)
 *     with profiles, allergies, products, routines, progress and appointments.
 * Running it twice is safe: existing users are skipped.
 */
const SEED_DIR = path.resolve(__dirname, '../../../database/seed');

interface DemoUser {
  fullName: string;
  email: string;
  gender: 'FEMALE' | 'MALE';
  dob: string;
  skinType: string;
  notes: string;
  concerns: [string, number][];
  allergies: string[];
  products: { name: string; status: string; rating: number | null; daysAgo: number }[];
  morning: string[];
  night: string[];
  /** overall scores, oldest first, one record every 10 days */
  scores: number[];
}

const demoUsers: DemoUser[] = [
  {
    fullName: 'Ayesha Rahman',
    email: 'ayesha@example.com',
    gender: 'FEMALE',
    dob: '2002-04-11',
    skinType: 'Combination',
    notes: 'Oily T-zone, breakouts before exams.',
    concerns: [['Acne', 4], ['Oiliness', 3], ['Dark spots', 2]],
    allergies: ['Fragrance'],
    products: [
      { name: 'Clarifying Gel Cleanser', status: 'FINISHED', rating: 2, daysAgo: 90 },
      { name: 'Gentle Foam Cleanser', status: 'CURRENT', rating: 4, daysAgo: 45 },
      { name: 'Niacinamide 10% Serum', status: 'CURRENT', rating: 5, daysAgo: 45 },
      { name: 'Mineral Shield SPF 50', status: 'CURRENT', rating: 4, daysAgo: 40 },
      { name: 'Blemish Spot Gel', status: 'PAUSED', rating: 3, daysAgo: 30 },
    ],
    morning: ['Gentle Foam Cleanser', 'Niacinamide 10% Serum', 'Oil-Free Water Gel', 'Mineral Shield SPF 50'],
    night: ['Gentle Foam Cleanser', 'Hyaluronic Water Serum', 'Blemish Spot Gel'],
    scores: [2, 2, 3, 3, 4, 4],
  },
  {
    fullName: 'Rahim Chowdhury',
    email: 'rahim@example.com',
    gender: 'MALE',
    dob: '1999-09-23',
    skinType: 'Dry',
    notes: 'Skin gets flaky in winter.',
    concerns: [['Dryness', 4], ['Uneven texture', 2]],
    allergies: ['Alcohol Denat.'],
    products: [
      { name: 'Gentle Foam Cleanser', status: 'CURRENT', rating: 5, daysAgo: 60 },
      { name: 'Barrier Repair Cream', status: 'CURRENT', rating: 5, daysAgo: 60 },
      { name: 'Hyaluronic Water Serum', status: 'CURRENT', rating: 4, daysAgo: 30 },
    ],
    morning: ['Gentle Foam Cleanser', 'Hyaluronic Water Serum', 'Mineral Shield SPF 50'],
    night: ['Gentle Foam Cleanser', 'Barrier Repair Cream'],
    scores: [2, 3, 3, 3, 4],
  },
  {
    fullName: 'Nadia Islam',
    email: 'nadia@example.com',
    gender: 'FEMALE',
    dob: '2001-01-30',
    skinType: 'Sensitive',
    notes: 'Cheeks turn red with new products.',
    concerns: [['Redness', 4], ['Sensitivity', 4]],
    allergies: ['Fragrance', 'Tea Tree Oil'],
    products: [
      { name: 'Calm Cica Moisturizer', status: 'CURRENT', rating: 5, daysAgo: 50 },
      { name: 'Redness Relief Cream', status: 'CURRENT', rating: 4, daysAgo: 25 },
      { name: 'Hydra Balance Toner', status: 'DISCONTINUED', rating: 2, daysAgo: 80 },
    ],
    morning: ['Gentle Foam Cleanser', 'Calm Cica Moisturizer', 'Mineral Shield SPF 50'],
    night: ['Gentle Foam Cleanser', 'Redness Relief Cream', 'Calm Cica Moisturizer'],
    scores: [3, 2, 3, 4],
  },
];

/** Glowwy extras per demo user: quiz answers, phone, wishlist and a past order. */
const glowwyExtras: Record<
  string,
  {
    phone: string;
    sensitivity: 'LOW' | 'MEDIUM' | 'HIGH';
    goal: 'CLEAR_SKIN' | 'GLOW' | 'HYDRATION_REPAIR' | 'OIL_CONTROL';
    budget: [number, number];
    wishlist: string[];
    order: string[];
    moods: string[]; // oldest first, matches the progress records
    reviewLatest: boolean;
  }
> = {
  'ayesha@example.com': {
    phone: '01711000001',
    sensitivity: 'LOW',
    goal: 'CLEAR_SKIN',
    budget: [800, 4000],
    wishlist: ['Barrier Repair Serum', 'Daily Dew SPF 50'],
    order: ['Niacinamide 10% Serum', 'Mineral Shield SPF 50'],
    moods: ['IRRITATED', 'DRY', 'CALM', 'CALM', 'HAPPY', 'HAPPY'],
    reviewLatest: false,
  },
  'rahim@example.com': {
    phone: '01711000002',
    sensitivity: 'MEDIUM',
    goal: 'HYDRATION_REPAIR',
    budget: [500, 3000],
    wishlist: ['Cloud Gel Cream'],
    order: ['Barrier Repair Cream'],
    moods: ['DRY', 'DRY', 'CALM', 'CALM', 'HAPPY'],
    reviewLatest: false,
  },
  'nadia@example.com': {
    phone: '01711000003',
    sensitivity: 'HIGH',
    goal: 'GLOW',
    budget: [1000, 5000],
    wishlist: ['Calm Cloud Cleanser', 'Barrier Repair Serum'],
    order: ['Calm Cica Moisturizer', 'Calm Cloud Cleanser'],
    moods: ['IRRITATED', 'IRRITATED', 'CALM', 'HAPPY'],
    reviewLatest: true,
  },
};

/**
 * Adds the Glowwy demo data. Safe to run on an existing database: each part
 * only runs if the user does not have that data yet.
 */
async function seedGlowwyExtras(client: PoolClient, email: string) {
  const x = glowwyExtras[email];
  const u = await client.query<{ id: number }>('SELECT id FROM users WHERE email = $1', [email]);
  if (!x || !u.rows[0]) return;
  const userId = u.rows[0].id;

  await client.query('UPDATE users SET phone = $2 WHERE id = $1 AND phone IS NULL', [userId, x.phone]);
  await client.query(
    `UPDATE skin_profiles
     SET sensitivity = $2, primary_goal = $3, budget_min = $4, budget_max = $5,
         quiz_completed_at = CURRENT_TIMESTAMP - INTERVAL '30 days'
     WHERE user_id = $1 AND quiz_completed_at IS NULL`,
    [userId, x.sensitivity, x.goal, x.budget[0], x.budget[1]],
  );

  await client.query(
    `INSERT INTO wishlist_items (user_id, product_id)
     SELECT $1, id FROM products WHERE name = ANY($2::text[])
     ON CONFLICT DO NOTHING`,
    [userId, x.wishlist],
  );

  const hasOrders = await client.query('SELECT 1 FROM orders WHERE user_id = $1 LIMIT 1', [userId]);
  if (hasOrders.rowCount === 0) {
    const name = await client.query<{ full_name: string }>('SELECT full_name FROM users WHERE id = $1', [userId]);
    const order = await client.query<{ id: number }>(
      `INSERT INTO orders (user_id, status, total_amount, shipping_name, shipping_phone, shipping_address, created_at)
       SELECT $1, 'DELIVERED', SUM(price), $2, $3, 'House 12, Road 5, Dhanmondi, Dhaka',
              CURRENT_TIMESTAMP - INTERVAL '25 days'
       FROM products WHERE name = ANY($4::text[])
       RETURNING id`,
      [userId, name.rows[0].full_name, x.phone, x.order],
    );
    await client.query(
      `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
       SELECT $1, id, 1, price FROM products WHERE name = ANY($2::text[])`,
      [order.rows[0].id, x.order],
    );
  }

  // Moods for the journal entries, oldest first. The latest entry may ask the clinic for a review.
  await client.query(
    `UPDATE progress_records pr
     SET mood = m.mood
     FROM (
       SELECT id, ROW_NUMBER() OVER (ORDER BY recorded_date) AS n
       FROM progress_records WHERE user_id = $1
     ) ranked
     JOIN unnest($2::text[]) WITH ORDINALITY AS m(mood, n) ON m.n = ranked.n
     WHERE pr.id = ranked.id AND pr.mood IS NULL`,
    [userId, x.moods],
  );
  if (x.reviewLatest) {
    await client.query(
      `UPDATE progress_records
       SET review_requested = TRUE, irritation_level = 4,
           notes = COALESCE(notes, 'Cheeks stung after trying a new toner.')
       WHERE id = (SELECT id FROM progress_records WHERE user_id = $1 ORDER BY recorded_date DESC LIMIT 1)
         AND NOT review_requested`,
      [userId],
    );
  }

  // Routine check-ins: all of yesterday's morning steps, and the first steps of today.
  const hasLogs = await client.query(
    `SELECT 1 FROM routine_step_logs l
     JOIN routine_products rp ON rp.id = l.routine_product_id
     JOIN routines r ON r.id = rp.routine_id
     WHERE r.user_id = $1 LIMIT 1`,
    [userId],
  );
  if (hasLogs.rowCount === 0) {
    await client.query(
      `INSERT INTO routine_step_logs (routine_product_id, log_date)
       SELECT rp.id, d.day
       FROM routine_products rp
       JOIN routines r ON r.id = rp.routine_id
       CROSS JOIN (VALUES (CURRENT_DATE - 1, 99), (CURRENT_DATE, 2)) AS d(day, max_step)
       WHERE r.user_id = $1 AND r.routine_type = 'MORNING' AND rp.step_order <= d.max_step
       ON CONFLICT DO NOTHING`,
      [userId],
    );
  }
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.startsWith('choose_')) {
    throw new Error(`Set ${name} in backend/.env before seeding.`);
  }
  return value;
}

async function insertUser(
  client: PoolClient,
  fullName: string,
  email: string,
  passwordHash: string,
  role: 'USER' | 'ADMIN',
  extra: { gender?: string; dob?: string } = {},
): Promise<number | null> {
  const res = await client.query<{ id: number }>(
    `INSERT INTO users (full_name, email, password_hash, role, gender, date_of_birth)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [fullName, email, passwordHash, role, extra.gender ?? null, extra.dob ?? null],
  );
  return res.rows[0]?.id ?? null;
}

async function seedDemoUser(client: PoolClient, u: DemoUser, userId: number, index: number) {
  await client.query(
    `INSERT INTO skin_profiles (user_id, skin_type_id, notes)
     SELECT $1, id, $3 FROM skin_types WHERE name = $2`,
    [userId, u.skinType, u.notes],
  );

  for (const [concern, severity] of u.concerns) {
    await client.query(
      `INSERT INTO user_skin_concerns (user_id, concern_id, severity)
       SELECT $1, id, $3 FROM skin_concerns WHERE name = $2`,
      [userId, concern, severity],
    );
  }

  for (const ingredient of u.allergies) {
    await client.query(
      `INSERT INTO user_allergies (user_id, ingredient_id)
       SELECT $1, id FROM ingredients WHERE name = $2`,
      [userId, ingredient],
    );
  }

  for (const p of u.products) {
    await client.query(
      `INSERT INTO user_products (user_id, product_id, start_date, end_date, status, frequency, rating)
       SELECT $1, id,
              CURRENT_DATE - $3::int,
              CASE WHEN $4 IN ('FINISHED','DISCONTINUED') THEN CURRENT_DATE - ($3::int / 3) END,
              $4, 'Daily', $5
       FROM products WHERE name = $2`,
      [userId, p.name, p.daysAgo, p.status, p.rating],
    );
  }

  const routines: [string, 'MORNING' | 'NIGHT', string[]][] = [
    ['Morning Routine', 'MORNING', u.morning],
    ['Night Routine', 'NIGHT', u.night],
  ];
  for (const [name, type, steps] of routines) {
    const r = await client.query<{ id: number }>(
      `INSERT INTO routines (user_id, name, routine_type) VALUES ($1, $2, $3) RETURNING id`,
      [userId, name, type],
    );
    for (let i = 0; i < steps.length; i++) {
      await client.query(
        `INSERT INTO routine_products (routine_id, product_id, step_order, frequency)
         SELECT $1, id, $3, 'Daily' FROM products WHERE name = $2`,
        [r.rows[0].id, steps[i], i + 1],
      );
    }
  }

  const n = u.scores.length;
  for (let i = 0; i < n; i++) {
    const score = u.scores[i];
    await client.query(
      `INSERT INTO progress_records
         (user_id, recorded_date, acne_severity, dryness_level, oiliness_level,
          redness_level, overall_condition_score, notes)
       VALUES ($1, CURRENT_DATE - $2::int, $3, $4, $5, $6, $7, $8)`,
      [
        userId,
        (n - 1 - i) * 10,
        Math.max(1, 6 - score),
        Math.max(1, 5 - score),
        Math.max(1, 5 - score),
        Math.max(1, 5 - score),
        score,
        i === n - 1 ? 'Latest check-in' : null,
      ],
    );
  }

  // One past completed visit and one upcoming request per user.
  // Times differ per user so no two appointments share a slot.
  const pastTime = ['10:00', '11:30', '14:00'][index % 3];
  const futureTime = ['10:30', '12:00', '15:30'][index % 3];
  await client.query(
    `INSERT INTO appointments (user_id, appointment_date, appointment_time, reason, status)
     VALUES ($1, CURRENT_DATE - 20, $2, 'Routine review', 'COMPLETED')`,
    [userId, pastTime],
  );
  await client.query(
    `INSERT INTO appointments (user_id, appointment_date, appointment_time, reason, status)
     VALUES ($1, CURRENT_DATE + $2::int, $3, $4, $5)`,
    [
      userId,
      3 + index * 2,
      futureTime,
      index === 0 ? 'Breakouts are not improving' : 'Follow-up on new routine',
      index === 1 ? 'CONFIRMED' : 'REQUESTED',
    ],
  );
}

export async function runSeed(log = console.log): Promise<void> {
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@scms.local').toLowerCase();
  const adminPassword = requireEnv('SEED_ADMIN_PASSWORD');
  const demoPassword = requireEnv('SEED_DEMO_PASSWORD');

  const files = fs.readdirSync(SEED_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    await pool.query(fs.readFileSync(path.join(SEED_DIR, file), 'utf8'));
    log(`  loaded ${file}`);
  }

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const demoHash = await bcrypt.hash(demoPassword, 10);

  await withTransaction(async (client) => {
    const adminId = await insertUser(client, 'System Admin', adminEmail, adminHash, 'ADMIN');
    log(adminId ? `  created admin ${adminEmail}` : `  admin ${adminEmail} already exists`);

    for (let i = 0; i < demoUsers.length; i++) {
      const u = demoUsers[i];
      const id = await insertUser(client, u.fullName, u.email, demoHash, 'USER', {
        gender: u.gender,
        dob: u.dob,
      });
      if (id === null) {
        log(`  demo user ${u.email} already exists, skipped`);
        continue;
      }
      await seedDemoUser(client, u, id, i);
      await client.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
         VALUES ($1, 'USER_REGISTERED', 'user', $1, '{"source":"seed"}')`,
        [id],
      );
      log(`  created demo user ${u.email}`);
    }

    for (const u of demoUsers) await seedGlowwyExtras(client, u.email);
    log('  Glowwy demo data is in place');
  });
}

if (require.main === module) {
  console.log('Seeding database...');
  runSeed()
    .then(() => console.log('Done.'))
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
