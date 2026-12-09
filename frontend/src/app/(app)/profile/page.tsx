"use client";

import { useMemo, useState } from "react";
import { Alert, Button, ButtonLink, Card, ErrorState, Eyebrow, Loading, PageHeader, ScorePicker, TextArea, TextField } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { formatBudget, GOAL_LABELS, SENSITIVITY_LABELS } from "@/lib/format";
import { useToast } from "@/context/ToastContext";
import { api, ApiError, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { Ingredient, NamedRef, ProfileData } from "@/types";

interface LoadedData {
  profile: ProfileData;
  skinTypes: NamedRef[];
  concerns: NamedRef[];
  ingredients: Ingredient[];
}

export default function ProfilePage() {
  const { data, loading, error, reload } = useApi<LoadedData>(async () => {
    const [profile, skinTypes, concerns, ingredients] = await Promise.all([
      api.get<ProfileData>("/profile"),
      api.get<NamedRef[]>("/skin-types"),
      api.get<NamedRef[]>("/skin-concerns"),
      api.get<Ingredient[]>("/ingredients"),
    ]);
    return { profile, skinTypes, concerns, ingredients };
  });

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;
  return (
    <div className="space-y-8">
      <QuizSummary profile={data.profile} />
      <ProfileForm data={data} onSaved={reload} />
      <AccountSection />
    </div>
  );
}

/** The quiz answers at a glance, with a link to retake it. */
function QuizSummary({ profile }: { profile: ProfileData }) {
  const p = profile.profile;
  return (
    <section aria-labelledby="quiz-summary" className="rounded-[2rem] bg-linear-to-br from-blush-100 via-white/80 to-coral-50 p-6 ring-1 ring-white">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Eyebrow>Skin quiz</Eyebrow>
          <h2 id="quiz-summary" className="font-display text-3xl">
            {p?.skin_type ? `${p.skin_type} skin` : "Take the skin quiz"}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {p?.quiz_completed_at && (
            <ButtonLink href="/quiz/results" variant="secondary">
              View results
            </ButtonLink>
          )}
          <ButtonLink href="/quiz" variant="outline">
            {p?.quiz_completed_at ? "Retake Quiz" : "Start the quiz"}
          </ButtonLink>
        </div>
      </div>
      {p?.quiz_completed_at && (
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="eyebrow">Sensitivity</dt>
            <dd className="text-cream-900">{p.sensitivity ? SENSITIVITY_LABELS[p.sensitivity] : "—"}</dd>
          </div>
          <div>
            <dt className="eyebrow">Primary goal</dt>
            <dd className="text-cream-900">{p.primary_goal ? GOAL_LABELS[p.primary_goal] : "—"}</dd>
          </div>
          <div>
            <dt className="eyebrow">Monthly budget</dt>
            <dd className="text-cream-900">{formatBudget(p.budget_min, p.budget_max)}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}

/** Account details and password change (e.g. after the clinic reset it). */
function AccountSection() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function change(e: React.FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!current) found.current_password = "Enter your current password";
    if (next.length < 8) found.new_password = "Use at least 8 characters";
    else if (!/[A-Za-z]/.test(next) || !/[0-9]/.test(next)) found.new_password = "Use at least one letter and one number";
    if (confirm !== next) found.confirm = "Passwords do not match";
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await api.put("/auth/password", { current_password: current, new_password: next });
      notify("Password changed");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      else notify(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="account" className="grid gap-4 lg:grid-cols-2">
      <Card>
        <h2 id="account" className="font-display text-2xl">
          Account
        </h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-cream-600">Name</dt>
            <dd className="font-medium">{user?.full_name}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-cream-600">Email</dt>
            <dd className="font-medium">{user?.email}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-cream-600">Phone</dt>
            <dd className="font-medium">{user?.phone ?? "—"}</dd>
          </div>
        </dl>
      </Card>
      <Card>
        <h2 className="font-display text-2xl">Change password</h2>
        <form onSubmit={change} noValidate className="mt-3 space-y-3">
          <TextField label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.current_password} required />
          <TextField label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.new_password} hint="At least 8 characters, with a letter and a number" required />
          <TextField label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} required />
          <Button type="submit" loading={busy}>
            Change password
          </Button>
        </form>
      </Card>
    </section>
  );
}

