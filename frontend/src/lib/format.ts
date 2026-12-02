// Display helpers.

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const shortFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

/** 'YYYY-MM-DD' -> '5 Dec 2026'. Parsed as a local date so the day never shifts. */
export function formatDate(value: string | null | undefined, short = false): string {
  if (!value) return "—";
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return (short ? shortFmt : dateFmt).format(date);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

/** '14:30' -> '2:30 PM' */
export function formatTime(value: string | null | undefined): string {
  if (!value) return "";
  const [h, m] = value.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatPrice(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `৳${value.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
}

/** Today as 'YYYY-MM-DD' in the user's own time zone. */
export function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const SCORE_LABELS: Record<number, string> = {
  1: "Very low",
  2: "Low",
  3: "Moderate",
  4: "High",
  5: "Very high",
};

export const ROUTINE_TYPE_LABELS = {
  MORNING: "Morning",
  NIGHT: "Night",
  WEEKLY: "Weekly",
  CUSTOM: "Custom",
} as const;

export const CABINET_STATUS_LABELS = {
  CURRENT: "Using now",
  FINISHED: "Finished",
  PAUSED: "Paused",
  DISCONTINUED: "Stopped",
} as const;

export const APPOINTMENT_STATUS_LABELS = {
  REQUESTED: "Requested",
  CONFIRMED: "Confirmed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
} as const;

export function plural(n: number, word: string, pluralWord = `${word}s`) {
  return `${n} ${n === 1 ? word : pluralWord}`;
}

export const APPOINTMENT_STATUS_TONE = {
  REQUESTED: "amber",
  CONFIRMED: "green",
  COMPLETED: "gray",
  CANCELLED: "pink",
} as const;
