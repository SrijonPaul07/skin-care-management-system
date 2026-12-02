"use client";

import { useEffect, useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import type { TrendPoint } from "@/types";

/**
 * Line chart of self-reported scores over time, drawn as SVG at the
 * container's real width. Overall score (higher = better) in green,
 * acne severity (higher = worse) in pink.
 */
export function ProgressChart({ points }: { points: TrendPoint[] }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const height = 260;
  const m = { top: 16, right: 16, bottom: 36, left: 36 };
  const w = Math.max(0, width - m.left - m.right);
  const h = height - m.top - m.bottom;
  const n = points.length;

  const x = (i: number) => m.left + (n === 1 ? w / 2 : (i / (n - 1)) * w);
  const y = (v: number) => m.top + h - ((v - 1) / 4) * h;

  const line = (get: (p: TrendPoint) => number | null) =>
    points
      .map((p, i) => ({ v: get(p), i }))
      .filter((d) => d.v !== null)
      .map((d, k) => `${k === 0 ? "M" : "L"}${x(d.i).toFixed(1)},${y(d.v as number).toFixed(1)}`)
      .join(" ");

  // Show at most ~6 date labels so they never overlap.
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 90))));

  return (
    <figure>
      <div ref={boxRef} className="w-full" style={{ height }}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-labelledby="progress-chart-desc">
            <desc id="progress-chart-desc">
              Overall skin score and acne severity over {n} records, from {formatDate(points[0]?.recorded_date)} to{" "}
              {formatDate(points[n - 1]?.recorded_date)}.
            </desc>
            {[1, 2, 3, 4, 5].map((v) => (
              <g key={v}>
                <line x1={m.left} x2={m.left + w} y1={y(v)} y2={y(v)} stroke="#e7e5e4" />
                <text x={m.left - 10} y={y(v)} dy="0.32em" textAnchor="end" fontSize="13" fill="#78716c">
                  {v}
                </text>
              </g>
            ))}
            {points.map((p, i) =>
              i % every === 0 || i === n - 1 ? (
                <text key={p.recorded_date} x={x(i)} y={height - 10} textAnchor="middle" fontSize="13" fill="#78716c">
                  {formatDate(p.recorded_date, true)}
                </text>
              ) : null,
            )}
            <path d={line((p) => p.acne_severity)} fill="none" stroke="#e11d48" strokeWidth="2" strokeDasharray="5 4" />
            <path d={line((p) => p.overall_score)} fill="none" stroke="#047857" strokeWidth="3" />
            {points.map((p, i) => (
              <circle key={p.recorded_date} cx={x(i)} cy={y(p.overall_score)} r="4.5" fill="#047857" stroke="#fff" strokeWidth="2">
                <title>
                  {formatDate(p.recorded_date)}: overall {p.overall_score}/5
                </title>
              </circle>
            ))}
          </svg>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-stone-600">
        <span className="flex items-center gap-2">
          <span className="inline-block h-1 w-6 rounded bg-emerald-700" aria-hidden="true" /> Overall condition (higher is better)
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-block h-0 w-6 border-t-2 border-dashed border-rose-600" aria-hidden="true" /> Acne severity (lower is
          better)
        </span>
      </figcaption>
    </figure>
  );
}
