"use client";

import { useEffect, useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import { Button, Chip, EmptyState, ErrorState, Eyebrow, Loading, Pagination, Segmented } from "@/components/ui";
import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { Category, NamedRef, Paged, ProductSummary } from "@/types";

type Usage = "all" | "most" | "less";
type Sort = "recommended" | "popular" | "rating" | "price_asc" | "price_desc" | "name";

const SORTS: { value: Sort; label: string }[] = [
  { value: "recommended", label: "Recommended" },
  { value: "popular", label: "Most popular" },
  { value: "rating", label: "Top rated" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "name", label: "Name A–Z" },
];

interface Filters {
  minPrice: string;
  maxPrice: string;
  skinTypeIds: number[];
  concernIds: number[];
  sort: Sort;
}

const EMPTY: Filters = { minPrice: "", maxPrice: "", skinTypeIds: [], concernIds: [], sort: "recommended" };

const input =
  "block min-h-11 w-full rounded-xl border border-cream-300 bg-white px-3 text-base focus:border-blush-600 focus:outline-2 focus:outline-blush-600/30";

export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState(""); // search text after a short pause
  const [usage, setUsage] = useState<Usage>("all");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [applied, setApplied] = useState<Filters>(EMPTY); // what the list uses
  const [draft, setDraft] = useState<Filters>(EMPTY); // what the filter panel shows
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);

  // Wait until the user stops typing before searching.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const lookups = useApi(() =>
    Promise.all([api.get<Category[]>("/categories"), api.get<NamedRef[]>("/skin-types"), api.get<NamedRef[]>("/skin-concerns")]),
  );
  const [categories, skinTypes, concerns] = lookups.data ?? [[], [], []];

  const { data, loading, error, reload } = useApi(
    () =>
      api.get<Paged<ProductSummary>>("/products", {
        q: query,
        category_id: categoryId,
        usage,
        sort: applied.sort,
        skin_type_ids: applied.skinTypeIds.join(","),
        concern_ids: applied.concernIds.join(","),
        min_price: applied.minPrice,
        max_price: applied.maxPrice,
        status: "active",
        page,
        limit: 12,
      }),
    [query, categoryId, usage, applied, page],
  );

  const activeCount =
    applied.skinTypeIds.length + applied.concernIds.length + (applied.minPrice ? 1 : 0) + (applied.maxPrice ? 1 : 0);
  const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  function apply(e: React.FormEvent) {
    e.preventDefault();
    setApplied(draft);
    setPage(1);
    setFiltersOpen(false);
  }

  function reset() {
    setDraft(EMPTY);
    setApplied(EMPTY);
    setPage(1);
  }

  function chooseCategory(id: number | null) {
    setCategoryId(id);
    setPage(1);
  }

  function clearEverything() {
    reset();
    setSearch("");
    setCategoryId(null);
    setUsage("all");
  }

  return (
    <div>
      <div className="mb-6">
        <Eyebrow>Product finder</Eyebrow>
        <h1 className="mt-1 font-display text-4xl tracking-tight sm:text-5xl">Find your match</h1>
        <p className="mt-2 max-w-2xl text-cream-600">
          Products that suit your skin, your concerns and your budget come first. Anything with an ingredient from your
          allergy list is marked.
        </p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Segmented<Usage>
          label="Show"
          value={usage}
          onChange={(v) => {
            setUsage(v);
            setPage(1);
          }}
          options={[
            { value: "most", label: "Most Used" },
            { value: "less", label: "Less Used" },
            { value: "all", label: "All" },
          ]}
        />
        <div role="search" className="flex gap-2 lg:w-96">
          <label htmlFor="product-search" className="sr-only">
            Search name or brand
          </label>
          <input
            id="product-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or brand"
            className={input}
          />
          <Button
            variant="secondary"
            className="shrink-0 lg:hidden"
            aria-expanded={filtersOpen}
            aria-controls="filters"
            onClick={() => setFiltersOpen((o) => !o)}
          >
            Filters{activeCount ? ` (${activeCount})` : ""}
          </Button>
        </div>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Category">
        <Chip size="sm" selected={categoryId === null} onClick={() => chooseCategory(null)}>
          All
        </Chip>
        {categories
          .filter((c) => c.is_active && c.active_product_count > 0)
          .map((c) => (
            <Chip key={c.id} size="sm" selected={categoryId === c.id} onClick={() => chooseCategory(c.id)} className="shrink-0">
              {c.name}
            </Chip>
          ))}
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <form
          id="filters"
          onSubmit={apply}
          aria-label="Filters"
          className={`${filtersOpen ? "block" : "hidden"} h-fit space-y-6 rounded-3xl bg-white/85 p-5 shadow-sm ring-1 ring-white backdrop-blur lg:sticky lg:top-28 lg:block`}
        >
          <fieldset>
            <legend className="eyebrow">Price range (৳)</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="text-sm text-cream-700">
                Min
                <input
                  type="number"
                  min={0}
                  step={50}
                  inputMode="numeric"
                  value={draft.minPrice}
                  onChange={(e) => setDraft({ ...draft, minPrice: e.target.value })}
                  className={`${input} mt-1`}
                />
              </label>
              <label className="text-sm text-cream-700">
                Max
                <input
                  type="number"
                  min={0}
                  step={50}
                  inputMode="numeric"
                  value={draft.maxPrice}
                  onChange={(e) => setDraft({ ...draft, maxPrice: e.target.value })}
                  className={`${input} mt-1`}
                />
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend className="eyebrow">Skin type suitability</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {skinTypes
                .filter((t) => t.name !== "Unknown")
                .map((t) => (
                  <Chip
                    key={t.id}
                    size="sm"
                    role="checkbox"
                    selected={draft.skinTypeIds.includes(t.id)}
                    onClick={() => setDraft({ ...draft, skinTypeIds: toggle(draft.skinTypeIds, t.id) })}
                  >
                    {t.name}
                  </Chip>
                ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="eyebrow">Concerns</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {concerns.map((c) => (
                <Chip
                  key={c.id}
                  size="sm"
                  role="checkbox"
                  selected={draft.concernIds.includes(c.id)}
                  onClick={() => setDraft({ ...draft, concernIds: toggle(draft.concernIds, c.id) })}
                >
                  {c.name}
                </Chip>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className="eyebrow">Sort by</span>
            <select
              value={draft.sort}
              onChange={(e) => setDraft({ ...draft, sort: e.target.value as Sort })}
              className={`${input} mt-2`}
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-2">
            <Button type="submit">Apply Filters</Button>
            <Button variant="outline" onClick={reset}>
              Reset
            </Button>
          </div>
        </form>

        <section aria-labelledby="results">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="results" className="font-display text-2xl">
              Products for you
            </h2>
            {data && <p className="text-sm text-cream-600">{data.total} found</p>}
          </div>
          {loading && !data ? (
            <Loading />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : !data || data.items.length === 0 ? (
            <EmptyState
              title="No products found"
              message="Try a different search, another category, or reset the filters."
              action={
                <Button variant="secondary" onClick={clearEverything}>
                  Clear everything
                </Button>
              }
            />
          ) : (
            <>
              <ul className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
                {data.items.map((p) => (
                  <li key={p.id}>
                    <ProductCard product={p} />
                  </li>
                ))}
              </ul>
              <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} noun="products" />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
