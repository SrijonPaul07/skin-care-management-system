"use client";

import { useState } from "react";
import { CameraIcon } from "@/components/Icons";
import { ProgressChart } from "@/components/ProgressChart";
import {
  Alert,
  Badge,
  Button,
  Card,
  Chip,
  ConfirmDialog,
  Dialog,
  EmptyState,
  ErrorState,
  Eyebrow,
  Loading,
  ScorePicker,
  TextArea,
  TextField,
} from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatDate, LEVELS, levelLabel, MOOD_ICONS, MOOD_LABELS, SCORE_LABELS, todayISO } from "@/lib/format";
import { preparePhoto } from "@/lib/image";
import { useApi } from "@/lib/useApi";
import type { Mood, ProgressRecord, ProgressSummary, TrendPoint } from "@/types";

interface Loaded {
  records: ProgressRecord[];
  summary: ProgressSummary;
  trend: TrendPoint[];
}

const dayName = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const MOODS = Object.keys(MOOD_LABELS) as Mood[];

function lastWeek() {
  return Array.from({ length: 7 }, (_, i) => {
    const iso = todayISO(i - 6);
    const [y, m, d] = iso.split("-").map(Number);
    return { iso, weekday: dayName.format(new Date(y, m - 1, d)).toUpperCase(), day: d };
  });
}

/** Journal photos are served by the API (owner only); `v` busts the browser cache after a change. */
function photoUrl(id: number, v: number) {
  return `/api/progress/${id}/photo?v=${v}`;
}

