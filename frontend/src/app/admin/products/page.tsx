"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  Pagination,
  SelectField,
  TextArea,
  TextField,
} from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Category, Ingredient, NamedRef, Paged, ProductDetail, ProductSummary } from "@/types";

const inputClass =
  "block min-h-11 w-full rounded-lg border border-cream-300 bg-white px-3 text-base focus:border-blush-600 focus:outline-2 focus:outline-blush-600/30";

interface Reference {
  categories: Category[];
  skinTypes: NamedRef[];
  ingredients: Ingredient[];
  concerns: NamedRef[];
}

export default function AdminProductsPage() {
  const { notify } = useToast();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [toggling, setToggling] = useState<ProductSummary | null>(null);
  const [deleting, setDeleting] = useState<ProductSummary | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const reference = useApi<Reference>(async () => {
    const [categories, skinTypes, ingredients, concerns] = await Promise.all([
      api.get<Category[]>("/categories"),
      api.get<NamedRef[]>("/skin-types"),
      api.get<Ingredient[]>("/ingredients"),
      api.get<NamedRef[]>("/skin-concerns"),
    ]);
    return { categories, skinTypes, ingredients, concerns };
  });

  const { data, loading, error, reload } = useApi(
    () => api.get<Paged<ProductSummary>>("/products", { q: query, status, page, limit: 15 }),
    [query, status, page],
  );

  async function act(fn: () => Promise<unknown>, message: string, close: () => void) {
    setBusy(true);
    try {
      await fn();
      notify(message);
      close();
      reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Products"
        description="Manage the catalog. Products in users' history cannot be deleted, so deactivate them instead."
        actions={
          <Button onClick={() => setEditing("new")} disabled={!reference.data}>
            New product
          </Button>
        }
      />

      <div role="search" className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <label htmlFor="admin-product-search" className="mb-1.5 block text-sm font-medium">Search</label>
          <input id="admin-product-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass} />
        </div>
        <div>
          <label htmlFor="admin-product-status" className="mb-1.5 block text-sm font-medium">Status</label>
          <select
            id="admin-product-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as typeof status);
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No products found" />
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-cream-200 bg-white">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-cream-200 text-cream-600">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Product</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Category</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Price</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Stock</th>
                  <th scope="col" className="px-3 py-3 text-right font-semibold">Users</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {data.items.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-cream-600">{p.brand}</p>
                    </td>
                    <td className="px-3 py-3">{p.category_name}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">{formatPrice(p.price)}</td>
                    <td className={`px-3 py-3 text-right tabular-nums ${(p.stock_quantity ?? 99) <= 5 ? "font-bold text-amber-800" : ""}`}>
                      {p.stock_quantity ?? "—"}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{p.user_count}</td>
                    <td className="px-3 py-3">
                      <Badge tone={p.is_active ? "green" : "gray"}>{p.is_active ? "Active" : "Inactive"}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-2 text-right">
                      <Button variant="ghost" className="px-3" onClick={() => setEditing(p.id)} disabled={!reference.data}>Edit</Button>
                      <Button variant="ghost" className="px-3" onClick={() => setToggling(p)}>{p.is_active ? "Deactivate" : "Activate"}</Button>
                      <Button variant="ghost" className="px-3 text-rose-800" onClick={() => setDeleting(p)}>Delete</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} noun="products" />
        </>
      )}

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New product" : "Edit product"} wide>
        {editing !== null && reference.data && (
          <ProductForm
            productId={editing === "new" ? null : editing}
            reference={reference.data}
            onCancel={() => setEditing(null)}
            onSaved={(msg) => {
              notify(msg);
              setEditing(null);
              reload();
            }}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={!!toggling}
        title={toggling?.is_active ? "Deactivate product?" : "Activate product?"}
        message={
          toggling?.is_active
            ? `${toggling.name} will disappear from the catalog. Users who already have it keep their history.`
            : `${toggling?.name} will appear in the catalog again.`
        }
        confirmLabel={toggling?.is_active ? "Deactivate" : "Activate"}
        danger={!!toggling?.is_active}
        busy={busy}
        onCancel={() => setToggling(null)}
        onConfirm={() =>
          act(() => api.patch(`/products/${toggling!.id}/status`, { is_active: !toggling!.is_active }), "Product updated", () => setToggling(null))
        }
      />

      <ConfirmDialog
        open={!!deleting}
        title="Delete product permanently?"
        message={
          <>
            <strong>{deleting?.name}</strong> will be deleted. If any user has it in their cabinet or a routine, the
            database refuses (ON DELETE RESTRICT) and you should deactivate it instead.
          </>
        }
        confirmLabel="Delete"
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => act(() => api.del(`/products/${deleting!.id}`), "Product deleted", () => setDeleting(null))}
      />
    </div>
  );
}

