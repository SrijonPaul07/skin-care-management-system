"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Chip, ErrorState, Eyebrow, Loading, ProgressBar } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatPrice, GOAL_LABELS } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Ingredient, NamedRef, PrimaryGoal, ProfileData, Sensitivity } from "@/types";

const STEPS = 5;
const BUDGET_MIN = 0;
const BUDGET_MAX = 10000;
const BUDGET_STEP = 100;

/** Friendlier names for some concerns, as worded in the design. */
const CONCERN_LABELS: Record<string, string> = {
  Acne: "Acne & breakouts",
  Dryness: "Dryness / dehydration",
  Oiliness: "Oily shine",
};

const SKIN_TYPE_HINTS: Record<string, string> = {
  Oily: "Shiny by midday, visible pores",
  Dry: "Feels tight, may flake",
  Combination: "Oily T-zone, drier cheeks",
  Normal: "Balanced, rarely reacts",
  Sensitive: "Stings or reddens easily",
};

const SENSITIVITY_OPTIONS: { value: Sensitivity; label: string }[] = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Med" },
  { value: "HIGH", label: "High" },
];

export default function QuizPage() {
  const { data, loading, error, reload } = useApi(() =>
    Promise.all([
      api.get<ProfileData>("/profile"),
      api.get<NamedRef[]>("/skin-types"),
      api.get<NamedRef[]>("/skin-concerns"),
      api.get<Ingredient[]>("/ingredients"),
    ]),
  );
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;
  const [profile, skinTypes, concerns, ingredients] = data;
  return (
    <Quiz
      profile={profile}
      skinTypes={skinTypes.filter((t) => t.name !== "Unknown")}
      concerns={concerns}
      ingredients={ingredients}
    />
  );
}