export default function JournalPage() {
  const { notify } = useToast();
  const { data, loading, error, reload } = useApi<Loaded>(async () => {
    const [list, trend] = await Promise.all([
      api.get<{ records: ProgressRecord[]; summary: ProgressSummary }>("/progress"),
      api.get<TrendPoint[]>("/progress/trend"),
    ]);
    return { ...list, trend };
  });
  const [selected, setSelected] = useState(todayISO());
  const [editing, setEditing] = useState<ProgressRecord | null>(null); // older entries open in a dialog
  const [deleting, setDeleting] = useState<ProgressRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoVersion, setPhotoVersion] = useState(0);

  const days = lastWeek();
  const byDate = new Map(data?.records.map((r) => [r.recorded_date.slice(0, 10), r]) ?? []);
  const current = byDate.get(selected);
  const latest = data?.trend[data.trend.length - 1];

  function saved(message: string) {
    notify(message);
    setEditing(null);
    setPhotoVersion((v) => v + 1);
    reload();
  }

  function edit(r: ProgressRecord) {
    const iso = r.recorded_date.slice(0, 10);
    if (days.some((d) => d.iso === iso)) {
      setSelected(iso);
      document.getElementById("entry")?.scrollIntoView({ behavior: "smooth" });
    } else setEditing(r);
  }

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;

  return (
    <div className="space-y-6">
      <div>
        <Eyebrow>Skin journal</Eyebrow>
        <h1 className="mt-1 font-display text-4xl tracking-tight sm:text-5xl">How&apos;s your skin today?</h1>
        <p className="mt-2 max-w-2xl text-cream-600">
          A quick note each day shows what helps. These are your own observations, not a medical measurement.
        </p>
      </div>

      <div role="radiogroup" aria-label="Day" className="grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <button
            key={d.iso}
            type="button"
            role="radio"
            aria-checked={selected === d.iso}
            onClick={() => setSelected(d.iso)}
            className="relative flex min-h-16 flex-col items-center justify-center rounded-2xl bg-white/70 text-cream-700 ring-1 ring-white hover:bg-white focus-visible:outline-2 focus-visible:outline-blush-600 aria-checked:bg-blush-500 aria-checked:text-white"
          >
            <span className="text-[0.65rem] font-bold tracking-wider">{d.weekday}</span>
            <span className="font-display text-xl">{d.day}</span>
            {byDate.has(d.iso) && (
              <>
                <span aria-hidden="true" className="absolute bottom-1.5 h-1.5 w-1.5 rounded-full bg-coral-500" />
                <span className="sr-only">(has an entry)</span>
              </>
            )}
          </button>
        ))}
      </div>

      <section id="entry" aria-label={`Entry for ${formatDate(selected)}`} className="rounded-[2rem] bg-white/85 p-5 shadow-sm ring-1 ring-white backdrop-blur sm:p-7">
        <p className="eyebrow">{selected === todayISO() ? "Today" : formatDate(selected)}</p>
        <JournalForm
          key={`${selected}-${current?.id ?? "new"}`}
          date={selected}
          record={current}
          photoVersion={photoVersion}
          onSaved={saved}
        />
      </section>

      {data.records.length === 0 ? (
        <EmptyState title="No journal entries yet" message="Your first entry will appear here, with a chart once you have a few." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <Eyebrow>Latest overall</Eyebrow>
              <p className="mt-1 font-display text-4xl tabular-nums">
                {latest?.overall_score}
                <span className="text-lg text-cream-400">/5</span>
              </p>
              {latest?.change_from_previous != null && latest.change_from_previous !== 0 && (
                <p className={`text-sm font-semibold ${latest.change_from_previous > 0 ? "text-leaf-700" : "text-rose-700"}`}>
                  {latest.change_from_previous > 0 ? "▲" : "▼"} {Math.abs(latest.change_from_previous)} since last entry
                </p>
              )}
            </Card>
            <Card>
              <Eyebrow>Usual mood</Eyebrow>
              <p className="mt-1 font-display text-4xl">
                {data.summary.most_common_mood ? (
                  <>
                    <span aria-hidden="true">{MOOD_ICONS[data.summary.most_common_mood]} </span>
                    {MOOD_LABELS[data.summary.most_common_mood]}
                  </>
                ) : (
                  "—"
                )}
              </p>
            </Card>
            <Card>
              <Eyebrow>Average acne · irritation</Eyebrow>
              <p className="mt-1 font-display text-4xl tabular-nums">
                {data.summary.avg_acne ?? "—"} · {data.summary.avg_irritation ?? "—"}
              </p>
            </Card>
            <Card>
              <Eyebrow>Entries</Eyebrow>
              <p className="mt-1 font-display text-4xl tabular-nums">{data.summary.record_count}</p>
              <p className="text-sm text-cream-600">since {formatDate(data.summary.first_date)}</p>
            </Card>
          </div>

          <Card>
            <h2 className="mb-4 font-display text-2xl">Over time</h2>
            <ProgressChart points={data.trend} />
          </Card>

          <section aria-labelledby="recent">
            <h2 id="recent" className="mb-3 font-display text-2xl">
              Recent entries
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.records.slice(0, 6).map((r) => (
                <li key={r.id} className="flex flex-col overflow-hidden rounded-3xl bg-white/85 shadow-sm ring-1 ring-white">
                  {r.has_photo && (
                    // eslint-disable-next-line @next/next/no-img-element -- private photo served by the API
                    <img src={photoUrl(r.id, photoVersion)} alt={`Progress photo from ${formatDate(r.recorded_date)}`} className="aspect-[4/3] w-full object-cover" />
                  )}
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-xl">{formatDate(r.recorded_date)}</p>
                      {r.mood && (
                        <span className="rounded-full bg-blush-50 px-2.5 py-0.5 text-sm font-semibold text-blush-800">
                          <span aria-hidden="true">{MOOD_ICONS[r.mood]} </span>
                          {MOOD_LABELS[r.mood]}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-cream-700">
                      Overall {r.overall_condition_score}/5 · Acne {levelLabel(r.acne_severity)} · Irritation{" "}
                      {levelLabel(r.irritation_level)} · Dryness {levelLabel(r.dryness_level)}
                    </p>
                    {r.notes && <p className="mt-2 line-clamp-3 text-sm text-cream-600">{r.notes}</p>}
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {r.flag_status === "FLAGGED" && <Badge tone="amber">Waiting for clinic review</Badge>}
                      {r.flag_status === "REVIEWED" && <Badge tone="green">Reviewed by the clinic</Badge>}
                    </div>
                    <div className="mt-auto flex gap-1 pt-3">
                      <Button variant="ghost" className="px-3" onClick={() => edit(r)}>
                        Edit<span className="sr-only"> entry from {formatDate(r.recorded_date)}</span>
                      </Button>
                      <Button variant="ghost" className="px-3 text-rose-800" onClick={() => setDeleting(r)}>
                        Delete<span className="sr-only"> entry from {formatDate(r.recorded_date)}</span>
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <Card className="p-0">
            <h2 className="px-5 pt-5 font-display text-2xl">History</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-cream-200 text-cream-600">
                  <tr>
                    <th scope="col" className="px-5 py-2 font-semibold">Date</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Mood</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Overall</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Acne</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Irritation</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Dryness</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Oiliness</th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">Redness</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-100">
                  {data.records.map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap px-5 py-3 font-medium">{formatDate(r.recorded_date)}</td>
                      <td className="px-3 py-3">{r.mood ? MOOD_LABELS[r.mood] : "—"}</td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">{r.overall_condition_score}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.acne_severity ?? "—"}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.irritation_level ?? "—"}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.dryness_level ?? "—"}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.oiliness_level ?? "—"}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{r.redness_level ?? "—"}</td>
                      <td className="max-w-56 truncate px-3 py-3 text-cream-600" title={r.notes ?? ""}>
                        {r.notes ?? ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <Dialog open={!!editing} onClose={() => setEditing(null)} title="Edit journal entry" wide>
        {editing && (
          <JournalForm
            date={editing.recorded_date.slice(0, 10)}
            record={editing}
            photoVersion={photoVersion}
            allowDateChange
            onSaved={saved}
            onCancel={() => setEditing(null)}
          />
        )}
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        title="Delete this entry?"
        message={`The journal entry from ${formatDate(deleting?.recorded_date)} and its photo will be deleted.`}
        confirmLabel="Delete"
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          setBusy(true);
          try {
            await api.del(`/progress/${deleting!.id}`);
            notify("Entry deleted");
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

/** Low / Med / High buttons for one observation (stored as 1 / 3 / 5). Tap again to clear. */
function LevelPicker({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  const current = value === null ? null : levelLabel(value);
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-cream-800">{label}</legend>
      <div role="radiogroup" aria-label={label} className="mt-2 grid grid-cols-3 gap-1.5">
        {LEVELS.map((l) => (
          <Chip
            key={l.label}
            size="sm"
            role="radio"
            selected={current === l.label}
            onClick={() => onChange(current === l.label ? null : l.value)}
          >
            {l.label}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

function JournalForm({
  date: initialDate,
  record,
  photoVersion,
  allowDateChange = false,
  onSaved,
  onCancel,
}: {
  date: string;
  record?: ProgressRecord;
  photoVersion: number;
  allowDateChange?: boolean;
  onSaved: (message: string) => void;
  onCancel?: () => void;
}) {
  const [date, setDate] = useState(initialDate);
  const [mood, setMood] = useState<Mood | null>(record?.mood ?? null);
  const [overall, setOverall] = useState<number | null>(record?.overall_condition_score ?? null);
  const [acne, setAcne] = useState<number | null>(record?.acne_severity ?? null);
  const [irritation, setIrritation] = useState<number | null>(record?.irritation_level ?? null);
  const [dryness, setDryness] = useState<number | null>(record?.dryness_level ?? null);
  const [oiliness, setOiliness] = useState<number | null>(record?.oiliness_level ?? null);
  const [redness, setRedness] = useState<number | null>(record?.redness_level ?? null);
  const [notes, setNotes] = useState(record?.notes ?? "");
  const [review, setReview] = useState(record?.review_requested ?? false);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function choosePhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const blob = await preparePhoto(file);
      if (photo) URL.revokeObjectURL(photo.url);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
      setRemovePhoto(false);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!overall) return setError("Choose an overall score from 1 to 5.");
    if (!date || date > todayISO()) return setError("The date cannot be in the future.");
    setBusy(true);
    setError(null);
    const body = {
      recorded_date: date,
      overall_condition_score: overall,
      mood,
      acne_severity: acne,
      irritation_level: irritation,
      dryness_level: dryness,
      oiliness_level: oiliness,
      redness_level: redness,
      review_requested: review,
      notes: notes.trim() || null,
    };
    try {
      const saved = record ? await api.put<ProgressRecord>(`/progress/${record.id}`, body) : await api.post<ProgressRecord>("/progress", body);
      const id = record?.id ?? saved.id;
      if (photo) await api.putBlob(`/progress/${id}/photo`, photo.blob);
      else if (removePhoto && record?.has_photo) await api.del(`/progress/${id}/photo`);
      onSaved(record ? "Entry updated" : "Entry saved");
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const showExisting = record?.has_photo && !removePhoto && !photo;

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-6" noValidate>
      {error && <Alert>{error}</Alert>}
      {record?.flag_status === "FLAGGED" && (
        <Alert tone="warning">
          The clinic will look at this entry{record.flag_reason ? ` (${record.flag_reason})` : ""}. If your skin is
          getting worse quickly, contact a dermatologist directly.
        </Alert>
      )}
      {record?.flag_status === "REVIEWED" && (
        <Alert tone="info">
          <strong>Reviewed by the clinic.</strong> {record.review_note ?? ""}
        </Alert>
      )}

      {allowDateChange && (
        <div className="max-w-xs">
          <TextField label="Date" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} required />
        </div>
      )}

      <fieldset>
        <legend className="font-display text-2xl">How does your skin feel?</legend>
        <div role="radiogroup" aria-label="Mood" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MOODS.map((m) => (
            <Chip key={m} role="radio" selected={mood === m} onClick={() => setMood(mood === m ? null : m)}>
              <span aria-hidden="true">{MOOD_ICONS[m]}</span> {MOOD_LABELS[m]}
            </Chip>
          ))}
        </div>
      </fieldset>

      <ScorePicker label="Overall, how does your skin look? (required)" value={overall} onChange={setOverall} lowLabel="Very poor" highLabel="Very good" />
      {overall && <p className="-mt-4 text-sm text-cream-600">Overall: {SCORE_LABELS[overall]}</p>}

      <div>
        <p className="eyebrow">Observations</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-3">
          <LevelPicker label="Acne" value={acne} onChange={setAcne} />
          <LevelPicker label="Irritation" value={irritation} onChange={setIrritation} />
          <LevelPicker label="Dryness" value={dryness} onChange={setDryness} />
        </div>
      </div>

      <details className="rounded-2xl bg-cream-50 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-cream-800">More detail (oiliness, redness on a 1–5 scale)</summary>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <ScorePicker label="Oiliness" value={oiliness} onChange={setOiliness} allowClear />
          <ScorePicker label="Redness" value={redness} onChange={setRedness} allowClear />
        </div>
      </details>

      <TextArea
        label="Notes"
        value={notes}
        maxLength={2000}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="New product, stress, sleep, weather…"
      />

      <div>
        <p className="eyebrow">Progress photo</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {photo && (
            // eslint-disable-next-line @next/next/no-img-element -- local preview of the chosen photo
            <img src={photo.url} alt="Chosen progress photo" className="h-24 w-24 rounded-2xl object-cover ring-2 ring-white" />
          )}
          {showExisting && (
            // eslint-disable-next-line @next/next/no-img-element -- private photo served by the API
            <img src={photoUrl(record!.id, photoVersion)} alt="Saved progress photo" className="h-24 w-24 rounded-2xl object-cover ring-2 ring-white" />
          )}
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-dashed border-coral-300 bg-white px-4 text-sm font-semibold text-coral-700 hover:bg-coral-50 focus-within:outline-2 focus-within:outline-coral-600">
            <CameraIcon />
            {photo || showExisting ? "Change photo" : "+ Add progress photo"}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={choosePhoto} />
          </label>
          {(photo || showExisting) && (
            <Button
              variant="ghost"
              onClick={() => {
                if (photo) {
                  URL.revokeObjectURL(photo.url);
                  setPhoto(null);
                } else setRemovePhoto(true);
              }}
            >
              Remove photo
            </Button>
          )}
        </div>
        <p className="mt-1 text-sm text-cream-500">Only you can see it, and the clinic if it reviews this entry.</p>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-blush-50 p-4">
        <input type="checkbox" checked={review} onChange={(e) => setReview(e.target.checked)} className="mt-1 h-4 w-4 accent-blush-700" />
        <span>
          <span className="block font-semibold">Ask the clinic to review this entry</span>
          <span className="block text-sm text-cream-600">
            Entries with high irritation or severe acne are sent for review automatically.
          </span>
        </span>
      </label>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={busy} className="sm:min-w-40">
          {record ? "Update entry" : "Save entry"}
        </Button>
      </div>
    </form>
  );
}
