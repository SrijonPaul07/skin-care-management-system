"use client";

import Link from "next/link";
import { Card, ErrorState, Loading, PageHeader, Stat } from "@/components/ui";
import { api } from "@/lib/api";
import { APPOINTMENT_STATUS_LABELS, formatDate, formatDateTime, formatPrice, plural } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { AdminStats } from "@/types";

/** Horizontal bar list (HTML rows with a % width). */
function Bars({ rows, color = "bg-blush-600" }: { rows: { label: string; value: number }[]; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
          <span className="truncate text-cream-700" title={r.label}>
            {r.label}
          </span>
          <span className="h-3 rounded-full bg-cream-100">
            <span className={`block h-full rounded-full ${color}`} style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

/** Small column chart of orders per day (generate_series fills days with no orders). */
function OrdersChart({ days }: { days: AdminStats["ordersPerDay"] }) {
  const max = Math.max(1, ...days.map((d) => d.order_count));
  const total = days.reduce((n, d) => n + d.order_count, 0);
  return (
    <div>
      <p className="sr-only">
        {total} orders in the last 14 days.
      </p>
      <ol aria-hidden="true" className="flex h-28 items-end gap-1">
        {days.map((d) => (
          <li key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`${formatDate(d.day)}: ${d.order_count} orders, ${formatPrice(d.revenue)}`}>
            <span
              className="block rounded-t-md bg-linear-to-t from-blush-500 to-coral-400"
              style={{ height: `${Math.max(d.order_count ? 8 : 2, (d.order_count / max) * 100)}%`, opacity: d.order_count ? 1 : 0.25 }}
            />
          </li>
        ))}
      </ol>
      <div className="mt-1 flex justify-between text-xs text-cream-500" aria-hidden="true">
        <span>{formatDate(days[0]?.day, true)}</span>
        <span>{formatDate(days[days.length - 1]?.day, true)}</span>
      </div>
    </div>
  );
}

export default function AdminOverviewPage() {
  const { data, loading, error, reload } = useApi(() => api.get<AdminStats>("/admin/stats"));

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;
  const t = data.totals;

  return (
    <div className="space-y-6">
      <PageHeader title="Admin dashboard" description="Live numbers from the database views and aggregate queries." />

      {t.flagged_journal_entries > 0 && (
        <Link
          href="/admin/journal"
          className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-coral-50 px-5 py-4 ring-1 ring-coral-100 hover:bg-coral-100 focus-visible:outline-2 focus-visible:outline-coral-600"
        >
          <span>
            <span className="block font-display text-xl">Journal moderation</span>
            <span className="text-sm text-cream-700">
              {plural(t.flagged_journal_entries, "flagged entry", "flagged entries")} require review
            </span>
          </span>
          <span className="rounded-full bg-coral-600 px-4 py-2 text-sm font-semibold text-white">Review now</span>
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <Stat label="Users" value={t.total_users} hint={`${t.active_users} active · ${t.new_users_last_7_days} new this week`} />
        </Card>
        <Card>
          <Stat
            label="Products"
            value={t.total_products}
            hint={
              t.low_stock_products > 0 ? (
                <Link href="/admin/products" className="font-semibold text-amber-800 underline underline-offset-2">
                  {plural(t.low_stock_products, "product")} low on stock
                </Link>
              ) : (
                `${t.active_products} active in ${t.total_categories} categories`
              )
            }
          />
        </Card>
        <Card>
          <Stat
            label="Orders"
            value={t.total_orders}
            hint={
              <Link href="/admin/orders" className="font-semibold text-blush-800 underline underline-offset-2">
                {t.pending_orders} waiting to be handled
              </Link>
            }
          />
        </Card>
        <Card>
          <Stat label="Revenue" value={formatPrice(t.total_revenue)} hint="Orders not cancelled (cash on delivery)" />
        </Card>
        <Card>
          <Stat
            label="Pending appointments"
            value={t.pending_appointments}
            hint={
              <Link href="/admin/appointments" className="font-semibold text-blush-800 underline underline-offset-2">
                Review requests
              </Link>
            }
          />
        </Card>
        <Card>
          <Stat label="Active routines" value={t.active_routines} hint={`${t.total_appointments} appointments in total`} />
        </Card>
        <Card className="sm:col-span-2">
          <h2 className="mb-3 text-sm text-cream-600">Orders in the last 14 days</h2>
          <OrdersChart days={data.ordersPerDay} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 font-display text-xl">Appointments by status</h2>
          <Bars rows={data.appointmentsByStatus.map((r) => ({ label: APPOINTMENT_STATUS_LABELS[r.status], value: r.count }))} />
        </Card>
        <Card>
          <h2 className="mb-4 font-display text-xl">Users by skin type</h2>
          <Bars color="bg-coral-400" rows={data.skinTypes.map((r) => ({ label: r.skin_type, value: r.user_count }))} />
        </Card>
        <Card>
          <h2 className="mb-4 font-display text-xl">Active products per category</h2>
          <Bars rows={data.productsPerCategory.map((r) => ({ label: r.category, value: r.product_count }))} />
        </Card>
        <Card>
          <h2 className="mb-4 font-display text-xl">Most common allergies</h2>
          {data.allergens.length === 0 ? (
            <p className="text-cream-600">No allergies recorded yet.</p>
          ) : (
            <Bars color="bg-coral-400" rows={data.allergens.map((r) => ({ label: r.name, value: r.user_count }))} />
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="p-0">
          <h2 className="px-5 pt-5 font-display text-xl">Most used products</h2>
          <p className="px-5 text-sm text-cream-600">Ranked inside each category with the RANK() window function.</p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="border-b border-cream-200 text-cream-600">
                <tr>
                  <th scope="col" className="px-5 py-2 font-semibold">Product</th>
                  <th scope="col" className="px-3 py-2 font-semibold">Category</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Users</th>
                  <th scope="col" className="px-3 py-2 text-right font-semibold">Rating</th>
                  <th scope="col" className="px-5 py-2 text-right font-semibold">Rank</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-100">
                {data.topProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-2.5 font-medium">{p.name}</td>
                    <td className="px-3 py-2.5 text-cream-600">{p.category}</td>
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
          <h2 className="mb-3 font-display text-xl">Recent registrations</h2>
          <ul className="divide-y divide-cream-100">
            {data.recentUsers.map((u) => (
              <li key={u.id} className="py-2.5">
                <p className="font-medium">{u.full_name}</p>
                <p className="truncate text-sm text-cream-600">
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
