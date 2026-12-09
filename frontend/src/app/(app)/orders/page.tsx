"use client";

import { useState } from "react";
import { Alert, Badge, Button, ButtonLink, ConfirmDialog, EmptyState, ErrorState, Eyebrow, Loading } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatPrice, ORDER_STATUS_LABELS, ORDER_STATUS_TONE, plural } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Order, OrderStatus } from "@/types";

const STEPS: OrderStatus[] = ["PLACED", "CONFIRMED", "SHIPPED", "DELIVERED"];

/** Placed → Confirmed → Shipped → Delivered, with the reached steps filled in. */
function OrderSteps({ status }: { status: OrderStatus }) {
  if (status === "CANCELLED") return null;
  const reached = STEPS.indexOf(status);
  return (
    <ol className="mt-3 grid grid-cols-4 gap-1" aria-label="Order progress">
      {STEPS.map((s, i) => (
        <li key={s} className="text-center">
          <span className={`block h-1.5 rounded-full ${i <= reached ? "bg-coral-500" : "bg-cream-200"}`} />
          <span className={`mt-1 block text-[0.7rem] font-semibold ${i <= reached ? "text-cream-800" : "text-cream-500"}`}>
            {ORDER_STATUS_LABELS[s]}
            <span className="sr-only">{i <= reached ? " (done)" : " (not yet)"}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export default function OrdersPage() {
  const { notify } = useToast();
  const { data, loading, error, reload } = useApi(() => api.get<Order[]>("/orders"));
  const [cancelling, setCancelling] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const placed = Number(new URLSearchParams(window.location.search).get("placed")) || null;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <Eyebrow>Shopping</Eyebrow>
        <h1 className="mt-1 font-display text-4xl tracking-tight sm:text-5xl">My orders</h1>
      </div>
      {placed && (
        <div className="mb-4">
          <Alert tone="info">Thank you! Order #{placed} is placed. Pay in cash when it arrives.</Alert>
        </div>
      )}
      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : data.length === 0 ? (
        <EmptyState title="No orders yet" action={<ButtonLink href="/products">Start shopping</ButtonLink>} />
      ) : (
        <ul className="space-y-4">
          {data.map((o) => (
            <li key={o.id} className="rounded-3xl bg-white/85 p-5 shadow-sm ring-1 ring-white">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-2xl">Order #{o.id}</p>
                  <p className="text-sm text-cream-600">
                    {formatDateTime(o.created_at)} · {plural(o.items.reduce((n, i) => n + i.quantity, 0), "item")}
                  </p>
                </div>
                <div className="text-right">
                  <Badge tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABELS[o.status]}</Badge>
                  <p className="mt-1 font-display text-2xl tabular-nums">{formatPrice(o.total_amount)}</p>
                </div>
              </div>
              <OrderSteps status={o.status} />
              <ul className="mt-4 divide-y divide-cream-100 text-sm">
                {o.items.map((i) => (
                  <li key={i.product_id} className="flex justify-between gap-3 py-2">
                    <span>
                      {i.name} <span className="text-cream-500">× {i.quantity}</span>
                    </span>
                    <span className="tabular-nums">{formatPrice(i.line_total)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-sm text-cream-600">
                Deliver to {o.shipping_name}, {o.shipping_phone} · {o.shipping_address}
              </p>
              {o.status === "PLACED" && (
                <Button variant="ghost" className="mt-2 px-3 text-rose-800" onClick={() => setCancelling(o)}>
                  Cancel order<span className="sr-only"> #{o.id}</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={!!cancelling}
        title="Cancel this order?"
        message={`Order #${cancelling?.id} will be cancelled. You can only cancel before the clinic confirms it.`}
        confirmLabel="Cancel order"
        busy={busy}
        onCancel={() => setCancelling(null)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await api.post(`/orders/${cancelling!.id}/cancel`);
            notify("Order cancelled");
            setCancelling(null);
            reload();
          } catch (err) {
            notify(errorMessage(err), "error");
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
