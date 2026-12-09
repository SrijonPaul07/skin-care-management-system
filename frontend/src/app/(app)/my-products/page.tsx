"use client";

import Link from "next/link";
import { useState } from "react";
import { CabinetForm } from "@/components/CabinetForm";
import {
  AllergyBadge,
  Badge,
  Button,
  ButtonLink,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
} from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { CABINET_STATUS_LABELS, formatDate } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { CabinetItem, CabinetStatus } from "@/types";

const statusTone: Record<CabinetStatus, "green" | "amber" | "gray" | "pink"> = {
  CURRENT: "green",
  PAUSED: "amber",
  FINISHED: "gray",
  DISCONTINUED: "pink",
};

const tabs: { value: CabinetStatus | ""; label: string }[] = [
  { value: "", label: "All" },
  { value: "CURRENT", label: "Using now" },
  { value: "PAUSED", label: "Paused" },
  { value: "FINISHED", label: "Finished" },
  { value: "DISCONTINUED", label: "Stopped" },
];

export default function MyProductsPage() {
  const { notify } = useToast();
  const [status, setStatus] = useState<CabinetStatus | "">("");
  const { data, loading, error, reload } = useApi(() => api.get<CabinetItem[]>("/my-products", { status }), [status]);
  const [editing, setEditing] = useState<CabinetItem | null>(null);
  const [removing, setRemoving] = useState<CabinetItem | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleRemove() {
    if (!removing) return;
    setBusy(true);
    try {
      await api.del(`/my-products/${removing.id}`);
      notify(`${removing.product_name} removed`);
      setRemoving(null);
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
        title="My cabinet"
        description="The products you use, with how often and how well they work for you."
        actions={<ButtonLink href="/products">Add from catalog</ButtonLink>}
      />

      <div role="tablist" aria-label="Filter by status" className="mb-5 flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.value}
            role="tab"
            type="button"
            aria-selected={status === t.value}
            onClick={() => setStatus(t.value)}
            className="min-h-11 whitespace-nowrap rounded-full border border-cream-300 bg-white px-4 text-sm font-semibold aria-selected:border-blush-700 aria-selected:bg-blush-700 aria-selected:text-white"
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <Loading />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.length === 0 ? (
        <EmptyState
          title={status ? "Nothing here" : "Your cabinet is empty"}
          message={status ? "No products with this status." : "Add the products you use to keep track of them."}
          action={!status && <ButtonLink href="/products">Browse products</ButtonLink>}
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {data.map((item) => (
            <li key={item.id} className="flex flex-col rounded-2xl border border-cream-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm text-blush-800">{item.category_name}</p>
                  <Link href={`/products/${item.product_id}`} className="font-display text-lg font-semibold hover:underline">
                    {item.product_name}
                  </Link>
                  <p className="text-sm text-cream-600">{item.brand}</p>
                </div>
                <Badge tone={statusTone[item.status]}>{CABINET_STATUS_LABELS[item.status]}</Badge>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <div>
                  <dt className="text-cream-500">Since</dt>
                  <dd className="font-medium">{formatDate(item.start_date)}</dd>
                </div>
                <div>
                  <dt className="text-cream-500">{item.end_date ? "Until" : "How often"}</dt>
                  <dd className="font-medium">{item.end_date ? formatDate(item.end_date) : item.frequency || "—"}</dd>
                </div>
                <div>
                  <dt className="text-cream-500">Rating</dt>
                  <dd className="font-medium" aria-label={item.rating ? `${item.rating} out of 5` : "Not rated"}>
                    {item.rating ? "★".repeat(item.rating) + "☆".repeat(5 - item.rating) : "Not rated"}
                  </dd>
                </div>
              </dl>
              {item.personal_notes && <p className="mt-3 text-sm text-cream-700">{item.personal_notes}</p>}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                {item.has_allergy_conflict && <AllergyBadge />}
                <span className="flex-1" />
                <Button variant="ghost" onClick={() => setRemoving(item)}>
                  Remove
                </Button>
                <Button variant="secondary" onClick={() => setEditing(item)}>
                  Edit
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!editing} onClose={() => setEditing(null)} title={editing ? `Edit ${editing.product_name}` : ""}>
        {editing && (
          <CabinetForm
            initial={editing}
            submitLabel="Save changes"
            onCancel={() => setEditing(null)}
            onSubmit={async (values) => {
              await api.put(`/my-products/${editing.id}`, values);
              notify("Cabinet item updated");
              setEditing(null);
              reload();
            }}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={!!removing}
        title="Remove from cabinet?"
        message={
          <>
            <strong>{removing?.product_name}</strong> and your notes about it will be removed. Routines that use it
            are not changed.
          </>
        }
        confirmLabel="Remove"
        busy={busy}
        onConfirm={handleRemove}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
