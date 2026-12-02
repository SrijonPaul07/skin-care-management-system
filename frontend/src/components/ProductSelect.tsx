"use client";

import { api } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { Paged, ProductSummary } from "@/types";
import { SelectField } from "./ui";

/** Loads active products once, for use in pickers. */
export function useActiveProducts() {
  return useApi(() => api.get<Paged<ProductSummary>>("/products", { status: "active", limit: 100 }));
}

/** A <select> of active products, grouped by category. */
export function ProductSelect({
  products,
  value,
  onChange,
  label = "Product",
  error,
}: {
  products: ProductSummary[];
  value: string;
  onChange: (id: string) => void;
  label?: string;
  error?: string | null;
}) {
  const groups = new Map<string, ProductSummary[]>();
  for (const p of products) {
    groups.set(p.category_name, [...(groups.get(p.category_name) ?? []), p]);
  }
  return (
    <SelectField label={label} value={value} onChange={(e) => onChange(e.target.value)} error={error}>
      <option value="">Choose a product…</option>
      {[...groups.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([category, items]) => (
          <optgroup key={category} label={category}>
            {items.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.brand ? ` (${p.brand})` : ""}
                {p.has_allergy_conflict ? " ⚠ allergy" : ""}
              </option>
            ))}
          </optgroup>
        ))}
    </SelectField>
  );
}
