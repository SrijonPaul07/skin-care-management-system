"use client";

import { useState } from "react";
import { Badge, Button, Dialog, EmptyState, ErrorState, Loading, PageHeader, Pagination, Segmented, TextArea } from "@/components/ui";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatDateTime, levelLabel, MOOD_LABELS } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { JournalEntry, Paged } from "@/types";

type Filter = "FLAGGED" | "REVIEWED" | "";

export default function AdminJournalPage() {
  const { notify } = useToast();
  const [status, setStatus] = useState<Filter>("FLAGGED");
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState<JournalEntry | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useApi(
    () => api.get<Paged<JournalEntry>>("/admin/journal", { status, page, limit: 20 }),
    [status, page],
  );

  async function review() {
    if (!reviewing) return;
    setBusy(true);
    try {
      await api.patch(`/admin/journal/${reviewing.id}/review`, { note: note.trim() || null });
      notify("Marked as reviewed");
      setReviewing(null);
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
        title="Journal moderation"
        description="Entries are flagged when a user asks for a review, irritation is high, or acne is severe (a database trigger sets the flag)."
      />
      <Segmented<Filter>
        label="Show"
        value={status}
        onChange={(v) => {
          setStatus(v);
          setPage(1);
        }}
        className="mb-4"
        options={[
          { value: "FLAGGED", label: "Needs review" },
          { value: "REVIEWED", label: "Reviewed" },
          { value: "", label: "All" },
        ]}
      />

      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : data.items.length === 0 ? (
        <EmptyState title={status === "FLAGGED" ? "Nothing to review" : "No entries"} message="Flagged journal entries will appear here." />
      ) : (
        <>
          <ul className={`grid gap-4 lg:grid-cols-2 ${loading ? "opacity-60" : ""}`}>
            {data.items.map((e) => (
              <li key={e.id} className="flex flex-col overflow-hidden rounded-3xl bg-white/85 shadow-sm ring-1 ring-white">
                {e.has_photo && (
                  // eslint-disable-next-line @next/next/no-img-element -- private photo served by the API to admins for flagged entries
                  <img src={`/api/progress/${e.id}/photo`} alt={`Progress photo from ${e.user_name}`} className="aspect-[16/9] w-full object-cover" />
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-display text-xl">{e.user_name}</p>
                      <p className="text-sm text-cream-600">
                        {e.user_email} · entry of {formatDate(e.recorded_date)}
                      </p>
                    </div>
                    <Badge tone={e.flag_status === "FLAGGED" ? "amber" : "green"}>
                      {e.flag_status === "FLAGGED" ? "Needs review" : "Reviewed"}
                    </Badge>
                  </div>
                  {e.flag_reason && <p className="mt-2 text-sm font-semibold text-coral-700">Why: {e.flag_reason}</p>}
                  <p className="mt-2 text-sm text-cream-700">
                    {e.mood ? `Mood ${MOOD_LABELS[e.mood]} · ` : ""}Overall {e.overall_condition_score}/5 · Acne{" "}
                    {levelLabel(e.acne_severity)} · Irritation {levelLabel(e.irritation_level)} · Dryness{" "}
                    {levelLabel(e.dryness_level)}
                  </p>
                  {e.notes && <p className="mt-2 rounded-2xl bg-cream-50 p-3 text-sm text-cream-800">“{e.notes}”</p>}
                  {e.flag_status === "REVIEWED" ? (
                    <p className="mt-3 text-sm text-cream-600">
                      Reviewed by {e.reviewed_by_name ?? "an admin"} · {formatDateTime(e.reviewed_at)}
                      {e.review_note && <> · “{e.review_note}”</>}
                    </p>
                  ) : (
                    <Button
                      className="mt-4 self-start"
                      onClick={() => {
                        setNote("");
                        setReviewing(e);
                      }}
                    >
                      Review<span className="sr-only"> entry from {e.user_name}</span>
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onPage={setPage} noun="entries" />
        </>
      )}

      <Dialog open={!!reviewing} onClose={() => setReviewing(null)} title={`Review ${reviewing?.user_name ?? ""}'s entry`}>
        <div className="space-y-4">
          <p className="text-cream-700">The user will see your note on this journal entry.</p>
          <TextArea
            label="Note to the user (optional)"
            value={note}
            maxLength={1000}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Pause the retinol for a week and book a consultation if it doesn't settle."
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setReviewing(null)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={review} loading={busy}>
              Mark as reviewed
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
