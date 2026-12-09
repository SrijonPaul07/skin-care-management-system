"use client";

import Link from "next/link";
import { useState } from "react";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import type { TrackerData, TrackerRoutine } from "@/types";
import { CheckIcon } from "./Icons";

/** Done / total and percent for one routine. */
export function routineProgress(r: TrackerRoutine) {
  const done = r.steps.filter((s) => s.done).length;
  const total = r.steps.length;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}

/**
 * Numbered steps with tick boxes. Ticking saves straight away
 * (POST /routines/steps/:id/check) and hands the new tracker data back.
 */
export function RoutineChecklist({
  routine,
  date,
  onChange,
  compact = false,
}: {
  routine: TrackerRoutine;
  date: string;
  onChange: (data: TrackerData) => void;
  compact?: boolean;
}) {
  const { notify } = useToast();
  const [busyStep, setBusyStep] = useState<number | null>(null);

  async function toggle(stepId: number, done: boolean) {
    setBusyStep(stepId);
    try {
      onChange(await api.post<TrackerData>(`/routines/steps/${stepId}/check`, { date, done }));
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusyStep(null);
    }
  }

  if (routine.steps.length === 0) {
    return (
      <p className="text-sm text-cream-600">
        This routine has no steps yet.{" "}
        <Link href={`/routines/${routine.id}`} className="font-semibold text-blush-800 underline underline-offset-2">
          Add products
        </Link>
      </p>
    );
  }

  return (
    <ol className="space-y-2">
      {routine.steps.map((s) => (
        <li key={s.id}>
          <label
            className={`flex cursor-pointer items-center gap-3 rounded-2xl px-3 ring-1 transition-colors ${compact ? "py-2" : "py-3"} ${
              s.done ? "bg-blush-50 ring-blush-100" : "bg-white ring-cream-200 hover:ring-blush-300"
            }`}
          >
            <input
              type="checkbox"
              className="peer sr-only"
              checked={s.done}
              disabled={busyStep === s.id}
              onChange={(e) => toggle(s.id, e.target.checked)}
            />
            <span
              aria-hidden="true"
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-blush-600 ${
                s.done ? "bg-coral-500 text-white" : "border-2 border-blush-300 text-blush-700"
              }`}
            >
              {s.done ? <CheckIcon className="h-4 w-4" /> : s.step_order}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate font-semibold ${s.done ? "text-cream-500 line-through" : "text-cream-900"}`}>
                {s.product_name}
              </span>
              {!compact && <span className="block text-sm text-cream-600">{s.category_name}</span>}
            </span>
            {compact && <span className="hidden text-xs text-cream-500 sm:inline">{s.category_name}</span>}
          </label>
        </li>
      ))}
    </ol>
  );
}
