"use client";

import Link from "next/link";
import { useState } from "react";
import { RoutineChecklist, routineProgress } from "@/components/RoutineChecklist";
import { Button, ButtonLink, EmptyState, ErrorState, Eyebrow, Loading, ProgressBar, Segmented } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { plural, todayISO } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { Cart, TrackerData } from "@/types";

type Tab = "MORNING" | "NIGHT";

const dayName = new Intl.DateTimeFormat("en-GB", { weekday: "short" });

/** The last 7 days as { iso, weekday, day } for the day strip. */
function lastWeek() {
  return Array.from({ length: 7 }, (_, i) => {
    const iso = todayISO(i - 6);
    const [y, m, d] = iso.split("-").map(Number);
    return { iso, weekday: dayName.format(new Date(y, m - 1, d)).toUpperCase(), day: d };
  });
}

export default function RoutineTrackerPage() {
  const { notify } = useToast();
  const { setCount } = useCart();
  const [tab, setTab] = useState<Tab>(() =>
    new URLSearchParams(window.location.search).get("tab") === "night" ? "NIGHT" : "MORNING",
  );
  const [date, setDate] = useState(todayISO());
  const { data, loading, error, reload, setData } = useApi(() => api.get<TrackerData>("/routines/tracker", { date }), [date]);
  const [busy, setBusy] = useState<"done" | "cart" | null>(null);

  const days = lastWeek();
  const routine = data?.routines.find((r) => r.routine_type === tab);
  const progress = routine ? routineProgress(routine) : null;
  const isToday = date === todayISO();

  async function markDone() {
    if (!routine) return;
    setBusy("done");
    try {
      const { data: next, message } = await api.postWithMessage<TrackerData>(`/routines/${routine.id}/complete`, { date });
      setData(next);
      notify(message);
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(null);
    }
  }

  async function addToCart() {
    if (!routine) return;
    setBusy("cart");
    try {
      const { data: cart, message } = await api.postWithMessage<Cart>(`/cart/routine/${routine.id}`);
      setCount(cart.count);
      notify(message);
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow>Routine tracker</Eyebrow>
          <h1 className="mt-1 font-display text-4xl tracking-tight sm:text-5xl">My routine</h1>
        </div>
        <Link href="/routines" className="text-sm font-semibold text-blush-800 underline underline-offset-2">
          Edit routines
        </Link>
      </div>

      {/* Day strip: today and the 6 days before (you can catch up on a missed tick). */}
      <div role="radiogroup" aria-label="Day" className="mb-4 grid grid-cols-7 gap-1.5">
        {days.map((d) => (
          <button
            key={d.iso}
            type="button"
            role="radio"
            aria-checked={date === d.iso}
            onClick={() => setDate(d.iso)}
            className="flex min-h-16 flex-col items-center justify-center rounded-2xl bg-white/70 text-cream-700 ring-1 ring-white hover:bg-white focus-visible:outline-2 focus-visible:outline-blush-600 aria-checked:bg-blush-500 aria-checked:text-white"
          >
            <span className="text-[0.65rem] font-bold tracking-wider">{d.weekday}</span>
            <span className="font-display text-xl">{d.day}</span>
          </button>
        ))}
      </div>

      <Segmented<Tab>
        label="Routine"
        value={tab}
        onChange={setTab}
        className="flex w-full"
        options={[
          { value: "MORNING", label: "☀ Morning" },
          { value: "NIGHT", label: "☾ Night" },
        ]}
      />

      <div className="mt-4 rounded-[2rem] bg-white/85 p-5 shadow-sm ring-1 ring-white backdrop-blur sm:p-7">
        {loading && !data ? (
          <Loading />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !routine || !progress ? (
          <EmptyState
            title={`No active ${tab === "MORNING" ? "morning" : "night"} routine`}
            message="Create one from your products, or retake the quiz to see what fits your skin."
            action={<ButtonLink href="/routines/new">Create a routine</ButtonLink>}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-display text-2xl">{routine.name}</p>
                <p className="text-sm text-cream-600">
                  {plural(progress.total, "step")}
                  {routine.streak > 0 && <> · 🔥 {plural(routine.streak, "day")} streak</>}
                </p>
              </div>
              <p className="font-display text-3xl tabular-nums text-blush-800">
                {progress.percent}% <span className="text-base text-cream-600">complete</span>
              </p>
            </div>
            <ProgressBar value={progress.percent} label={`${routine.name} progress`} className="my-5" />
            <div aria-busy={loading}>
              <RoutineChecklist routine={routine} date={data!.date} onChange={setData} />
            </div>
            {!isToday && <p className="mt-3 text-sm text-cream-600">You are updating a past day.</p>}

            <div className="mt-6 grid gap-2 sm:grid-cols-3">
              <Button onClick={markDone} loading={busy === "done"} disabled={progress.done === progress.total}>
                {progress.done === progress.total ? "All done ✓" : "Mark as Done"}
              </Button>
              <ButtonLink href="/quiz" variant="outline">
                Retake Quiz
              </ButtonLink>
              <Button variant="secondary" onClick={addToCart} loading={busy === "cart"}>
                Add to Cart
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
