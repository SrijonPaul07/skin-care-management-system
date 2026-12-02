"use client";

import Link from "next/link";
import { SceneShade, SkyScene } from "@/components/Scene";
import { ButtonLink, Card, ErrorState, Loading } from "@/components/ui";
import { api } from "@/lib/api";
import {
  APPOINTMENT_STATUS_LABELS,
  formatDate,
  formatPrice,
  formatTime,
  plural,
  ROUTINE_TYPE_LABELS,
  SCORE_LABELS,
} from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { DashboardData, Recommended } from "@/types";

export default function DashboardPage() {
  const { data, loading, error, reload } = useApi(() =>
    Promise.all([api.get<DashboardData>("/dashboard"), api.get<Recommended[]>("/products/recommended")]),
  );

  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;

  const [{ summary: s, routines }, recommended] = data;

  // Profile completeness: 5 simple checks.
  const checks = [
    { done: !!s.skin_type, label: "Choose your skin type", href: "/profile" },
    { done: s.concern_count > 0, label: "Add your skin concerns", href: "/profile" },
    { done: s.active_product_count > 0, label: "Add a product you use", href: "/products" },
    { done: s.active_routine_count > 0, label: "Create a routine", href: "/routines/new" },
    { done: !!s.last_progress_date, label: "Record your skin today", href: "/progress" },
  ];
  const done = checks.filter((c) => c.done).length;
  const percent = Math.round((done / checks.length) * 100);

  return (
    <div className="space-y-6">
      <section aria-labelledby="hello" className="relative isolate overflow-hidden rounded-3xl">
        <SkyScene />
        <SceneShade />
        <div className="relative grid min-h-72 gap-6 p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_16rem] md:items-end">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-white/85 uppercase">Track · Care · Improve · Glow</p>
            <h1 id="hello" className="mt-3 font-display text-4xl font-medium tracking-tight text-white sm:text-5xl">
              Hello, {s.full_name.split(" ")[0]}
            </h1>
            <p className="mt-2 text-white/90">
              {s.skin_type ? `${s.skin_type} skin` : "Skin type not set"} · {plural(s.concern_count, "concern")} ·{" "}
              {plural(s.allergy_count, "allergy", "allergies")} listed
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                href="/progress"
                className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-sage-900 shadow-sm hover:bg-sand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Record today
              </Link>
              <Link
                href="/appointments"
                className="inline-flex min-h-11 items-center rounded-full bg-white/15 px-5 text-sm font-semibold text-white ring-1 ring-white/50 backdrop-blur-md hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Book a consultation
              </Link>
            </div>
          </div>
          <div className="rounded-3xl bg-sage-950/25 p-5 text-white ring-1 ring-white/40 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">Latest skin score</p>
              <Link href="/progress" className="text-xs font-semibold text-white/90 underline underline-offset-2">
                See progress
              </Link>
            </div>
            {s.last_overall_score ? (
              <>
                <p className="mt-2 font-display text-5xl font-medium tabular-nums">
                  {s.last_overall_score}
                  <span className="text-xl text-white/75">/5</span>
                </p>
                <p className="mt-2 inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-sage-900">
                  {SCORE_LABELS[s.last_overall_score]}
                </p>
                <p className="mt-2 text-xs text-white/85">Recorded {formatDate(s.last_progress_date)}</p>
              </>
            ) : (
              <p className="mt-2 text-white/90">No records yet.</p>
            )}
          </div>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-1">
          <h2 className="font-bold">Profile setup</h2>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-4xl font-display font-semibold tabular-nums">{percent}%</span>
            <span className="text-sm text-sand-600">
              {done} of {checks.length} done
            </span>
          </div>
          <div
            className="mt-3 h-2.5 overflow-hidden rounded-full bg-sand-100"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Profile setup"
          >
            <div className="h-full rounded-full bg-sage-600" style={{ width: `${percent}%` }} />
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs ${
                    c.done ? "bg-sage-600 text-white" : "border border-sand-300"
                  }`}
                >
                  {c.done ? "✓" : ""}
                </span>
                {c.done ? (
                  <span className="text-sand-500 line-through">{c.label}</span>
                ) : (
                  <Link href={c.href} className="font-medium text-sage-800 underline underline-offset-2">
                    {c.label}
                  </Link>
                )}
                <span className="sr-only">{c.done ? "(done)" : "(to do)"}</span>
              </li>
            ))}
          </ul>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 md:col-span-2">
          <Card>
            <p className="text-sm text-sand-600">Products in use</p>
            <p className="mt-1 text-4xl font-display font-semibold tabular-nums">{s.active_product_count}</p>
            <Link href="/my-products" className="mt-3 inline-block text-sm font-semibold text-sage-800 underline underline-offset-2">
              Open my cabinet
            </Link>
          </Card>
          <Card>
            <p className="text-sm text-sand-600">Active routines</p>
            <p className="mt-1 text-4xl font-display font-semibold tabular-nums">{s.active_routine_count}</p>
            <Link href="/routines" className="mt-3 inline-block text-sm font-semibold text-sage-800 underline underline-offset-2">
              Open routines
            </Link>
          </Card>
          <Card className="sm:col-span-2">
            <p className="text-sm text-sand-600">Next appointment</p>
            {s.next_appointment_date ? (
              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-2xl font-display font-semibold">
                  {formatDate(s.next_appointment_date)}
                  <span className="whitespace-nowrap"> at {formatTime(s.next_appointment_time)}</span>
                </p>
                <span className="text-sm font-semibold text-sand-700">
                  {APPOINTMENT_STATUS_LABELS[s.next_appointment_status ?? "REQUESTED"]}
                </span>
              </div>
            ) : (
              <p className="mt-1 text-sand-600">Nothing booked.</p>
            )}
            <Link href="/appointments" className="mt-3 inline-block text-sm font-semibold text-sage-800 underline underline-offset-2">
              Manage appointments
            </Link>
          </Card>
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold">Active routines</h2>
          <Link href="/routines" className="text-sm font-semibold text-sage-800 underline underline-offset-2">
            All routines
          </Link>
        </div>
        {routines.length === 0 ? (
          <Card>
            <p className="text-sand-600">You haven&apos;t created a routine yet.</p>
            <ButtonLink href="/routines/new" className="mt-3">
              Create a routine
            </ButtonLink>
          </Card>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {routines.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/routines/${r.id}`}
                  className="block h-full rounded-2xl border border-sand-200 bg-white p-5 hover:border-sage-600 focus-visible:outline-2 focus-visible:outline-sage-600"
                >
                  <p className="text-sm text-sand-600">
                    {ROUTINE_TYPE_LABELS[r.routine_type]} · {plural(r.step_count, "step")}
                  </p>
                  <p className="font-display text-lg font-semibold">{r.name}</p>
                  {r.product_names.length > 0 && (
                    <ol className="mt-3 space-y-1 text-sm text-sand-700">
                      {r.product_names.map((p, i) => (
                        <li key={i} className="flex gap-2">
                          <span className="w-5 shrink-0 text-right font-semibold text-sage-700">{i + 1}.</span>
                          <span className="truncate">{p}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-display text-xl font-semibold">Suggested for your skin</h2>
        <p className="mb-3 mt-1 text-sm text-sand-600">
          Active products for your skin type that contain none of your listed allergens. General information, not
          medical advice.
        </p>
        {!s.skin_type ? (
          <Card>
            <p className="text-sand-600">Set your skin type to see suggestions.</p>
            <ButtonLink href="/profile" variant="secondary" className="mt-3">
              Set skin type
            </ButtonLink>
          </Card>
        ) : recommended.length === 0 ? (
          <Card>
            <p className="text-sand-600">No new suggestions right now.</p>
          </Card>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.slice(0, 6).map((p) => (
              <li key={p.id}>
                <Link
                  href={`/products/${p.id}`}
                  className="flex h-full items-center justify-between gap-3 rounded-2xl border border-sand-200 bg-white px-4 py-3 hover:border-sage-600"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="block text-sm text-sand-600">
                      {p.category_name} · {p.brand}
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-sm font-semibold tabular-nums">{formatPrice(p.price)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
