"use client";

import { useState } from "react";
import { ROUTINE_TYPE_LABELS } from "@/lib/format";
import type { ProductSummary, RoutineType } from "@/types";
import { ProductSelect } from "./ProductSelect";
import { Alert, Button, Card, SelectField, TextArea, TextField } from "./ui";

export interface DraftStep {
  key: number;
  product_id: string;
  frequency: string;
  usage_instructions: string;
}

export interface RoutineFormValues {
  name: string;
  routine_type: RoutineType;
  description: string | null;
  is_active: boolean;
  steps: { product_id: number; frequency: string | null; usage_instructions: string | null }[];
}

let nextKey = 1;
const blankStep = (): DraftStep => ({ key: nextKey++, product_id: "", frequency: "", usage_instructions: "" });

/**
 * Create-a-routine form: details plus an ordered list of steps.
 * Steps can be added, removed and moved up/down before saving.
 * The API saves the routine and all steps in one transaction.
 */
export function RoutineForm({
  products,
  onSubmit,
  onCancel,
}: {
  products: ProductSummary[];
  onSubmit: (values: RoutineFormValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<RoutineType>("MORNING");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState<DraftStep[]>([blankStep()]);
  const [errors, setErrors] = useState<{ name?: string; steps?: Record<number, string> }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const updateStep = (key: number, patch: Partial<DraftStep>) =>
    setSteps((s) => s.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  function move(index: number, delta: number) {
    setSteps((s) => {
      const next = [...s];
      const [item] = next.splice(index, 1);
      next.splice(index + delta, 0, item);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found: typeof errors = {};
    if (name.trim().length < 2) found.name = "Give the routine a name (at least 2 characters)";
    const stepErrors: Record<number, string> = {};
    steps.forEach((s) => {
      if (!s.product_id) stepErrors[s.key] = "Choose a product or remove this step";
    });
    if (Object.keys(stepErrors).length) found.steps = stepErrors;
    setErrors(found);
    setFormError(null);
    if (found.name || found.steps) return;

    setBusy(true);
    try {
      await onSubmit({
        name: name.trim(),
        routine_type: type,
        description: description.trim() || null,
        is_active: true,
        steps: steps.map((s) => ({
          product_id: Number(s.product_id),
          frequency: s.frequency.trim() || null,
          usage_instructions: s.usage_instructions.trim() || null,
        })),
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save the routine.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {formError && <Alert>{formError}</Alert>}
      <Card>
        <h2 className="mb-4 font-display text-lg font-semibold">Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Routine name"
            value={name}
            maxLength={150}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
            placeholder="e.g. Morning routine"
            required
          />
          <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value as RoutineType)}>
            {Object.entries(ROUTINE_TYPE_LABELS).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </SelectField>
        </div>
        <div className="mt-4">
          <TextArea label="Description (optional)" value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} />
        </div>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">Steps</h2>
          <span className="text-sm text-cream-600">{steps.length} of 20</span>
        </div>
        {steps.length === 0 && <p className="mb-4 text-cream-600">No steps yet. You can also add them later.</p>}
        <ol className="space-y-4">
          {steps.map((s, i) => {
            const product = products.find((p) => String(p.id) === s.product_id);
            return (
              <li key={s.key} className="rounded-lg border border-cream-200 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-semibold">
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-blush-700 text-sm text-white">{i + 1}</span>
                    Step {i + 1}
                  </span>
                  <div className="flex gap-1">
                    <Button variant="secondary" className="px-3" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move step ${i + 1} up`}>
                      ↑
                    </Button>
                    <Button
                      variant="secondary"
                      className="px-3"
                      disabled={i === steps.length - 1}
                      onClick={() => move(i, 1)}
                      aria-label={`Move step ${i + 1} down`}
                    >
                      ↓
                    </Button>
                    <Button variant="ghost" className="px-3" onClick={() => setSteps((all) => all.filter((x) => x.key !== s.key))} aria-label={`Remove step ${i + 1}`}>
                      ✕
                    </Button>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                  <ProductSelect
                    products={products}
                    value={s.product_id}
                    onChange={(id) => updateStep(s.key, { product_id: id })}
                    error={errors.steps?.[s.key]}
                  />
                  <TextField
                    label="How often"
                    value={s.frequency}
                    maxLength={100}
                    placeholder="Daily"
                    onChange={(e) => updateStep(s.key, { frequency: e.target.value })}
                  />
                </div>
                {product?.has_allergy_conflict && (
                  <p className="mt-2 text-sm font-semibold text-rose-800">⚠ Contains an ingredient from your allergy list.</p>
                )}
                <div className="mt-3">
                  <TextField
                    label="Instructions (optional)"
                    value={s.usage_instructions}
                    maxLength={1000}
                    onChange={(e) => updateStep(s.key, { usage_instructions: e.target.value })}
                  />
                </div>
              </li>
            );
          })}
        </ol>
        <Button variant="secondary" className="mt-4" disabled={steps.length >= 20} onClick={() => setSteps((s) => [...s, blankStep()])}>
          + Add step
        </Button>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          Save routine
        </Button>
      </div>
    </form>
  );
}
