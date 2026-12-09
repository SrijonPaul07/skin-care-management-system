"use client";

import Link from "next/link";
import { GlowwyMark } from "@/components/Brand";
import { ButtonLink, EmptyState, ErrorState, Eyebrow, Loading } from "@/components/ui";
import { api } from "@/lib/api";
import { formatBudget, formatDate, GOAL_LABELS, SENSITIVITY_LABELS } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import type { ProfileData } from "@/types";

export default function QuizResultsPage() {
  const { data, loading, error, reload } = useApi(() => api.get<ProfileData>("/profile"));
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;

  const p = data.profile;
  if (!p?.quiz_completed_at) {
    return (
      <EmptyState
        title="You haven't taken the skin quiz yet"
        message="Five quick questions about your skin, goal and budget."
        action={<ButtonLink href="/quiz">Take the quiz</ButtonLink>}
      />
    );
  }

  const cards: { label: string; value: React.ReactNode; step: number }[] = [
    { label: "Skin type", value: p.skin_type ?? "Not set", step: 1 },
    {
      label: "Concerns",
      value: data.concerns.length ? (
        <span className="flex flex-wrap gap-1.5">
          {data.concerns.map((c) => (
            <span key={c.concern_id} className="rounded-full bg-coral-50 px-3 py-1 text-sm font-semibold text-coral-700">
              {c.name}
            </span>
          ))}
        </span>
      ) : (
        "None"
      ),
      step: 2,
    },
    { label: "Sensitivity", value: p.sensitivity ? SENSITIVITY_LABELS[p.sensitivity] : "Not set", step: 3 },
    { label: "Primary goal", value: p.primary_goal ? GOAL_LABELS[p.primary_goal] : "Not set", step: 3 },
    { label: "Monthly budget", value: formatBudget(p.budget_min, p.budget_max), step: 3 },
    {
      label: "Allergies",
      value: data.allergies.length ? data.allergies.map((a) => a.name).join(", ") : "None listed",
      step: 4,
    },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <div className="text-center">
        <GlowwyMark size={56} className="mx-auto" />
        <Eyebrow className="mt-3">Quiz complete · {formatDate(p.quiz_completed_at)}</Eyebrow>
        <h1 className="mt-2 font-display text-4xl tracking-tight sm:text-5xl">Your skin profile</h1>
        <p className="mx-auto mt-2 max-w-md text-cream-600">
          We use this to sort products, keep within your budget and personalise the Glowwy Assistant.
        </p>
      </div>

      <ul className="mt-8 grid gap-3 sm:grid-cols-2">
        {cards.map((c) => (
          <li key={c.label} className="rounded-3xl bg-white/85 p-5 shadow-sm ring-1 ring-white backdrop-blur">
            <div className="flex items-start justify-between gap-3">
              <p className="eyebrow">{c.label}</p>
              <Link
                href={`/quiz?step=${c.step}`}
                className="-m-2 rounded-full p-2 text-sm font-semibold text-blush-800 underline underline-offset-2"
              >
                Edit<span className="sr-only"> {c.label.toLowerCase()}</span>
              </Link>
            </div>
            <div className="mt-2 font-display text-2xl">{c.value}</div>
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <ButtonLink href="/routine" className="min-h-12 px-8">
          View My Routine
        </ButtonLink>
        <ButtonLink href="/products" variant="outline" className="min-h-12 px-8">
          See my product matches
        </ButtonLink>
      </div>
      <p className="mt-4 text-center text-sm text-cream-600">
        Want to fine-tune concern severity or notes?{" "}
        <Link href="/profile" className="font-semibold text-blush-800 underline underline-offset-2">
          Open the full skin profile
        </Link>
      </p>
    </div>
  );
}
