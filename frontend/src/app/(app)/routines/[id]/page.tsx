"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ProductSelect, useActiveProducts } from "@/components/ProductSelect";
import {
  AllergyBadge,
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  ErrorState,
  Loading,
  SelectField,
  TextArea,
  TextField,
} from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, plural, ROUTINE_TYPE_LABELS } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Routine, RoutineStep, RoutineType } from "@/types";

export default function RoutineDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { notify } = useToast();
  const { data: routine, loading, error, reload, setData } = useApi(() => api.get<Routine>(`/routines/${id}`), [id]);
  const [working, setWorking] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [stepDialog, setStepDialog] = useState<{ mode: "add" } | { mode: "edit"; step: RoutineStep } | null>(null);
  const [removingStep, setRemovingStep] = useState<RoutineStep | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (loading && !routine) return <Loading />;
  if (error || !routine) return <ErrorState message={error ?? "Routine not found"} onRetry={reload} />;

  /** Run a change, show the result, and replace the routine with the server's version. */
  async function run(action: () => Promise<Routine>, message: string) {
    setWorking(true);
    try {
      const updated = await action();
      setData(updated);
      notify(message);
      return true;
    } catch (err) {
      notify(errorMessage(err), "error");
      return false;
    } finally {
      setWorking(false);
    }
  }

  function move(index: number, delta: number) {
    const order = routine!.steps.map((s) => s.id);
    const [item] = order.splice(index, 1);
    order.splice(index + delta, 0, item);
    run(() => api.put<Routine>(`/routines/${routine!.id}/reorder`, { order }), "Order saved");
  }

  const warnings = routine.steps.filter((s) => s.has_allergy_conflict).length;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm">
        <Link href="/routines" className="font-medium text-blush-800 underline underline-offset-2">
          Routines
        </Link>
      </nav>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="green">{ROUTINE_TYPE_LABELS[routine.routine_type]}</Badge>
            {!routine.is_active && <Badge>Inactive</Badge>}
          </div>
          <h1 className="mt-2 text-3xl font-display font-semibold tracking-tight sm:text-4xl">{routine.name}</h1>
          <p className="mt-1 text-cream-600">
            {plural(routine.steps.length, "step")} · updated {formatDateTime(routine.updated_at)}
          </p>
          {routine.description && <p className="mt-2 max-w-2xl text-cream-700">{routine.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setEditOpen(true)}>
            Edit details
          </Button>
          <Button variant="ghost" onClick={() => setDeleteOpen(true)}>
            Delete
          </Button>
        </div>
      </div>

      {warnings > 0 && (
        <div className="mb-4">
          <Alert>
            {plural(warnings, "step")} in this routine {warnings === 1 ? "contains" : "contain"} an ingredient from your
            allergy list.
          </Alert>
        </div>
      )}

      <Card>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">Steps</h2>
          <Button onClick={() => setStepDialog({ mode: "add" })} disabled={working || routine.steps.length >= 20}>
            + Add step
          </Button>
        </div>
        {routine.steps.length === 0 ? (
          <p className="py-6 text-center text-cream-600">No steps yet. Add the first product.</p>
        ) : (
          <ol className="space-y-3" aria-busy={working}>
            {routine.steps.map((s, i) => (
              <li
                key={s.id}
                className={`flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center ${
                  s.has_allergy_conflict ? "border-rose-200 bg-rose-50" : "border-cream-200"
                }`}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blush-700 font-bold text-white">
                  {s.step_order}
                </span>
                <div className="min-w-0 flex-1">
                  <Link href={`/products/${s.product_id}`} className="font-bold hover:underline">
                    {s.product_name}
                  </Link>
                  <p className="text-sm text-cream-600">
                    {s.category_name}
                    {s.frequency && ` · ${s.frequency}`}
                  </p>
                  {s.usage_instructions && <p className="mt-1 text-sm text-cream-700">{s.usage_instructions}</p>}
                  <div className="mt-1 flex flex-wrap gap-2">
                    {s.has_allergy_conflict && <AllergyBadge />}
                    {!s.product_is_active && <Badge tone="amber">No longer sold</Badge>}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button variant="secondary" className="px-3" disabled={working || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${s.product_name} up`}>
                    ↑
                  </Button>
                  <Button
                    variant="secondary"
                    className="px-3"
                    disabled={working || i === routine.steps.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label={`Move ${s.product_name} down`}
                  >
                    ↓
                  </Button>
                  <Button variant="secondary" disabled={working} onClick={() => setStepDialog({ mode: "edit", step: s })}>
                    Edit
                  </Button>
                  <Button variant="ghost" disabled={working} onClick={() => setRemovingStep(s)}>
                    Remove
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} title="Edit routine">
        {editOpen && (
          <EditDetails
            routine={routine}
            onCancel={() => setEditOpen(false)}
            onSave={async (values) => {
              const ok = await run(() => api.put<Routine>(`/routines/${routine.id}`, values), "Routine updated");
              if (ok) setEditOpen(false);
            }}
          />
        )}
      </Dialog>

      <Dialog open={!!stepDialog} onClose={() => setStepDialog(null)} title={stepDialog?.mode === "edit" ? "Edit step" : "Add step"}>
        {stepDialog && (
          <StepForm
            step={stepDialog.mode === "edit" ? stepDialog.step : undefined}
            onCancel={() => setStepDialog(null)}
            onSave={async (values) => {
              const ok = await run(
                () =>
                  stepDialog.mode === "edit"
                    ? api.put<Routine>(`/routines/${routine.id}/products/${stepDialog.step.id}`, values)
                    : api.post<Routine>(`/routines/${routine.id}/products`, values),
                stepDialog.mode === "edit" ? "Step updated" : "Step added",
              );
              if (ok) setStepDialog(null);
            }}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={!!removingStep}
        title="Remove this step?"
        message={`${removingStep?.product_name} will be removed from this routine. The other steps are renumbered.`}
        confirmLabel="Remove step"
        busy={working}
        onCancel={() => setRemovingStep(null)}
        onConfirm={async () => {
          const ok = await run(() => api.del<Routine>(`/routines/${routine.id}/products/${removingStep!.id}`), "Step removed");
          if (ok) setRemovingStep(null);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this routine?"
        message={`"${routine.name}" and all its steps will be deleted. This cannot be undone.`}
        confirmLabel="Delete routine"
        busy={working}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={async () => {
          setWorking(true);
          try {
            await api.del(`/routines/${routine.id}`);
            notify("Routine deleted");
            router.push("/routines");
          } catch (err) {
            notify(errorMessage(err), "error");
            setWorking(false);
          }
        }}
      />
    </div>
  );
}

function EditDetails({
  routine,
  onSave,
  onCancel,
}: {
  routine: Routine;
  onSave: (v: { name: string; routine_type: RoutineType; description: string | null; is_active: boolean }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(routine.name);
  const [type, setType] = useState<RoutineType>(routine.routine_type);
  const [description, setDescription] = useState(routine.description ?? "");
  const [active, setActive] = useState(routine.is_active);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (name.trim().length < 2) return setError("Name must be at least 2 characters");
        setBusy(true);
        await onSave({ name: name.trim(), routine_type: type, description: description.trim() || null, is_active: active });
        setBusy(false);
      }}
    >
      <TextField label="Name" value={name} maxLength={150} onChange={(e) => setName(e.target.value)} error={error} required />
      <SelectField label="Type" value={type} onChange={(e) => setType(e.target.value as RoutineType)}>
        {Object.entries(ROUTINE_TYPE_LABELS).map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </SelectField>
      <TextArea label="Description" value={description} maxLength={2000} onChange={(e) => setDescription(e.target.value)} />
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="h-4 w-4 accent-blush-700" checked={active} onChange={(e) => setActive(e.target.checked)} />
        <span>Active (shown on my dashboard)</span>
      </label>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          Save
        </Button>
      </div>
    </form>
  );
}

function StepForm({
  step,
  onSave,
  onCancel,
}: {
  step?: RoutineStep;
  onSave: (v: { product_id: number; frequency: string | null; usage_instructions: string | null; notes: string | null }) => Promise<void>;
  onCancel: () => void;
}) {
  const { data, loading, error } = useActiveProducts();
  const [productId, setProductId] = useState(step ? String(step.product_id) : "");
  const [frequency, setFrequency] = useState(step?.frequency ?? "");
  const [instructions, setInstructions] = useState(step?.usage_instructions ?? "");
  const [notes, setNotes] = useState(step?.notes ?? "");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading />;
  if (error || !data) return <Alert>{error ?? "Could not load products"}</Alert>;

  const selected = data.items.find((p) => String(p.id) === productId);

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!productId) return setFieldError("Choose a product");
        setBusy(true);
        await onSave({
          product_id: Number(productId),
          frequency: frequency.trim() || null,
          usage_instructions: instructions.trim() || null,
          notes: notes.trim() || null,
        });
        setBusy(false);
      }}
    >
      <ProductSelect products={data.items} value={productId} onChange={setProductId} error={fieldError} />
      {selected?.has_allergy_conflict && (
        <Alert>This product contains an ingredient from your allergy list.</Alert>
      )}
      <TextField label="How often" value={frequency} maxLength={100} placeholder="Daily" onChange={(e) => setFrequency(e.target.value)} />
      <TextField label="Instructions" value={instructions} maxLength={1000} onChange={(e) => setInstructions(e.target.value)} />
      <TextArea label="Notes" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          {step ? "Save step" : "Add step"}
        </Button>
      </div>
    </form>
  );
}