function ProfileForm({ data, onSaved }: { data: LoadedData; onSaved: () => void }) {
  const { notify } = useToast();
  const [skinTypeId, setSkinTypeId] = useState<number | null>(data.profile.profile?.skin_type_id ?? null);
  const [notes, setNotes] = useState(data.profile.profile?.notes ?? "");
  // concern id -> severity
  const [concerns, setConcerns] = useState<Record<number, number>>(
    Object.fromEntries(data.profile.concerns.map((c) => [c.concern_id, c.severity])),
  );
  const [allergies, setAllergies] = useState<Set<number>>(new Set(data.profile.allergies.map((a) => a.ingredient_id)));
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  // This form only renders in the browser (after the session check), so window is available.
  const [welcome, setWelcome] = useState(() => new URLSearchParams(window.location.search).has("welcome"));

  const filteredIngredients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? data.ingredients.filter((i) => i.name.toLowerCase().includes(q)) : data.ingredients;
  }, [search, data.ingredients]);

  function toggleConcern(id: number) {
    setConcerns((c) => {
      const next = { ...c };
      if (id in next) delete next[id];
      else next[id] = 3;
      return next;
    });
  }

  function toggleAllergy(id: number) {
    setAllergies((a) => {
      const next = new Set(a);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      await api.put("/profile", { skin_type_id: skinTypeId, notes: notes.trim() || null });
      await api.put("/profile/concerns", {
        concerns: Object.entries(concerns).map(([id, severity]) => ({ concern_id: Number(id), severity })),
      });
      await api.put("/profile/allergies", { ingredient_ids: [...allergies] });
      notify("Profile saved");
      setWelcome(false);
      onSaved();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <PageHeader
        title="Skin profile details"
        description="Fine-tune your skin type, how strong each concern is, and the ingredients you react to."
        actions={
          <Button type="submit" loading={saving}>
            Save profile
          </Button>
        }
      />
      {welcome && (
        <Alert tone="info">Welcome! Start by choosing your skin type and any ingredients you react to.</Alert>
      )}
      {formError && <Alert>{formError}</Alert>}

      <Card>
        <fieldset>
          <legend className="font-display text-lg font-semibold">Skin type</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.skinTypes.map((t) => (
              <label
                key={t.id}
                className={`flex cursor-pointer gap-3 rounded-lg border p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blush-600 ${
                  skinTypeId === t.id ? "border-blush-700 bg-blush-50" : "border-cream-200 hover:bg-cream-50"
                }`}
              >
                <input
                  type="radio"
                  name="skin_type"
                  className="mt-1 h-4 w-4 accent-blush-700"
                  checked={skinTypeId === t.id}
                  onChange={() => setSkinTypeId(t.id)}
                />
                <span>
                  <span className="block font-semibold">{t.name}</span>
                  <span className="block text-sm text-cream-600">{t.description}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-5">
          <TextArea
            label="Notes"
            value={notes}
            maxLength={2000}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="For example: gets oily by midday, flaky in winter"
          />
        </div>
      </Card>

      <Card>
        <fieldset>
          <legend className="font-display text-lg font-semibold">Skin concerns</legend>
          <p className="mt-1 text-sm text-cream-600">Tick what you notice and rate how strong it is.</p>
          <ul className="mt-4 divide-y divide-cream-100">
            {data.concerns.map((c) => {
              const checked = c.id in concerns;
              return (
                <li key={c.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-start sm:justify-between">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-blush-700"
                      checked={checked}
                      onChange={() => toggleConcern(c.id)}
                    />
                    <span>
                      <span className="block font-semibold">{c.name}</span>
                      <span className="block text-sm text-cream-600">{c.description}</span>
                    </span>
                  </label>
                  {checked && (
                    <div className="pl-7 sm:pl-0">
                      <ScorePicker
                        label={`How strong is your ${c.name.toLowerCase()}?`}
                        value={concerns[c.id]}
                        onChange={(v) => setConcerns((all) => ({ ...all, [c.id]: v ?? 3 }))}
                        lowLabel="Mild"
                        highLabel="Severe"
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </fieldset>
      </Card>

      <Card>
        <fieldset>
          <legend className="font-display text-lg font-semibold">Allergies and sensitivities</legend>
          <p className="mt-1 text-sm text-cream-600">
            Products containing these ingredients will show a warning. {allergies.size} selected.
          </p>
          {allergies.size > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2" aria-label="Selected allergies">
              {data.ingredients
                .filter((i) => allergies.has(i.id))
                .map((i) => (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => toggleAllergy(i.id)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-full bg-rose-100 px-3 text-sm font-semibold text-rose-900 hover:bg-rose-200"
                      aria-label={`Remove ${i.name}`}
                    >
                      {i.name} <span aria-hidden="true">✕</span>
                    </button>
                  </li>
                ))}
            </ul>
          )}
          <div className="mt-4 max-w-sm">
            <label htmlFor="ingredient-search" className="block text-sm font-medium text-cream-800">
              Find an ingredient
            </label>
            <input
              id="ingredient-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. fragrance"
              className="mt-1.5 block min-h-11 w-full rounded-lg border border-cream-300 px-3 text-base focus:border-blush-600 focus:outline-2 focus:outline-blush-600/30"
            />
          </div>
          <div className="mt-3 grid max-h-80 gap-1 overflow-y-auto rounded-lg border border-cream-200 p-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredIngredients.map((i) => (
              <label key={i.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-cream-50">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-rose-700"
                  checked={allergies.has(i.id)}
                  onChange={() => toggleAllergy(i.id)}
                />
                <span>{i.name}</span>
              </label>
            ))}
            {filteredIngredients.length === 0 && <p className="p-2 text-sm text-cream-600">No ingredient matches.</p>}
          </div>
        </fieldset>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" loading={saving}>
          Save profile
        </Button>
      </div>
    </form>
  );
}