function Quiz({
  profile,
  skinTypes,
  concerns,
  ingredients,
}: {
  profile: ProfileData;
  skinTypes: NamedRef[];
  concerns: NamedRef[];
  ingredients: Ingredient[];
}) {
  const router = useRouter();
  const { notify } = useToast();
  const p = profile.profile;

  // ?step=3 jumps straight to a step (the "Edit" links on the results page).
  const [step, setStep] = useState(() => {
    const n = Number(new URLSearchParams(window.location.search).get("step"));
    return n >= 1 && n <= STEPS ? n : 1;
  });
  const welcome = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("welcome");
  const [skinTypeId, setSkinTypeId] = useState<number | null>(p?.skin_type_id ?? null);
  const [concernIds, setConcernIds] = useState<number[]>(profile.concerns.map((c) => c.concern_id));
  const [sensitivity, setSensitivity] = useState<Sensitivity>(p?.sensitivity ?? "LOW");
  const [goal, setGoal] = useState<PrimaryGoal | null>(p?.primary_goal ?? null);
  const [budgetMin, setBudgetMin] = useState(p?.budget_min ?? 800);
  const [budgetMax, setBudgetMax] = useState(p?.budget_max ?? 4000);
  const [allergyIds, setAllergyIds] = useState<number[]>(profile.allergies.map((a) => a.ingredient_id));
  const [allergySearch, setAllergySearch] = useState("");
  const [stepError, setStepError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  function next() {
    if (step === 1 && !skinTypeId) return setStepError("Choose the skin type that fits you best.");
    if (step === 3 && !goal) return setStepError("Choose your main goal.");
    setStepError(null);
    setStep((s) => Math.min(STEPS, s + 1));
  }

  async function finish() {
    if (!skinTypeId) return setStep(1);
    if (!goal) return setStep(3);
    setSaving(true);
    try {
      await api.post("/profile/quiz", {
        skin_type_id: skinTypeId,
        concern_ids: concernIds,
        sensitivity,
        primary_goal: goal,
        budget_min: budgetMin,
        budget_max: budgetMax,
        allergy_ids: allergyIds,
      });
      notify("Your skin profile is ready");
      router.push("/quiz/results");
    } catch (err) {
      setStepError(errorMessage(err));
      setSaving(false);
    }
  }

  const skinTypeName = skinTypes.find((t) => t.id === skinTypeId)?.name;
  const filteredIngredients = ingredients.filter((i) => i.name.toLowerCase().includes(allergySearch.trim().toLowerCase()));

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6">
        <div className="flex items-center justify-between gap-3">
          <Eyebrow>
            Step {step} of {STEPS}
          </Eyebrow>
          {step > 1 && (
            <button
              type="button"
              onClick={() => {
                setStepError(null);
                setStep(step - 1);
              }}
              className="min-h-11 rounded-full px-3 text-sm font-semibold text-blush-800 hover:bg-blush-50"
            >
              ← Back
            </button>
          )}
        </div>
        <ProgressBar value={(step / STEPS) * 100} label="Quiz progress" className="mt-2" />
      </div>

      {welcome && step === 1 && (
        <div className="mb-4">
          <Alert tone="info">Welcome to Glowwy! Five quick questions and we&apos;ll build your skin profile.</Alert>
        </div>
      )}

      <div className="rounded-[2rem] bg-white/85 p-6 shadow-sm ring-1 ring-white backdrop-blur sm:p-8">
        {step === 1 && (
          <fieldset>
            <legend className="font-display text-3xl tracking-tight sm:text-4xl">What&apos;s your skin type?</legend>
            <p className="mt-2 text-cream-600">Think about how your skin feels a few hours after washing.</p>
            <div role="radiogroup" aria-label="Skin type" className="mt-6 grid gap-3 sm:grid-cols-2">
              {skinTypes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={skinTypeId === t.id}
                  onClick={() => setSkinTypeId(t.id)}
                  className={`rounded-3xl border-2 p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-600 ${
                    skinTypeId === t.id ? "border-coral-500 bg-coral-50" : "border-cream-200 bg-white hover:border-coral-300"
                  }`}
                >
                  <span className="block font-display text-2xl">{t.name}</span>
                  <span className="block text-sm text-cream-600">{SKIN_TYPE_HINTS[t.name] ?? t.description}</span>
                </button>
              ))}
            </div>
          </fieldset>
        )}

        {step === 2 && (
          <fieldset>
            <legend className="font-display text-3xl tracking-tight sm:text-4xl">What are your main concerns?</legend>
            <p className="mt-2 text-cream-600">Pick as many as you like.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {concerns.map((c) => (
                <Chip
                  key={c.id}
                  role="checkbox"
                  selected={concernIds.includes(c.id)}
                  onClick={() => setConcernIds((l) => toggle(l, c.id))}
                >
                  {CONCERN_LABELS[c.name] ?? c.name}
                </Chip>
              ))}
            </div>
          </fieldset>
        )}

        {step === 3 && (
          <div className="space-y-8">
            <div>
              <h2 className="font-display text-3xl tracking-tight sm:text-4xl">Let&apos;s fine-tune</h2>
              <p className="mt-2 text-cream-600">This helps us pick gentle products and stay within your budget.</p>
            </div>
            <fieldset>
              <legend className="eyebrow">Sensitivity</legend>
              <div role="radiogroup" aria-label="Sensitivity" className="mt-3 grid grid-cols-3 gap-2">
                {SENSITIVITY_OPTIONS.map((o) => (
                  <Chip key={o.value} role="radio" selected={sensitivity === o.value} onClick={() => setSensitivity(o.value)}>
                    {o.label}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="eyebrow">Primary goal</legend>
              <div role="radiogroup" aria-label="Primary goal" className="mt-3 grid grid-cols-2 gap-2">
                {(Object.keys(GOAL_LABELS) as PrimaryGoal[]).map((g) => (
                  <Chip key={g} role="radio" selected={goal === g} onClick={() => setGoal(g)}>
                    {GOAL_LABELS[g]}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="eyebrow">Monthly budget</legend>
              <p className="mt-2 font-display text-3xl tabular-nums" aria-live="polite">
                {formatPrice(budgetMin)} – {formatPrice(budgetMax)}
              </p>
              <div className="mt-3 space-y-3">
                <label className="block text-sm text-cream-700">
                  Minimum
                  <input
                    type="range"
                    className="glow-range mt-1 block w-full"
                    min={BUDGET_MIN}
                    max={BUDGET_MAX}
                    step={BUDGET_STEP}
                    value={budgetMin}
                    aria-valuetext={formatPrice(budgetMin)}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setBudgetMin(v);
                      if (v > budgetMax) setBudgetMax(v);
                    }}
                  />
                </label>
                <label className="block text-sm text-cream-700">
                  Maximum
                  <input
                    type="range"
                    className="glow-range mt-1 block w-full"
                    min={BUDGET_MIN}
                    max={BUDGET_MAX}
                    step={BUDGET_STEP}
                    value={budgetMax}
                    aria-valuetext={formatPrice(budgetMax)}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setBudgetMax(v);
                      if (v < budgetMin) setBudgetMin(v);
                    }}
                  />
                </label>
              </div>
            </fieldset>
          </div>
        )}

        {step === 4 && (
          <fieldset>
            <legend className="font-display text-3xl tracking-tight sm:text-4xl">Any ingredients you react to?</legend>
            <p className="mt-2 text-cream-600">
              We&apos;ll warn you about every product that contains one. Skip if you don&apos;t know of any.
            </p>
            <label className="mt-5 block text-sm font-medium text-cream-800">
              Search ingredients
              <input
                type="search"
                value={allergySearch}
                onChange={(e) => setAllergySearch(e.target.value)}
                className="mt-1 block min-h-11 w-full rounded-xl border border-cream-300 bg-white px-3"
              />
            </label>
            <div className="mt-4 flex max-h-72 flex-wrap gap-2 overflow-y-auto p-1">
              {filteredIngredients.map((i) => (
                <Chip key={i.id} size="sm" role="checkbox" selected={allergyIds.includes(i.id)} onClick={() => setAllergyIds((l) => toggle(l, i.id))}>
                  {i.name}
                </Chip>
              ))}
              {filteredIngredients.length === 0 && <p className="text-sm text-cream-600">No ingredient matches.</p>}
            </div>
          </fieldset>
        )}

        {step === 5 && (
          <div>
            <h2 className="font-display text-3xl tracking-tight sm:text-4xl">Ready to see your profile?</h2>
            <dl className="mt-6 divide-y divide-cream-100">
              {[
                ["Skin type", skinTypeName ?? "Not chosen", 1],
                [
                  "Concerns",
                  concernIds.length
                    ? concerns.filter((c) => concernIds.includes(c.id)).map((c) => CONCERN_LABELS[c.name] ?? c.name).join(", ")
                    : "None",
                  2,
                ],
                ["Sensitivity", SENSITIVITY_OPTIONS.find((o) => o.value === sensitivity)?.label, 3],
                ["Primary goal", goal ? GOAL_LABELS[goal] : "Not chosen", 3],
                ["Budget", `${formatPrice(budgetMin)} – ${formatPrice(budgetMax)}`, 3],
                [
                  "Allergies",
                  allergyIds.length ? ingredients.filter((i) => allergyIds.includes(i.id)).map((i) => i.name).join(", ") : "None",
                  4,
                ],
              ].map(([label, value, target]) => (
                <div key={label as string} className="flex items-start justify-between gap-4 py-3">
                  <div>
                    <dt className="eyebrow">{label}</dt>
                    <dd className="mt-0.5 text-cream-900">{value}</dd>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(target as number)}
                    className="min-h-11 shrink-0 rounded-full px-3 text-sm font-semibold text-blush-800 hover:bg-blush-50"
                  >
                    Edit<span className="sr-only"> {label}</span>
                  </button>
                </div>
              ))}
            </dl>
          </div>
        )}

        {stepError && (
          <div className="mt-6">
            <Alert>{stepError}</Alert>
          </div>
        )}

        <div className="mt-8 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {(step === 2 || step === 4) && (
            <Button variant="ghost" onClick={() => setStep(step + 1)}>
              Skip
            </Button>
          )}
          {step < STEPS ? (
            <Button onClick={next} className="sm:min-w-40">
              Next
            </Button>
          ) : (
            <Button onClick={finish} loading={saving} className="sm:min-w-40">
              Finish Quiz
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
