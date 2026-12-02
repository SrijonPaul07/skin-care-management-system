"use client";

import { useState } from "react";
import { CABINET_STATUS_LABELS } from "@/lib/format";
import type { CabinetItem, CabinetStatus } from "@/types";
import { Alert, Button, ScorePicker, SelectField, TextArea, TextField } from "./ui";

export interface CabinetValues {
  start_date: string | null;
  end_date: string | null;
  status: CabinetStatus;
  frequency: string | null;
  personal_notes: string | null;
  rating: number | null;
}

/** Form for adding a product to the cabinet, or editing a cabinet item. */
export function CabinetForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Partial<CabinetItem>;
  submitLabel: string;
  onSubmit: (values: CabinetValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [v, setV] = useState({
    start_date: initial?.start_date ?? "",
    end_date: initial?.end_date ?? "",
    status: (initial?.status ?? "CURRENT") as CabinetStatus,
    frequency: initial?.frequency ?? "Daily",
    personal_notes: initial?.personal_notes ?? "",
    rating: initial?.rating ?? null,
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (v.start_date && v.end_date && v.end_date < v.start_date) {
      setError("End date cannot be before the start date.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        start_date: v.start_date || null,
        end_date: v.end_date || null,
        status: v.status,
        frequency: v.frequency.trim() || null,
        personal_notes: v.personal_notes.trim() || null,
        rating: v.rating,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {error && <Alert>{error}</Alert>}
      <SelectField label="Status" value={v.status} onChange={(e) => setV({ ...v, status: e.target.value as CabinetStatus })}>
        {Object.entries(CABINET_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Started on" type="date" value={v.start_date} onChange={(e) => setV({ ...v, start_date: e.target.value })} />
        <TextField label="Stopped on" type="date" value={v.end_date} onChange={(e) => setV({ ...v, end_date: e.target.value })} />
      </div>
      <TextField
        label="How often"
        value={v.frequency}
        maxLength={100}
        onChange={(e) => setV({ ...v, frequency: e.target.value })}
        hint="For example: Daily, Every night, 3 times a week"
      />
      <ScorePicker
        label="Your rating (optional)"
        value={v.rating}
        onChange={(rating) => setV({ ...v, rating })}
        lowLabel="Poor"
        highLabel="Excellent"
        allowClear
      />
      <TextArea
        label="Personal notes"
        value={v.personal_notes}
        maxLength={2000}
        onChange={(e) => setV({ ...v, personal_notes: e.target.value })}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
