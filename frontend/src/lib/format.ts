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

// ---------- Glowwy ----------

export const SENSITIVITY_LABELS = { LOW: "Low", MEDIUM: "Medium", HIGH: "High" } as const;

export const GOAL_LABELS = {
  CLEAR_SKIN: "Clear skin",
  GLOW: "Glowy",
  HYDRATION_REPAIR: "Hydration repair",
  OIL_CONTROL: "Oil control",
} as const;

/** What each goal means in a few words (dashboard skin card). */
export const GOAL_FOCUS = {
  CLEAR_SKIN: "Clarity focus",
  GLOW: "Radiance focus",
  HYDRATION_REPAIR: "Hydration focus",
  OIL_CONTROL: "Oil-balance focus",
} as const;

export const MOOD_LABELS = { HAPPY: "Happy", IRRITATED: "Irritated", DRY: "Dry", CALM: "Calm" } as const;
export const MOOD_ICONS = { HAPPY: "😊", IRRITATED: "😣", DRY: "🌵", CALM: "😌" } as const;

/** Journal observations use Low / Med / High, stored as 1 / 3 / 5 on the 1-5 scale. */
export const LEVELS = [
  { value: 1, label: "Low" },
  { value: 3, label: "Med" },
  { value: 5, label: "High" },
] as const;

export function levelLabel(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return value <= 2 ? "Low" : value === 3 ? "Med" : "High";
}

export const ORDER_STATUS_LABELS = {
  PLACED: "Placed",
  CONFIRMED: "Confirmed",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
} as const;

export const ORDER_STATUS_TONE = {
  PLACED: "amber",
  CONFIRMED: "blue",
  SHIPPED: "blue",
  DELIVERED: "green",
  CANCELLED: "pink",
} as const;

/** "Good morning" / "Good afternoon" / "Good evening" for the browser's local time. */
export function greeting(date = new Date()): string {
  const h = date.getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

/** Budget range for display: "৳800 – ৳4,000". */
export function formatBudget(min: number | null | undefined, max: number | null | undefined): string {
  if (min == null && max == null) return "Not set";
  return `${formatPrice(min ?? 0)} – ${formatPrice(max ?? null)}`;
}
