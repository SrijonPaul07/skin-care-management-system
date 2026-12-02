"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CabinetForm } from "@/components/CabinetForm";
import { Alert, Badge, Button, Card, Dialog, ErrorState, Loading, SelectField } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatPrice, ROUTINE_TYPE_LABELS } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { ProductDetail, RoutineSummary } from "@/types";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { notify } = useToast();
  const { data: product, loading, error, reload } = useApi(() => api.get<ProductDetail>(`/products/${id}`), [id]);
  const [cabinetOpen, setCabinetOpen] = useState(false);
  const [routineOpen, setRoutineOpen] = useState(false);

  if (loading) return <Loading />;
  if (error || !product) return <ErrorState message={error ?? "Product not found"} onRetry={reload} />;

  const conflicts = product.allergy_conflicts;

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm">
        <Link href="/products" className="font-medium text-sage-800 underline underline-offset-2">
          Products
        </Link>
        <span className="mx-2 text-sand-400">/</span>
        <span className="text-sand-600">{product.category_name}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <div>
            <p className="font-medium text-sage-800">{product.category_name}</p>
            <h1 className="mt-1 text-3xl font-display font-semibold tracking-tight text-balance sm:text-4xl">{product.name}</h1>
            <p className="mt-1 text-lg text-sand-600">{product.brand}</p>
          </div>

          {conflicts.length > 0 && (
            <Alert>
              <strong>Allergy warning:</strong> this product contains{" "}
              {conflicts.map((c) => c.ingredient_name).join(", ")}, which you listed as an allergy.
            </Alert>
          )}
          {!product.is_active && <Alert tone="warning">This product is no longer available.</Alert>}

          {product.description && <p className="text-lg text-sand-800">{product.description}</p>}

          <Card>
            <h2 className="font-display text-lg font-semibold">Ingredients</h2>
            <p className="mt-1 text-sm text-sand-600">Key ingredients are listed first.</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {product.ingredients.map((i) => {
                const isConflict = conflicts.some((c) => c.ingredient_id === i.id);
                return (
                  <li key={i.id}>
                    <Badge tone={isConflict ? "pink" : i.is_key_ingredient ? "green" : "gray"}>
                      {isConflict && "⚠ "}
                      {i.name}
                      {i.is_key_ingredient && " · key"}
                    </Badge>
                  </li>
                );
              })}
              {product.ingredients.length === 0 && <li className="text-sand-600">Not listed.</li>}
            </ul>
          </Card>

          {product.usage_instructions && (
            <Card>
              <h2 className="font-display text-lg font-semibold">How to use</h2>
              <p className="mt-2 text-sand-800">{product.usage_instructions}</p>
            </Card>
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <dl className="space-y-3">
              <div className="flex justify-between gap-4">
                <dt className="text-sand-600">Price</dt>
                <dd className="font-bold tabular-nums">{formatPrice(product.price)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-sand-600">Suits</dt>
                <dd className="text-right font-medium">
                  {product.skin_types.map((s) => s.name).join(", ") || "Not specified"}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-sand-600">Used by</dt>
                <dd className="font-medium">
                  {product.user_count} {product.user_count === 1 ? "person" : "people"}
                  {product.avg_rating ? ` · ★ ${product.avg_rating}` : ""}
                </dd>
              </div>
            </dl>
            {product.is_active && (
              <div className="mt-5 grid gap-2">
                <Button onClick={() => setCabinetOpen(true)}>Add to my cabinet</Button>
                <Button variant="secondary" onClick={() => setRoutineOpen(true)}>
                  Add to a routine
                </Button>
              </div>
            )}
          </Card>
          <p className="text-sm text-sand-500">Demo catalog: brands and products are fictional.</p>
        </aside>
      </div>

      <Dialog open={cabinetOpen} onClose={() => setCabinetOpen(false)} title={`Add ${product.name}`}>
        <CabinetForm
          submitLabel="Add to cabinet"
          onCancel={() => setCabinetOpen(false)}
          onSubmit={async (values) => {
            const { message } = await api.postWithMessage("/my-products", { product_id: product.id, ...values });
            notify(message, conflicts.length ? "info" : "success");
            setCabinetOpen(false);
            reload();
          }}
        />
      </Dialog>

      <Dialog open={routineOpen} onClose={() => setRoutineOpen(false)} title="Add to a routine">
        {routineOpen && (
          <AddToRoutine
            productId={product.id}
            onDone={(name) => {
              notify(`Added to ${name}`);
              setRoutineOpen(false);
            }}
            onCancel={() => setRoutineOpen(false)}
          />
        )}
      </Dialog>
    </div>
  );
}

function AddToRoutine({
  productId,
  onDone,
  onCancel,
}: {
  productId: number;
  onDone: (routineName: string) => void;
  onCancel: () => void;
}) {
  const { data: routines, loading, error } = useApi(() => api.get<RoutineSummary[]>("/routines"));
  const [routineId, setRoutineId] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (loading) return <Loading />;
  if (error) return <Alert>{error}</Alert>;
  if (!routines || routines.length === 0) {
    return (
      <div>
        <p className="text-sand-700">You don&apos;t have a routine yet.</p>
        <Link href="/routines/new" className="mt-4 inline-block font-semibold text-sage-800 underline">
          Create your first routine
        </Link>
      </div>
    );
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!routineId) {
      setFormError("Choose a routine.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await api.post(`/routines/${routineId}/products`, { product_id: productId });
      onDone(routines!.find((r) => String(r.id) === routineId)?.name ?? "routine");
    } catch (err) {
      setFormError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleAdd} className="space-y-4">
      {formError && <Alert>{formError}</Alert>}
      <SelectField label="Routine" value={routineId} onChange={(e) => setRoutineId(e.target.value)} required>
        <option value="">Choose…</option>
        {routines.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name} ({ROUTINE_TYPE_LABELS[r.routine_type]}, {r.step_count} steps)
          </option>
        ))}
      </SelectField>
      <p className="text-sm text-sand-600">It will be added as the last step. You can reorder steps later.</p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          Add step
        </Button>
      </div>
    </form>
  );
}
