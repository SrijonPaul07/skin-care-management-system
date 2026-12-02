"use client";

import Link from "next/link";
import { Card, ErrorState, Loading, PageHeader, Stat } from "@/components/ui";
import { api } from "@/lib/api";
import { APPOINTMENT_STATUS_LABELS, formatDateTime } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { AdminStats } from "@/types";

/** Horizontal bar list (HTML rows with a % width). */
function Bars({ rows, color = "bg-emerald-600" }: { rows: { label: string; value: number }[]; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
          <span className="truncate text-stone-700" title={r.label}>
            {r.label}
          </span>
          <span className="h-3 rounded-full bg-stone-100">
            <span className={`block h-full rounded-full ${color}`} style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

export default function AdminOverviewPage() {
  const { data, loading, error, reload } = useApi(() => api.get<AdminStats>("/admin/stats"));

  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;
  const t = data.totals;

  return (
    <div className="space-y-6">
      <PageHeader title="Admin overview" description="Live numbers from the database views and aggregate queries." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <Stat label="Users" value={t.total_users} hint={`${t.active_users} active · ${t.new_users_last_7_days} new this week`} />
        </Card>
        <Card>
          <Stat label="Products" value={t.total_products} hint={`${t.active_products} active in ${t.total_categories} categories`} />
        </Card>
        <Card>
          <Stat
            label="Pending appointments"
            value={t.pending_appointments}
            hint={
              <Link href="/admin/appointments" className="font-semibold text-emerald-800 underline underline-offset-2">
                Review requests
              </Link>
            }
          />
        </Card>
        <Card>
          <Stat label="Active routines" value={t.active_routines} hint={`${t.total_appointments} appointments in total`} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-bold">Appointments by status</h2>
          <Bars rows={data.appointmentsByStatus.map((r) => ({ label: APPOINTMENT_STATUS_LABELS[r.status], value: r.count }))} />
        </Card>
        <Card>
          <h2 className="mb-4 font-bold">Users by skin type</h2>
          <Bars color="bg-rose-400" rows={data.skinTypes.map((r) => ({ label: r.skin_type, value: r.user_count }))} />
        </Card>
        <Card>
          <h2 className="mb-4 font-bold">Active products per category</h2>
          <Bars rows={data.productsPerCategory.map((r) => ({ label: r.category, value: r.product_count }))} />
        </Card>
        <Card>
          <h2 className="mb-4 font-bold">Most common allergies</h2>
          {data.allergens.length === 0 ? (
            <p className="text-stone-600">No allergies recorded yet.</p>
          ) : (
            <Bars color="bg-rose-400" rows={data.allergens.map((r) => ({ label: r.name, value: r.user_count }))} />
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="p-0">
          <h2 className="px-5 pt-5 font-bold">Most used products</h2>
          <p className="px-5 text-sm text-stone-600">Ranked inside each category with the RANK() window function.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-stone-200 text-stone-600">
                <tr>
                  <th scope="col" className="px-5 py-2 font-semibold">Product</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Category</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Users</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Rating</th>
                  <th scope="col" className="px-5 py-2 text-right font-semibold">Rank</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.topProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-2.5 font-medium">{p.name}</td>
                    <td className="px-3 py-2.5 text-stone-600">{p.category}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{p.user_count}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{p.avg_rating ?? "—"}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums">#{p.rank_in_category}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Recent registrations</h2>
          <ul className="divide-y divide-stone-100">
            {data.recentUsers.map((u) => (
              <li key={u.id} className="py-2.5">
                <p className="font-medium">{u.full_name}</p>
                <p className="truncate text-sm text-stone-600">
                  {u.email} · {formatDateTime(u.created_at)}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
