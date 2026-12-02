"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AllergyBadge, EmptyState, ErrorState, Loading, PageHeader, Pagination } from "@/components/ui";
import { api } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Category, NamedRef, Paged, ProductSummary } from "@/types";

const filterInput =
  "block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-emerald-600 focus:outline-2 focus:outline-emerald-600/30";

export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState(""); // search text after a short pause
  const [categoryId, setCategoryId] = useState("");
  const [skinTypeId, setSkinTypeId] = useState("");
  const [page, setPage] = useState(1);

  // Wait until the user stops typing before searching.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const filters = useApi(() =>
    Promise.all([api.get<Category[]>("/categories"), api.get<NamedRef[]>("/skin-types")]),
  );

  const { data, loading, error, reload } = useApi(
    () =>
      api.get<Paged<ProductSummary>>("/products", {
        q: query,
        category_id: categoryId,
        skin_type_id: skinTypeId,
        status: "active",
        page,
        limit: 12,
      }),
    [query, categoryId, skinTypeId, page],
  );

  const hasFilters = query || categoryId || skinTypeId;

  return (
    <div>
      <PageHeader
        title="Products"
        description="Browse the catalog. Products with an ingredient from your allergy list are marked."
      />

      <div role="search" className="mb-6 grid gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <label htmlFor="product-search" className="mb-1.5 block text-sm font-medium">
            Search name or brand
          </label>
          <input
            id="product-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g. serum, Dewleaf"
            className={filterInput}
          />
        </div>
        <div>
          <label htmlFor="category" className="mb-1.5 block text-sm font-medium">
            Category
          </label>
          <select
            id="category"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className={filterInput}
          >
            <option value="">All categories</option>
            {filters.data?.[0]
              .filter((c) => c.is_active)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.active_product_count})
                </option>
              ))}
          </select>
        </div>
        <div>
          <label htmlFor="skin-type" className="mb-1.5 block text-sm font-medium">
            Suits skin type
          </label>
          <select
            id="skin-type"
            value={skinTypeId}
            onChange={(e) => {
              setSkinTypeId(e.target.value);
              setPage(1);
            }}
            className={filterInput}
          >
            <option value="">Any skin type</option>
            {filters.data?.[1]
              .filter((t) => t.name !== "Unknown")
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
          </select>
        </div>
      </div>

      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No products found"
          message={hasFilters ? "Try a different search or clear the filters." : "The catalog is empty."}
        />
      ) : (
        <>
          <ul className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            {data.items.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/products/${p.id}`}
                  className="flex h-full flex-col rounded-xl border border-stone-200 bg-white p-5 hover:border-emerald-600 focus-visible:outline-2 focus-visible:outline-emerald-600"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-sm font-medium text-emerald-800">{p.category_name}</span>
                    <span className="whitespace-nowrap font-semibold tabular-nums">{formatPrice(p.price)}</span>
                  </div>
                  <h2 className="mt-1 text-lg font-bold leading-snug">{p.name}</h2>
                  <p className="text-sm text-stone-600">{p.brand}</p>
                  <p className="mt-3 text-sm text-stone-600">
                    <span className="font-medium text-stone-800">Suits:</span> {p.skin_types || "Not specified"}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                    {p.has_allergy_conflict && <AllergyBadge />}
                    {p.user_count > 0 && (
                      <span className="text-sm text-stone-500">
                        Used by {p.user_count}
                        {p.avg_rating ? ` · ★ ${p.avg_rating}` : ""}
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} noun="products" />
        </>
      )}
    </div>
  );
}
