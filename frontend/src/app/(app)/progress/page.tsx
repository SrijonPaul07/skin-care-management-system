"use client";

import { useState } from "react";
import { ProgressChart } from "@/components/ProgressChart";
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  ScorePicker,
  TextArea,
  TextField,
} from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatDate, SCORE_LABELS, todayISO } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { ProgressRecord, ProgressSummary, TrendPoint } from "@/types";

interface Loaded {
  records: ProgressRecord[];
  summary: ProgressSummary;
  trend: TrendPoint[];
}

export default function ProgressPage() {
  const { notify } = useToast();
  const { data, loading, error, reload } = useApi<Loaded>(async () => {
    const [list, trend] = await Promise.all([
      api.get<{ records: ProgressRecord[]; summary: ProgressSummary }>("/progress"),
      api.get<TrendPoint[]>("/progress/trend"),
    ]);
    return { ...list, trend };
  });
  const [formOpen, setFormOpen] = useState<{ record?: ProgressRecord } | null>(null);
  const [deleting, setDeleting] = useState<ProgressRecord | null>(null);
  const [busy, setBusy] = useState(false);

  const latest = data?.trend[data.trend.length - 1];

  return (
    <div>
      <PageHeader
        title="Progress"
        description="Rate how your skin looks and feels. These are your own observations, not a medical measurement."
        actions={<Button onClick={() => setFormOpen({})}>Record today</Button>}
      />

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : data.records.length === 0 ? (
        <EmptyState
          title="No progress records yet"
          message="Score your skin from 1 to 5 every week or two to see how it changes."
          action={<Button onClick={() => setFormOpen({})}>Add your first record</Button>}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-sm text-sand-600">Latest overall</p>
              <p className="mt-1 text-3xl font-display font-semibold tabular-nums">
                {latest?.overall_score}
                <span className="text-lg text-sand-400">/5</span>
              </p>
              {latest?.change_from_previous != null && latest.change_from_previous !== 0 && (
                <p className={`text-sm font-semibold ${latest.change_from_previous > 0 ? "text-sage-700" : "text-rose-700"}`}>
                  {latest.change_from_previous > 0 ? "▲" : "▼"} {Math.abs(latest.change_from_previous)} since last record
                </p>
              )}
            </Card>
            <Card>
              <p className="text-sm text-sand-600">Average overall</p>
              <p className="mt-1 text-3xl font-display font-semibold tabular-nums">{data.summary.avg_overall ?? "—"}</p>
            </Card>
            <Card>
              <p className="text-sm text-sand-600">Average acne</p>
              <p className="mt-1 text-3xl font-display font-semibold tabular-nums">{data.summary.avg_acne ?? "—"}</p>
            </Card>
            <Card>
              <p className="text-sm text-sand-600">Records</p>
              <p className="mt-1 text-3xl font-display font-semibold tabular-nums">{data.summary.record_count}</p>
              <p className="text-sm text-sand-600">since {formatDate(data.summary.first_date)}</p>
            </Card>
          </div>

          <Card>
            <h2 className="mb-4 font-display text-lg font-semibold">Over time</h2>
            <ProgressChart points={data.trend} />
          </Card>

          <Card className="p-0">
            <h2 className="px-5 pt-5 font-display text-lg font-semibold">History</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-sand-200 text-sand-600">
                  <tr>
                    <th scope="col" className="px-5 py-2 font-semibold">Date</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Overall</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Acne</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Dryness</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Oiliness</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Redness</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Notes</th>
                    <th scope="col" className="px-5 py-2"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-100">
                  {data.records.map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap px-5 py-3 font-medium">{formatDate(r.recorded_date)}</td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">{r.overall_condition_score}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.acne_severity ?? "—"}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.dryness_level ?? "—"}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.oiliness_level ?? "—"}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.redness_level ?? "—"}</td>
                      <td className="max-w-56 truncate px-3 py-3 text-sand-600" title={r.notes ?? ""}>{r.notes ?? ""}</td>
                      <td className="whitespace-nowrap px-5 py-2 text-right">
                        <Button variant="ghost" className="px-3" onClick={() => setFormOpen({ record: r })}>Edit</Button>
                        <Button variant="ghost" className="px-3 text-rose-800" onClick={() => setDeleting(r)}>Delete</Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      <Dialog open={!!formOpen} onClose={() => setFormOpen(null)} title={formOpen?.record ? "Edit record" : "Record your skin"} wide>
        {formOpen && (
          <ProgressForm
            record={formOpen.record}
            onCancel={() => setFormOpen(null)}
            onSaved={(msg) => {
              notify(msg);
              setFormOpen(null);
              reload();
            }}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        title="Delete this record?"
        message={`The record from ${formatDate(deleting?.recorded_date)} will be deleted.`}
        confirmLabel="Delete"
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await api.del(`/progress/${deleting!.id}`);
            notify("Record deleted");
            setDeleting(null);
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

function ProgressForm({
  record,
  onSaved,
  onCancel,
}: {
  record?: ProgressRecord;
  onSaved: (message: string) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(record?.recorded_date ?? todayISO());
  const [overall, setOverall] = useState<number | null>(record?.overall_condition_score ?? null);
  const [acne, setAcne] = useState<number | null>(record?.acne_severity ?? null);
  const [dryness, setDryness] = useState<number | null>(record?.dryness_level ?? null);
  const [oiliness, setOiliness] = useState<number | null>(record?.oiliness_level ?? null);
  const [redness, setRedness] = useState<number | null>(record?.redness_level ?? null);
  const [notes, setNotes] = useState(record?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!overall) return setError("Choose an overall score from 1 to 5.");
    if (!date || date > todayISO()) return setError("The date cannot be in the future.");
    setBusy(true);
    setError(null);
    const body = {
      recorded_date: date,
      overall_condition_score: overall,
      acne_severity: acne,
      dryness_level: dryness,
      oiliness_level: oiliness,
      redness_level: redness,
      notes: notes.trim() || null,
    };
    try {
      if (record) await api.put(`/progress/${record.id}`, body);
      else await api.post("/progress", body);
      onSaved(record ? "Record updated" : "Progress saved");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {error && <Alert>{error}</Alert>}
      <div className="max-w-xs">
        <TextField label="Date" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} required />
      </div>
      <ScorePicker label="Overall skin condition (required)" value={overall} onChange={setOverall} lowLabel="Very poor" highLabel="Very good" />
      {overall && <p className="-mt-3 text-sm text-sand-600">Overall: {SCORE_LABELS[overall]}</p>}
      <div className="grid gap-5 sm:grid-cols-2">
        <ScorePicker label="Acne" value={acne} onChange={setAcne} allowClear />
        <ScorePicker label="Dryness" value={dryness} onChange={setDryness} allowClear />
        <ScorePicker label="Oiliness" value={oiliness} onChange={setOiliness} allowClear />
        <ScorePicker label="Redness" value={redness} onChange={setRedness} allowClear />
      </div>
      <p className="text-sm text-sand-500">Tap a selected number again to clear an optional score.</p>
      <TextArea label="Notes" value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} placeholder="Anything that changed: new product, stress, weather…" />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" loading={busy}>Save</Button>
      </div>
    </form>
  );
}