function ProductForm({
  productId,
  reference,
  onSaved,
  onCancel,
}: {
  productId: number | null;
  reference: Reference;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const existing = useApi(
    () => (productId ? api.get<ProductDetail>(`/products/${productId}`) : Promise.resolve(null)),
    [productId],
  );
  if (existing.loading) return <Loading />;
  if (existing.error) return <Alert>{existing.error}</Alert>;
  return <ProductFormFields product={existing.data} reference={reference} onSaved={onSaved} onCancel={onCancel} />;
}

function ProductFormFields({
  product,
  reference,
  onSaved,
  onCancel,
}: {
  product: ProductDetail | null;
  reference: Reference;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const [v, setV] = useState({
    category_id: product ? String(product.category_id) : "",
    name: product?.name ?? "",
    brand: product?.brand ?? "",
    price: product?.price != null ? String(product.price) : "",
    description: product?.description ?? "",
    usage_instructions: product?.usage_instructions ?? "",
    precautions: product?.precautions ?? "",
    size_label: product?.size_label ?? "",
    stock_quantity: product ? String(product.stock_quantity) : "50",
    is_active: product?.is_active ?? true,
  });
  const [concerns, setConcerns] = useState<Set<number>>(new Set(product?.concerns.map((c) => c.id)));
  const [skinTypes, setSkinTypes] = useState<Set<number>>(new Set(product?.skin_types.map((s) => s.id)));
  // ingredient id -> is key ingredient
  const [ingredients, setIngredients] = useState<Map<number, boolean>>(
    new Map(product?.ingredients.map((i) => [i.id, i.is_key_ingredient])),
  );
  const [ingredientSearch, setIngredientSearch] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const shownIngredients = useMemo(() => {
    const q = ingredientSearch.trim().toLowerCase();
    return reference.ingredients.filter((i) => !q || i.name.toLowerCase().includes(q));
  }, [ingredientSearch, reference.ingredients]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!v.category_id) found.category_id = "Choose a category";
    if (v.name.trim().length < 2) found.name = "Name must be at least 2 characters";
    if (v.price && (isNaN(Number(v.price)) || Number(v.price) < 0)) found.price = "Enter a price of 0 or more";
    if (!/^\d+$/.test(v.stock_quantity.trim())) found.stock_quantity = "Enter a whole number, 0 or more";
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    setBusy(true);
    const body = {
      category_id: Number(v.category_id),
      name: v.name.trim(),
      brand: v.brand.trim() || null,
      price: v.price ? Number(v.price) : null,
      description: v.description.trim() || null,
      usage_instructions: v.usage_instructions.trim() || null,
      precautions: v.precautions.trim() || null,
      size_label: v.size_label.trim() || null,
      stock_quantity: Number(v.stock_quantity),
      is_active: v.is_active,
      skin_type_ids: [...skinTypes],
      concern_ids: [...concerns],
      ingredients: [...ingredients.entries()].map(([ingredient_id, is_key_ingredient]) => ({ ingredient_id, is_key_ingredient })),
    };
    try {
      if (product) await api.put(`/products/${product.id}`, body);
      else await api.post("/products", body);
      onSaved(product ? "Product updated" : "Product created");
    } catch (err) {
      setFormError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {formError && <Alert>{formError}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Name" value={v.name} maxLength={150} onChange={(e) => setV({ ...v, name: e.target.value })} error={errors.name} required />
        <TextField label="Brand" value={v.brand} maxLength={100} onChange={(e) => setV({ ...v, brand: e.target.value })} />
        <SelectField label="Category" value={v.category_id} onChange={(e) => setV({ ...v, category_id: e.target.value })} error={errors.category_id} required>
          <option value="">Choose…</option>
          {reference.categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}{c.is_active ? "" : " (inactive)"}</option>
          ))}
        </SelectField>
        <TextField label="Price (৳)" type="number" min={0} step="0.01" inputMode="decimal" value={v.price} onChange={(e) => setV({ ...v, price: e.target.value })} error={errors.price} />
        <TextField label="Size" placeholder="e.g. 30 ml" value={v.size_label} maxLength={30} onChange={(e) => setV({ ...v, size_label: e.target.value })} />
        <TextField label="Stock" type="number" min={0} step={1} inputMode="numeric" value={v.stock_quantity} onChange={(e) => setV({ ...v, stock_quantity: e.target.value })} error={errors.stock_quantity} required />
      </div>
      <TextArea label="Description" value={v.description} maxLength={2000} onChange={(e) => setV({ ...v, description: e.target.value })} />
      <TextArea label="How to use" value={v.usage_instructions} maxLength={2000} onChange={(e) => setV({ ...v, usage_instructions: e.target.value })} />
      <TextArea
        label="Side effects & precautions"
        value={v.precautions}
        maxLength={2000}
        onChange={(e) => setV({ ...v, precautions: e.target.value })}
        hint="Shown on the product page, e.g. patch test first, avoid the eye area, use sunscreen."
      />

      <fieldset>
        <legend className="text-sm font-medium text-cream-800">Helps with these concerns</legend>
        <div className="mt-2 flex flex-wrap gap-x-5">
          {reference.concerns.map((c) => (
            <label key={c.id} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-blush-700"
                checked={concerns.has(c.id)}
                onChange={() =>
                  setConcerns((s) => {
                    const n = new Set(s);
                    if (n.has(c.id)) n.delete(c.id);
                    else n.add(c.id);
                    return n;
                  })
                }
              />
              {c.name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-cream-800">Suitable skin types</legend>
        <div className="mt-2 flex flex-wrap gap-x-5">
          {reference.skinTypes.map((t) => (
            <label key={t.id} className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                className="h-4 w-4 accent-blush-700"
                checked={skinTypes.has(t.id)}
                onChange={() =>
                  setSkinTypes((s) => {
                    const n = new Set(s);
                    if (n.has(t.id)) n.delete(t.id);
                    else n.add(t.id);
                    return n;
                  })
                }
              />
              {t.name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-cream-800">Ingredients ({ingredients.size} selected)</legend>
        <input
          type="search"
          aria-label="Filter ingredients"
          placeholder="Filter ingredients"
          value={ingredientSearch}
          onChange={(e) => setIngredientSearch(e.target.value)}
          className={`${inputClass} mt-2`}
        />
        <ul className="mt-2 max-h-64 divide-y divide-cream-100 overflow-y-auto rounded-lg border border-cream-200">
          {shownIngredients.map((i) => {
            const selected = ingredients.has(i.id);
            return (
              <li key={i.id} className="flex min-h-11 items-center justify-between gap-3 px-3">
                <label className="flex flex-1 items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-blush-700"
                    checked={selected}
                    onChange={() =>
                      setIngredients((m) => {
                        const n = new Map(m);
                        if (n.has(i.id)) n.delete(i.id);
                        else n.set(i.id, false);
                        return n;
                      })
                    }
                  />
                  {i.name}
                </label>
                {selected && (
                  <label className="flex items-center gap-2 text-sm text-cream-700">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-blush-700"
                      checked={ingredients.get(i.id) ?? false}
                      onChange={(e) => setIngredients((m) => new Map(m).set(i.id, e.target.checked))}
                    />
                    Key
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      </fieldset>

      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" className="h-4 w-4 accent-blush-700" checked={v.is_active} onChange={(e) => setV({ ...v, is_active: e.target.checked })} />
        Active (visible in the catalog)
      </label>

      <p className="text-sm text-cream-500">The product, its ingredients, skin types and concerns are saved together in one transaction.</p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" loading={busy}>{product ? "Save Product" : "Create product"}</Button>
      </div>
    </form>
  );
}
