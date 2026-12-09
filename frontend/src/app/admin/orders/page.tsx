"use client";

import { useState } from "react";
import { Badge, Button, EmptyState, ErrorState, Loading, PageHeader, Pagination, Segmented } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice, ORDER_STATUS_LABELS, ORDER_STATUS_TONE } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Order, OrderStatus, Paged } from "@/types";

type Filter = "" | OrderStatus;

/** The same transitions the API allows. */
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};

const ACTION_LABEL: Record<OrderStatus, string> = {
  PLACED: "Placed",
  CONFIRMED: "Confirm",
  SHIPPED: "Mark shipped",
  DELIVERED: "Mark delivered",
  CANCELLED: "Cancel",
};

export default function AdminOrdersPage() {
  const { notify } = useToast();
  const [status, setStatus] = useState<Filter>("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<number | null>(null);
  const { data, loading, error, reload } = useApi(
    () => api.get<Paged<Order>>("/admin/orders", { status, page, limit: 20 }),
    [status, page],
  );

  async function move(o: Order, to: OrderStatus) {
    setBusy(o.id);
    try {
      await api.patch(`/admin/orders/${o.id}/status`, { status: to });
      notify(`Order #${o.id}: ${ORDER_STATUS_LABELS[to].toLowerCase()}`);
      reload();
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Orders"
        description="Cash-on-delivery orders. Cancelling puts the items back in stock; delivered and cancelled orders are final."
      />
      <Segmented<Filter>
        label="Status"
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
        className="mb-4 max-w-full overflow-x-auto"
        options={[{ value: "", label: "All" }, ...(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map((s) => ({ value: s, label: ORDER_STATUS_LABELS[s] }))]}
      />

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No orders" message={status ? "No orders with this status." : "Nobody has ordered yet."} />
      ) : (
        <>
          <ul className={`space-y-3 ${loading ? "opacity-60" : ""}`}>
            {data.items.map((o) => (
              <li key={o.id} className="rounded-3xl bg-white/85 p-5 shadow-sm ring-1 ring-white">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-display text-xl">
                      Order #{o.id} <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABELS[o.status]}</Badge>
                    </p>
                    <p className="text-sm text-cream-600">
                      {o.user_name} ({o.user_email}) · {formatDateTime(o.created_at)}
                    </p>
                  </div>
                  <p className="font-display text-2xl tabular-nums">{formatPrice(o.total_amount)}</p>
                </div>
                <p className="mt-2 text-sm text-cream-700">
                  {o.items.map((i) => `${i.name} × ${i.quantity}`).join(", ")}
                </p>
                <p className="mt-1 text-sm text-cream-600">
                  Deliver to {o.shipping_name}, {o.shipping_phone} · {o.shipping_address}
                </p>
                {NEXT[o.status].length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {NEXT[o.status].map((to) => (
                      <Button
                        key={to}
                        variant={to === "CANCELLED" ? "ghost" : "primary"}
                        className={to === "CANCELLED" ? "text-rose-800" : ""}
                        loading={busy === o.id}
                        onClick={() => move(o, to)}
                      >
                        {ACTION_LABEL[to]}
                        <span className="sr-only"> order #{o.id}</span>
                      </Button>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} noun="orders" />
        </>
      )}
    </div>
  );
}
