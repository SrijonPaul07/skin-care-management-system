"use client";

import { useMemo, useState } from "react";
import { Alert, Button, Card, ErrorState, Loading, PageHeader, ScorePicker, TextArea } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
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
  return <ProfileForm data={data} onSaved={reload} />;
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
        title="Skin profile"
        description="This information shapes your product suggestions and allergy warnings."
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
                className={`flex cursor-pointer gap-3 rounded-lg border p-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sage-600 ${
                  skinTypeId === t.id ? "border-sage-700 bg-sage-50" : "border-sand-200 hover:bg-sand-50"
                }`}
              >
                <input
                  type="radio"
                  name="skin_type"
                  className="mt-1 h-4 w-4 accent-sage-700"
                  checked={skinTypeId === t.id}
                  onChange={() => setSkinTypeId(t.id)}
                />
                <span>
                  <span className="block font-semibold">{t.name}</span>
                  <span className="block text-sm text-sand-600">{t.description}</span>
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
          <p className="mt-1 text-sm text-sand-600">Tick what you notice and rate how strong it is.</p>
          <ul className="mt-4 divide-y divide-sand-100">
            {data.concerns.map((c) => {
              const checked = c.id in concerns;
              return (
                <li key={c.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-start sm:justify-between">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      className="mt-1 h-4 w-4 accent-sage-700"
                      checked={checked}
                      onChange={() => toggleConcern(c.id)}
                    />
                    <span>
                      <span className="block font-semibold">{c.name}</span>
                      <span className="block text-sm text-sand-600">{c.description}</span>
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
          <p className="mt-1 text-sm text-sand-600">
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
            <label htmlFor="ingredient-search" className="block text-sm font-medium text-sand-800">
              Find an ingredient
            </label>
            <input
              id="ingredient-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. fragrance"
              className="mt-1.5 block min-h-11 w-full rounded-lg border border-sand-300 px-3 text-base focus:border-sage-600 focus:outline-2 focus:outline-sage-600/30"
            />
          </div>
          <div className="mt-3 grid max-h-80 gap-1 overflow-y-auto rounded-lg border border-sand-200 p-2 sm:grid-cols-2 lg:grid-cols-3">
            {filteredIngredients.map((i) => (
              <label key={i.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-sand-50">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-rose-700"
                  checked={allergies.has(i.id)}
                  onChange={() => toggleAllergy(i.id)}
                />
                <span>{i.name}</span>
              </label>
            ))}
            {filteredIngredients.length === 0 && <p className="p-2 text-sm text-sand-600">No ingredient matches.</p>}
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
