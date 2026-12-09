"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CabinetForm } from "@/components/CabinetForm";
import { WishlistButton } from "@/components/ProductCard";
import { ProductArt } from "@/components/ProductArt";
import { Alert, Badge, Button, Card, Dialog, ErrorState, Eyebrow, Loading, Rating, SelectField } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatPrice, ROUTINE_TYPE_LABELS } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Cart, ProductDetail, RoutineSummary } from "@/types";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { notify } = useToast();
  const { setCount } = useCart();
  const { data: product, loading, error, reload } = useApi(() => api.get<ProductDetail>(`/products/${id}`), [id]);
  const [cabinetOpen, setCabinetOpen] = useState(false);
  const [routineOpen, setRoutineOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  if (loading && !product) return <Loading />;
  if (error || !product) return <ErrorState message={error ?? "Product not found"} onRetry={reload} />;

  const conflicts = product.allergy_conflicts;
  const keyIngredients = product.ingredients.filter((i) => i.is_key_ingredient);
  const soldOut = product.stock_quantity <= 0;

  async function addToCart() {
    setAdding(true);
    try {
      const { data, message } = await api.postWithMessage<Cart>("/cart", { product_id: product!.id, quantity });
      setCount(data.count);
      notify(message);
      reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setAdding(false);
    }
  }

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm">
        <Link href="/products" className="font-medium text-blush-800 underline underline-offset-2">
          Products
        </Link>
        <span className="mx-2 text-cream-400">/</span>
        <span className="text-cream-600">{product.category_name}</span>
      </nav>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="relative">
          <div className="overflow-hidden rounded-[2rem] shadow-lg shadow-blush-900/10 ring-4 ring-white">
            <ProductArt id={product.id} category={product.category_name} name={product.name} className="block aspect-square w-full" />
          </div>
          {product.is_active && (
            <WishlistButton
              productId={product.id}
              productName={product.name}
              initial={product.wishlisted}
              className="absolute right-4 top-4 h-12 w-12"
            />
          )}
        </div>

        <div className="space-y-5">
          <div>
            <Eyebrow>{product.category_name}{product.brand ? ` · ${product.brand}` : ""}</Eyebrow>
            <h1 className="mt-1 font-display text-4xl tracking-tight text-balance sm:text-5xl">{product.name}</h1>
            <p className="mt-2 text-lg text-cream-700">
              <span className="font-semibold text-cream-900">{formatPrice(product.price)}</span>
              {product.size_label && <> · {product.size_label}</>}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Rating value={product.avg_rating} />
              <span className="text-sm text-cream-600">
                Used by {product.user_count} {product.user_count === 1 ? "person" : "people"}
              </span>
              {product.is_active && (
                <span className={`text-sm font-semibold ${product.stock_quantity <= 5 ? "text-amber-800" : "text-leaf-700"}`}>
                  {soldOut ? "Out of stock" : product.stock_quantity <= 5 ? `Only ${product.stock_quantity} left` : "In stock"}
                </span>
              )}
            </div>
          </div>

          {conflicts.length > 0 && (
            <Alert>
              <strong>Allergy warning:</strong> this product contains{" "}
              {conflicts.map((c) => c.ingredient_name).join(", ")}, which you listed as an allergy.
            </Alert>
          )}
          {!product.is_active && <Alert tone="warning">This product is no longer available.</Alert>}

          {product.description && <p className="text-cream-800">{product.description}</p>}

          <div>
            <p className="eyebrow">Best for</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {product.skin_types.map((t) => (
                <li key={`t${t.id}`} className="rounded-full bg-blush-50 px-3 py-1 text-sm font-semibold text-blush-800">
                  {t.name} skin
                </li>
              ))}
              {product.concerns.map((c) => (
                <li key={`c${c.id}`} className="rounded-full bg-coral-50 px-3 py-1 text-sm font-semibold text-coral-700">
                  {c.name}
                </li>
              ))}
              {product.skin_types.length + product.concerns.length === 0 && <li className="text-cream-600">All skin types</li>}
            </ul>
          </div>

          {keyIngredients.length > 0 && (
            <div>
              <p className="eyebrow">Key ingredients</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {keyIngredients.map((i) => (
                  <li key={i.id} className="rounded-full bg-leaf-100 px-3 py-1 text-sm font-semibold text-leaf-700">
                    {i.name}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {product.is_active && (
            <div className="space-y-2 rounded-3xl bg-white/85 p-4 ring-1 ring-white">
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-sm font-medium text-cream-800">
                  Quantity
                  <select
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="mt-1 block min-h-11 rounded-xl border border-cream-300 bg-white px-3"
                  >
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <Button onClick={addToCart} loading={adding} disabled={soldOut} className="flex-1">
                  {soldOut ? "Out of stock" : "Add to Cart"}
                </Button>
              </div>
              {product.cart_quantity > 0 && (
                <p className="text-sm text-cream-600">
                  {product.cart_quantity} already in your{" "}
                  <Link href="/cart" className="font-semibold text-blush-800 underline underline-offset-2">
                    cart
                  </Link>
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                <Button variant="outline" onClick={() => setRoutineOpen(true)}>
                  Add to Routine
                </Button>
                <Button variant="secondary" onClick={() => setCabinetOpen(true)}>
                  Add to my cabinet
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-display text-2xl">Ingredients</h2>
          <p className="mt-1 text-sm text-cream-600">Key ingredients are listed first.</p>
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
            {product.ingredients.length === 0 && <li className="text-cream-600">Not listed.</li>}
          </ul>
        </Card>

        <div className="space-y-4">
          {product.usage_instructions && (
            <Card>
              <h2 className="font-display text-2xl">How to use</h2>
              <p className="mt-2 text-cream-800">{product.usage_instructions}</p>
            </Card>
          )}
          <Card className="bg-coral-50/80">
            <h2 className="font-display text-2xl">Precautions</h2>
            <p className="mt-2 text-cream-800">
              {product.precautions ?? "Patch test before first use. Stop using it if your skin reacts."}
            </p>
            <p className="mt-3 text-sm font-semibold text-cream-600">General skincare information only.</p>
          </Card>
        </div>
      </div>
      <p className="mt-4 text-sm text-cream-500">Demo catalog: brands and products are fictional.</p>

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
        <p className="text-cream-700">You don&apos;t have a routine yet.</p>
        <Link href="/routines/new" className="mt-4 inline-block font-semibold text-blush-800 underline">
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
      <p className="text-sm text-cream-600">It will be added as the last step. You can reorder steps later.</p>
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
