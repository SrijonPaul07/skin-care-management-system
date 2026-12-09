"use client";

import Link from "next/link";
import { useState } from "react";
import { BottleIcon, ChatIcon, JournalIcon, QuizIcon, SunMoonIcon } from "@/components/Icons";
import { ProductCard } from "@/components/ProductCard";
import { RoutineChecklist, routineProgress } from "@/components/RoutineChecklist";
import { ButtonLink, Card, ErrorState, Eyebrow, Loading, ProgressBar } from "@/components/ui";
import { api } from "@/lib/api";
import {
  APPOINTMENT_STATUS_LABELS,
  formatBudget,
  formatDate,
  formatTime,
  GOAL_FOCUS,
  greeting,
  MOOD_LABELS,
  plural,
  ROUTINE_TYPE_LABELS,
  SCORE_LABELS,
  SENSITIVITY_LABELS,
  todayISO,
} from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { DashboardData, Recommended, TrackerData } from "@/types";

const quick = [
  { href: "/quiz", label: "Quiz", Icon: QuizIcon },
  { href: "/products", label: "Products", Icon: BottleIcon },
  { href: "/routine", label: "Routine", Icon: SunMoonIcon },
  { href: "/progress", label: "Journal", Icon: JournalIcon },
  { href: "/assistant", label: "Assistant", Icon: ChatIcon },
];

