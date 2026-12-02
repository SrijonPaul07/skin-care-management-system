"use client";

import { useEffect, useState } from "react";
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, Loading, PageHeader, Pagination } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { APPOINTMENT_STATUS_LABELS, APPOINTMENT_STATUS_TONE, formatDate, formatTime } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Appointment, AppointmentStatus, Paged } from "@/types";

const inputClass =
  "block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base focus:border-emerald-600 focus:outline-2 focus:outline-emerald-600/30";

/** Next steps an admin can take from each status (same rules as the API). */
const NEXT: Record<AppointmentStatus, { to: AppointmentStatus; label: string }[]> = {
  REQUESTED: [
    { to: "CONFIRMED", label: "Confirm" },
    { to: "CANCELLED", label: "Cancel" },
  ],
  CONFIRMED: [
    { to: "COMPLETED", label: "Mark completed" },
    { to: "CANCELLED", label: "Cancel" },
  ],
  COMPLETED: [],
  CANCELLED: [],
};

export default function AdminAppointmentsPage() {
  const { notify } = useToast();
  const [status, setStatus] = useState<AppointmentStatus | "">("REQUESTED");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<{ a: Appointment; to: AppointmentStatus } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, loading, error, reload } = useApi(
    () => api.get<Paged<Appointment>>("/appointments", { status, from, to, q: query, page, limit: 20 }),
    [status, from, to, query, page],
  );

  async function confirmChange() {
    if (!pending) return;
    setBusy(true);
    try {
      await api.patch(`/appointments/${pending.a.id}/status`, { status: pending.to });
      notify(`Appointment ${APPOINTMENT_STATUS_LABELS[pending.to].toLowerCase()}`);
      setPending(null);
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
        title="Appointments"
        description="Confirm requests, mark visits completed or cancel them. Every status change is written to the audit log by a database trigger."
      />

      <div role="search" className="mb-4 grid gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="appt-status" className="mb-1.5 block text-sm font-medium">Status</label>
          <select
            id="appt-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as AppointmentStatus | "");
              setPage(1);
            }}
            className={inputClass}
          >
            <option value="">All</option>
            {Object.entries(APPOINTMENT_STATUS_LABELS).map(([v, label]) => (
              <option key={v} value={v}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="appt-from" className="mb-1.5 block text-sm font-medium">From</label>
          <input id="appt-from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className={inputClass} />
        </div>
        <div>
          <label htmlFor="appt-to" className="mb-1.5 block text-sm font-medium">To</label>
          <input id="appt-to" type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} className={inputClass} />
        </div>
        <div>
          <label htmlFor="appt-search" className="mb-1.5 block text-sm font-medium">Patient name or email</label>
          <input id="appt-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} className={inputClass} />
        </div>
      </div>

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No appointments match" message={status === "REQUESTED" ? "There are no requests waiting." : "Try different filters."} />
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-stone-200 text-stone-600">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">When</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Patient</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Reason</th>
                  <th scope="col" className="px-3 py-3 font-semibold">Status</th>
                  <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.items.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap px-5 py-3">
                      <p className="font-medium">{formatDate(a.appointment_date)}</p>
                      <p className="text-stone-600">{formatTime(a.appointment_time)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-medium">{a.user_name}</p>
                      <p className="text-stone-600">{a.user_email}</p>
                    </td>
                    <td className="max-w-xs px-3 py-3">
                      <p>{a.reason}</p>
                      {a.notes && <p className="text-stone-600">{a.notes}</p>}
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={APPOINTMENT_STATUS_TONE[a.status]}>{APPOINTMENT_STATUS_LABELS[a.status]}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-5 py-2 text-right">
                      {NEXT[a.status].map((n) => (
                        <Button
                          key={n.to}
                          variant={n.to === "CANCELLED" ? "ghost" : "secondary"}
                          className="ml-1 px-3"
                          onClick={() => setPending({ a, to: n.to })}
                        >
                          {n.label}
                        </Button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} noun="appointments" />
        </>
      )}

      <ConfirmDialog
        open={!!pending}
        title={pending ? `${NEXT[pending.a.status].find((n) => n.to === pending.to)?.label} appointment?` : ""}
        message={
          pending &&
          `${pending.a.user_name}, ${formatDate(pending.a.appointment_date)} at ${formatTime(pending.a.appointment_time)}. ${
            pending.to === "CANCELLED" ? "The slot becomes free again." : ""
          }`
        }
        confirmLabel={pending ? (NEXT[pending.a.status].find((n) => n.to === pending.to)?.label ?? "Confirm") : "Confirm"}
        danger={pending?.to === "CANCELLED"}
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={confirmChange}
      />
    </div>
  );
}
