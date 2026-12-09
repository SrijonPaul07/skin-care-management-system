"use client";

import Link from "next/link";
import { Badge, ButtonLink, EmptyState, ErrorState, Loading, PageHeader } from "@/components/ui";
import { api } from "@/lib/api";
import { plural, ROUTINE_TYPE_LABELS } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { RoutineSummary } from "@/types";

export default function RoutinesPage() {
  const { data, loading, error, reload } = useApi(() => api.get<RoutineSummary[]>("/routines"));

  return (
    <div>
      <PageHeader
        title="Routines"
        description="Your step-by-step skin-care routines."
        actions={<ButtonLink href="/routines/new">New routine</ButtonLink>}
      />
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.length === 0 ? (
        <EmptyState
          title="You haven't created a routine yet"
          message="A routine is an ordered list of products, like Cleanser, Serum, Moisturizer, Sunscreen."
          action={<ButtonLink href="/routines/new">Create your first routine</ButtonLink>}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.map((r) => (
            <li key={r.id}>
              <Link
                href={`/routines/${r.id}`}
                className={`block h-full rounded-2xl border bg-white p-5 hover:border-blush-600 focus-visible:outline-2 focus-visible:outline-blush-600 ${
                  r.is_active ? "border-cream-200" : "border-dashed border-cream-300 opacity-75"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <Badge tone={r.routine_type === "NIGHT" ? "blue" : r.routine_type === "MORNING" ? "amber" : "gray"}>
                    {ROUTINE_TYPE_LABELS[r.routine_type]}
                  </Badge>
                  {!r.is_active && <Badge>Inactive</Badge>}
                </div>
                <h2 className="mt-2 font-display text-xl font-semibold">{r.name}</h2>
                <p className="text-sm text-cream-600">{plural(r.step_count, "step")}</p>
                {r.product_names.length > 0 && (
                  <ol className="mt-3 space-y-1 text-sm text-cream-700">
                    {r.product_names.map((name, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="w-5 shrink-0 text-right font-semibold text-blush-700">{i + 1}.</span>
                        <span className="truncate">{name}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