export default function DashboardPage() {
  const today = todayISO();
  const { data, loading, error, reload } = useApi(
    () =>
      Promise.all([
        api.get<DashboardData>("/dashboard"),
        api.get<Recommended[]>("/products/recommended"),
        api.get<TrackerData>("/routines/tracker", { date: today }),
      ]),
    [today],
  );
  // Ticking a step returns fresh tracker data; it replaces the first load.
  const [tracker, setTracker] = useState<TrackerData | null>(null);

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;

  const [{ summary: s, routines }, recommended, firstTracker] = data;
  const day = tracker ?? firstTracker;
  const morning = day.routines.find((r) => r.routine_type === "MORNING");
  const night = day.routines.find((r) => r.routine_type === "NIGHT");
  const mp = morning ? routineProgress(morning) : null;
  const np = night ? routineProgress(night) : null;

  // Profile completeness: simple checks.
  const checks = [
    { done: !!s.quiz_completed_at, label: "Take the skin quiz", href: "/quiz" },
    { done: s.allergy_count > 0, label: "List any allergies", href: "/profile" },
    { done: s.active_product_count > 0, label: "Add a product you use", href: "/products" },
    { done: s.active_routine_count > 0, label: "Create a routine", href: "/routines/new" },
    { done: !!s.last_progress_date, label: "Write a journal entry", href: "/progress" },
  ];
  const doneCount = checks.filter((c) => c.done).length;
  const percent = Math.round((doneCount / checks.length) * 100);

  return (
    <div className="space-y-6">
      {/* Greeting + skin card */}
      <section aria-labelledby="hello" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="rounded-[2rem] bg-linear-to-br from-blush-100 via-white/80 to-coral-50 p-6 ring-1 ring-white sm:p-8">
          <Eyebrow>Your skin today</Eyebrow>
          <h1 id="hello" className="mt-2 font-display text-4xl tracking-tight sm:text-5xl">
            {greeting()}, {s.full_name.split(" ")[0]}
          </h1>
          {s.skin_type ? (
            <div className="mt-5 inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-white/90 px-4 py-3 shadow-sm">
              <span className="eyebrow">{s.skin_type} skin</span>
              {s.primary_goal && <span className="text-sm text-cream-700">· {GOAL_FOCUS[s.primary_goal]}</span>}
              {s.sensitivity && (
                <span className="text-sm text-cream-700">· {SENSITIVITY_LABELS[s.sensitivity]} sensitivity</span>
              )}
              <Link href="/quiz/results" className="ml-1 text-sm font-semibold text-blush-800 underline underline-offset-2">
                View profile
              </Link>
            </div>
          ) : (
            <div className="mt-5 rounded-2xl bg-white/90 p-4 shadow-sm">
              <p className="font-semibold">Let&apos;s get to know your skin.</p>
              <p className="text-sm text-cream-600">Take the 1-minute quiz to get your skin profile and matches.</p>
              <ButtonLink href="/quiz" className="mt-3">
                Take the skin quiz
              </ButtonLink>
            </div>
          )}

          <nav aria-label="Quick links" className="mt-6">
            <ul className="flex flex-wrap gap-4 sm:gap-6">
              {quick.map(({ href, label, Icon }) => (
                <li key={href}>
                  <Link href={href} className="group flex flex-col items-center gap-1.5 text-sm font-semibold text-cream-800">
                    <span className="grid h-16 w-16 place-items-center rounded-full bg-white text-blush-700 shadow-sm ring-1 ring-blush-100 transition group-hover:bg-blush-500 group-hover:text-white group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-blush-600">
                      <Icon className="h-7 w-7" />
                    </span>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <Card className="flex flex-col">
          <Eyebrow>Latest skin score</Eyebrow>
          {s.last_overall_score ? (
            <>
              <p className="mt-2 font-display text-6xl tabular-nums">
                {s.last_overall_score}
                <span className="text-2xl text-cream-500">/5</span>
              </p>
              <p className="mt-1 text-sm text-cream-700">
                {SCORE_LABELS[s.last_overall_score]}
                {s.last_mood && <> · felt {MOOD_LABELS[s.last_mood].toLowerCase()}</>}
              </p>
              <p className="text-sm text-cream-500">Recorded {formatDate(s.last_progress_date)}</p>
            </>
          ) : (
            <p className="mt-2 text-cream-600">No journal entries yet.</p>
          )}
          <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-cream-100 pt-4 text-center">
            <div>
              <dt className="text-xs text-cream-600">Wishlist</dt>
              <dd className="font-display text-2xl">
                <Link href="/wishlist">{s.wishlist_count}</Link>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-cream-600">In cart</dt>
              <dd className="font-display text-2xl">
                <Link href="/cart">{s.cart_count}</Link>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-cream-600">Open orders</dt>
              <dd className="font-display text-2xl">
                <Link href="/orders">{s.open_orders}</Link>
              </dd>
            </div>
          </dl>
        </Card>
      </section>

      {/* Today's routine */}
      <section aria-labelledby="today" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <Eyebrow>Today</Eyebrow>
              <h2 id="today" className="font-display text-2xl">
                Morning routine
              </h2>
            </div>
            {mp && (
              <p className="text-sm font-semibold text-cream-700">
                {mp.done} of {mp.total} complete
              </p>
            )}
          </div>
          {morning && mp ? (
            <>
              <ProgressBar value={mp.percent} label="Morning routine progress" className="my-4" />
              <RoutineChecklist routine={morning} date={day.date} onChange={setTracker} compact />
              <Link href="/routine" className="mt-4 inline-block text-sm font-semibold text-blush-800 underline underline-offset-2">
                Open routine tracker
              </Link>
            </>
          ) : (
            <div className="mt-3">
              <p className="text-cream-600">You don&apos;t have an active morning routine yet.</p>
              <ButtonLink href="/routines/new" className="mt-3">
                Create a routine
              </ButtonLink>
            </div>
          )}
        </Card>

        <div className="grid gap-4">
          <Link
            href="/routine?tab=night"
            className="block rounded-3xl bg-linear-to-br from-blush-700 to-blush-900 p-6 text-white shadow-lg shadow-blush-900/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-700"
          >
            <p className="text-xs font-bold tracking-[0.16em] text-blush-100 uppercase">Tonight</p>
            <p className="mt-1 font-display text-2xl">Evening routine</p>
            {night && np ? (
              <>
                <p className="mt-1 text-blush-100">
                  {plural(np.total, "step")} · {np.done} done
                </p>
                <ProgressBar value={np.percent} label="Evening routine progress" className="mt-4 bg-white/25" />
              </>
            ) : (
              <p className="mt-1 text-blush-100">No night routine yet. Tap to set one up.</p>
            )}
          </Link>

          <Card>
            <Eyebrow>Profile setup</Eyebrow>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-4xl tabular-nums">{percent}%</span>
              <span className="text-sm text-cream-600">
                {doneCount} of {checks.length} done
              </span>
            </div>
            <ProgressBar value={percent} label="Profile setup" className="mt-3" />
            <ul className="mt-4 space-y-2 text-sm">
              {checks.map((c) => (
                <li key={c.label} className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs ${
                      c.done ? "bg-coral-500 text-white" : "border border-cream-300"
                    }`}
                  >
                    {c.done ? "✓" : ""}
                  </span>
                  {c.done ? (
                    <span className="text-cream-500 line-through">{c.label}</span>
                  ) : (
                    <Link href={c.href} className="font-medium text-blush-800 underline underline-offset-2">
                      {c.label}
                    </Link>
                  )}
                  <span className="sr-only">{c.done ? "(done)" : "(to do)"}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      {/* Recommended */}
      <section aria-labelledby="recommended">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <Eyebrow>Picked for your skin</Eyebrow>
            <h2 id="recommended" className="font-display text-2xl">
              Recommended for you
            </h2>
            {s.budget_max != null && (
              <p className="text-sm text-cream-600">Budget {formatBudget(s.budget_min, s.budget_max)} · none of your allergens</p>
            )}
          </div>
          <Link href="/products" className="text-sm font-semibold text-blush-800 underline underline-offset-2">
            Find your match
          </Link>
        </div>
        {!s.skin_type ? (
          <Card>
            <p className="text-cream-600">Take the skin quiz to see products picked for you.</p>
            <ButtonLink href="/quiz" variant="secondary" className="mt-3">
              Take the quiz
            </ButtonLink>
          </Card>
        ) : recommended.length === 0 ? (
          <Card>
            <p className="text-cream-600">No new suggestions right now.</p>
          </Card>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {recommended.slice(0, 4).map((p) => (
              <li key={p.id}>
                <ProductCard product={{ ...p, badge: p.within_budget ? "Gentle pick" : null }} showHeart={false} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Existing overview cards */}
      <section aria-label="Overview" className="grid gap-4 sm:grid-cols-3">
        <Card>
          <Eyebrow>Products in use</Eyebrow>
          <p className="mt-1 font-display text-4xl tabular-nums">{s.active_product_count}</p>
          <Link href="/my-products" className="mt-2 inline-block text-sm font-semibold text-blush-800 underline underline-offset-2">
            Open my cabinet
          </Link>
        </Card>
        <Card>
          <Eyebrow>Active routines</Eyebrow>
          <p className="mt-1 font-display text-4xl tabular-nums">{s.active_routine_count}</p>
          <Link href="/routines" className="mt-2 inline-block text-sm font-semibold text-blush-800 underline underline-offset-2">
            Manage routines
          </Link>
        </Card>
        <Card>
          <Eyebrow>Next appointment</Eyebrow>
          {s.next_appointment_date ? (
            <>
              <p className="mt-1 font-display text-2xl">
                {formatDate(s.next_appointment_date)}
                <span className="whitespace-nowrap"> at {formatTime(s.next_appointment_time)}</span>
              </p>
              <p className="text-sm font-semibold text-cream-700">
                {APPOINTMENT_STATUS_LABELS[s.next_appointment_status ?? "REQUESTED"]}
              </p>
            </>
          ) : (
            <p className="mt-1 text-cream-600">Nothing booked.</p>
          )}
          <Link href="/appointments" className="mt-2 inline-block text-sm font-semibold text-blush-800 underline underline-offset-2">
            Manage appointments
          </Link>
        </Card>
      </section>

      {routines.length > 0 && (
        <section aria-labelledby="all-routines">
          <h2 id="all-routines" className="mb-3 font-display text-2xl">
            Your routines
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {routines.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/routines/${r.id}`}
                  className="block h-full rounded-3xl bg-white/85 p-5 ring-1 ring-white hover:ring-blush-300 focus-visible:outline-2 focus-visible:outline-blush-600"
                >
                  <p className="eyebrow">
                    {ROUTINE_TYPE_LABELS[r.routine_type]} · {plural(r.step_count, "step")}
                  </p>
                  <p className="mt-1 font-display text-xl">{r.name}</p>
                  {r.product_names.length > 0 && (
                    <ol className="mt-3 space-y-1 text-sm text-cream-700">
                      {r.product_names.map((p, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="w-5 shrink-0 text-right font-semibold text-blush-700">{i + 1}.</span>
                          <span className="truncate">{p}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
