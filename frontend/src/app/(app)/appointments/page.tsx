"use client";

import { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  TextArea,
  TextField,
} from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { APPOINTMENT_STATUS_LABELS, APPOINTMENT_STATUS_TONE, formatDate, formatTime, todayISO } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Appointment, Paged } from "@/types";

export default function AppointmentsPage() {
  const { notify } = useToast();
  const { data, loading, error, reload } = useApi(() => api.get<Paged<Appointment>>("/appointments", { limit: 50 }));
  const [form, setForm] = useState<{ appointment?: Appointment } | null>(null);
  const [cancelling, setCancelling] = useState<Appointment | null>(null);
  const [busy, setBusy] = useState(false);

  const today = todayISO();
  const upcoming = data?.items.filter((a) => a.appointment_date >= today && ["REQUESTED", "CONFIRMED"].includes(a.status)) ?? [];
  const past = data?.items.filter((a) => !upcoming.includes(a)) ?? [];

  return (
    <div>
      <PageHeader
        title="Appointments"
        description="Request a consultation. The clinic confirms your slot. Slots are every 30 minutes, 9:00 AM to 4:30 PM."
        actions={<Button onClick={() => setForm({})}>Request appointment</Button>}
      />

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="No appointments yet"
          message="Book a consultation if you'd like advice on your routine."
          action={<Button onClick={() => setForm({})}>Request appointment</Button>}
        />
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 font-display text-xl font-semibold">Upcoming</h2>
            {upcoming.length === 0 ? (
              <Card><p className="text-cream-600">Nothing upcoming.</p></Card>
            ) : (
              <ul className="grid gap-4 md:grid-cols-2">
                {upcoming.map((a) => (
                  <AppointmentCard
                    key={a.id}
                    a={a}
                    actions={
                      <>
                        <Button variant="ghost" onClick={() => setCancelling(a)}>Cancel</Button>
                        {a.status === "REQUESTED" && (
                          <Button variant="secondary" onClick={() => setForm({ appointment: a })}>Change</Button>
                        )}
                      </>
                    }
                  />
                ))}
              </ul>
            )}
          </section>
          {past.length > 0 && (
            <section>
              <h2 className="mb-3 font-display text-xl font-semibold">Past and cancelled</h2>
              <ul className="grid gap-4 md:grid-cols-2">
                {past.map((a) => <AppointmentCard key={a.id} a={a} />)}
              </ul>
            </section>
          )}
        </div>
      )}

      <Dialog open={!!form} onClose={() => setForm(null)} title={form?.appointment ? "Change request" : "Request an appointment"}>
        {form && (
          <AppointmentForm
            appointment={form.appointment}
            onCancel={() => setForm(null)}
            onSaved={(msg) => {
              notify(msg);
              setForm(null);
              reload();
            }}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={!!cancelling}
        title="Cancel this appointment?"
        message={cancelling && `${formatDate(cancelling.appointment_date)} at ${formatTime(cancelling.appointment_time)} will be cancelled and the slot freed.`}
        confirmLabel="Cancel appointment"
        busy={busy}
        onCancel={() => setCancelling(null)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await api.patch(`/appointments/${cancelling!.id}/status`, { status: "CANCELLED" });
            notify("Appointment cancelled");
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

function AppointmentCard({ a, actions }: { a: Appointment; actions?: React.ReactNode }) {
  return (
    <li className="flex flex-col rounded-2xl border border-cream-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-lg font-semibold">{formatDate(a.appointment_date)}</p>
          <p className="text-cream-600">{formatTime(a.appointment_time)}</p>
        </div>
        <Badge tone={APPOINTMENT_STATUS_TONE[a.status]}>{APPOINTMENT_STATUS_LABELS[a.status]}</Badge>
      </div>
      <p className="mt-3 text-cream-800">{a.reason}</p>
      {a.notes && <p className="mt-1 text-sm text-cream-600">{a.notes}</p>}
      {actions && <div className="mt-auto flex justify-end gap-2 pt-4">{actions}</div>}
    </li>
  );
}

function AppointmentForm({
  appointment,
  onSaved,
  onCancel,
}: {
  appointment?: Appointment;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(appointment?.appointment_date ?? todayISO(1));
  const [time, setTime] = useState(appointment?.appointment_time ?? "");
  const [reason, setReason] = useState(appointment?.reason ?? "");
  const [notes, setNotes] = useState(appointment?.notes ?? "");
  // Free slots, remembered together with the date they were loaded for.
  const [slotState, setSlotState] = useState<{ date: string; slots: string[] | null; error: string | null }>({
    date: "",
    slots: null,
    error: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const current = slotState.date === date ? slotState : { slots: null, error: null };
  const slots = current.slots;
  const slotsError = current.error;

  // Load free slots whenever the date changes.
  useEffect(() => {
    if (!date) return;
    let active = true;
    api.get<string[]>("/appointments/available-slots", { date }).then(
      (s) => {
        if (!active) return;
        // When changing a request, its own current slot is still a valid choice.
        const own = appointment && appointment.appointment_date === date ? [appointment.appointment_time] : [];
        setSlotState({ date, slots: [...new Set([...own, ...s])].sort(), error: null });
      },
      (err) => active && setSlotState({ date, slots: null, error: errorMessage(err) }),
    );
    return () => {
      active = false;
    };
  }, [date, appointment]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!date || date < todayISO()) return setError("Choose today or a future date.");
    if (!time) return setError("Choose a time slot.");
    if (reason.trim().length < 3) return setError("Tell us briefly why you'd like to come (at least 3 characters).");
    setBusy(true);
    setError(null);
    const body = { appointment_date: date, appointment_time: time, reason: reason.trim(), notes: notes.trim() || null };
    try {
      if (appointment) await api.put(`/appointments/${appointment.id}`, body);
      else await api.post("/appointments", body);
      onSaved(appointment ? "Request updated" : "Appointment requested. You'll see it here once confirmed.");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && <Alert>{error}</Alert>}
      <div className="max-w-xs">
        <TextField
          label="Date"
          type="date"
          value={date}
          min={todayISO()}
          onChange={(e) => {
            setDate(e.target.value);
            setTime("");
          }}
          required
        />
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-cream-800">Time</legend>
        {slotsError ? (
          <p className="mt-2 text-sm text-rose-700">{slotsError}</p>
        ) : slots === null ? (
          <p className="mt-2 text-sm text-cream-600">Loading free slots…</p>
        ) : slots.length === 0 ? (
          <p className="mt-2 text-sm text-cream-600">No free slots on this date. Please choose another day.</p>
        ) : (
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Free time slots">
            {slots.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={time === s}
                onClick={() => setTime(s)}
                className={`min-h-11 whitespace-nowrap rounded-lg border text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-600 ${
                  time === s ? "border-blush-700 bg-blush-700 text-white" : "border-cream-300 hover:bg-blush-50"
                }`}
              >
                {formatTime(s)}
              </button>
            ))}
          </div>
        )}
      </fieldset>
      <TextArea label="Reason" value={reason} maxLength={1000} onChange={(e) => setReason(e.target.value)} required />
      <TextArea label="Notes (optional)" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Close</Button>
        <Button type="submit" loading={busy}>{appointment ? "Save changes" : "Send request"}</Button>
      </div>
    </form>
  );
}
