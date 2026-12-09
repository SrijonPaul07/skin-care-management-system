"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

// ---------- Buttons ----------

type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "outline";

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-600 disabled:cursor-not-allowed disabled:opacity-50";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-blush-700 text-white hover:bg-blush-800",
  secondary: "border border-cream-300 bg-white text-cream-900 hover:bg-cream-50",
  danger: "bg-rose-700 text-white hover:bg-rose-800",
  ghost: "text-blush-800 hover:bg-blush-100",
  outline: "border-2 border-coral-500 bg-white/70 text-coral-700 hover:bg-coral-50",
};

export function Button({
  variant = "primary",
  loading = false,
  className = "",
  children,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; loading?: boolean }) {
  return (
    <button
      type="button"
      className={`${buttonBase} ${buttonVariants[variant]} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner small />}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  className = "",
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={`${buttonBase} ${buttonVariants[variant]} ${className}`}>
      {children}
    </Link>
  );
}

// ---------- Form fields ----------

const inputBase =
  "block w-full min-h-11 rounded-xl border border-cream-300 bg-white px-3 text-base text-cream-900 placeholder:text-cream-500 focus:border-blush-600 focus:outline-2 focus:outline-blush-600/30 disabled:bg-cream-100 aria-[invalid=true]:border-rose-600";

interface FieldProps {
  label: string;
  error?: string | null;
  hint?: string;
  required?: boolean;
}

function FieldWrap({
  id,
  label,
  error,
  hint,
  required,
  children,
}: FieldProps & { id: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-cream-800">
        {label}
        {required && (
          <span className="text-rose-700" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-cream-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({
  label,
  error,
  hint,
  required,
  id,
  className = "",
  ...props
}: FieldProps & React.InputHTMLAttributes<HTMLInputElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  // Password fields get a Show/Hide button so people can check what they typed.
  const isPassword = props.type === "password";
  const [visible, setVisible] = useState(false);
  const input = (
    <input
      id={fieldId}
      className={`${inputBase} ${isPassword ? "pr-20" : ""} ${className}`}
      required={required}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined}
      {...props}
      type={isPassword && visible ? "text" : props.type}
    />
  );
  return (
    <FieldWrap id={fieldId} label={label} error={error} hint={hint} required={required}>
      {isPassword ? (
        <div className="relative">
          {input}
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-controls={fieldId}
            aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
            className="absolute inset-y-1 right-1 rounded-lg px-3 text-sm font-semibold text-blush-800 hover:bg-blush-50 focus-visible:outline-2 focus-visible:outline-blush-600"
          >
            {visible ? "Hide" : "Show"}
          </button>
        </div>
      ) : (
        input
      )}
    </FieldWrap>
  );
}

export function TextArea({
  label,
  error,
  hint,
  required,
  id,
  ...props
}: FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldWrap id={fieldId} label={label} error={error} hint={hint} required={required}>
      <textarea
        id={fieldId}
        rows={3}
        className={`${inputBase} py-2`}
        required={required}
        aria-invalid={error ? true : undefined}
        {...props}
      />
    </FieldWrap>
  );
}

export function SelectField({
  label,
  error,
  hint,
  required,
  id,
  children,
  ...props
}: FieldProps & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldWrap id={fieldId} label={label} error={error} hint={hint} required={required}>
      <select
        id={fieldId}
        className={inputBase}
        required={required}
        aria-invalid={error ? true : undefined}
        {...props}
      >
        {children}
      </select>
    </FieldWrap>
  );
}

/** 1-5 picker shown as five buttons (radio group). */
export function ScorePicker({
  label,
  value,
  onChange,
  lowLabel = "Very low",
  highLabel = "Very high",
  allowClear = false,
}: {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  lowLabel?: string;
  highLabel?: string;
  allowClear?: boolean;
}) {
  const id = useId();
  return (
    <fieldset className="space-y-1.5">
      <legend id={id} className="text-sm font-medium text-cream-800">
        {label}
      </legend>
      <div role="radiogroup" aria-labelledby={id} className="flex flex-wrap items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            onClick={() => onChange(allowClear && value === n ? null : n)}
            className={`h-11 w-11 rounded-full border text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blush-600 ${
              value === n
                ? "border-blush-700 bg-blush-700 text-white"
                : "border-cream-300 bg-white text-cream-800 hover:bg-blush-50"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="flex justify-between text-xs text-cream-500" style={{ maxWidth: "15.5rem" }}>
        <span>1 = {lowLabel}</span>
        <span>5 = {highLabel}</span>
      </p>
    </fieldset>
  );
}

// ---------- Layout pieces ----------

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-3xl font-display font-semibold tracking-tight text-cream-950 text-balance sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-cream-600">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className = "",
  as: Tag = "section",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "section" | "div" | "article" | "li";
}) {
  return (
    <Tag className={`rounded-3xl border border-white/80 bg-white/85 p-5 shadow-sm shadow-blush-950/5 backdrop-blur sm:p-6 ${className}`}>
      {children}
    </Tag>
  );
}

const badgeTones = {
  green: "bg-blush-50 text-blush-800 ring-blush-600/20",
  pink: "bg-rose-50 text-rose-800 ring-rose-600/20",
  amber: "bg-amber-50 text-amber-900 ring-amber-600/25",
  blue: "bg-sky-50 text-sky-800 ring-sky-600/20",
  gray: "bg-cream-100 text-cream-700 ring-cream-500/20",
};

export function Badge({ tone = "gray", children }: { tone?: keyof typeof badgeTones; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${badgeTones[tone]}`}
    >
      {children}
    </span>
  );
}

export function AllergyBadge() {
  return (
    <span title="Contains an ingredient you listed as an allergy">
      <Badge tone="pink">⚠ Allergy warning</Badge>
    </span>
  );
}

// ---------- States ----------

export function Spinner({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`inline-block animate-spin rounded-full border-2 border-current border-r-transparent ${
        small ? "h-4 w-4" : "h-6 w-6"
      }`}
      aria-hidden="true"
    />
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-16 text-cream-600">
      <Spinner />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-6 text-rose-900">
      <p className="font-semibold">We couldn&apos;t load this.</p>
      <p className="mt-1 text-sm">{message}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-cream-300 bg-white px-6 py-12 text-center">
      <p className="font-display text-lg font-semibold text-cream-900">{title}</p>
      {message && <p className="mx-auto mt-1 max-w-md text-cream-600">{message}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Alert({ tone = "error", children }: { tone?: "error" | "info" | "warning"; children: React.ReactNode }) {
  const tones = {
    error: "border-rose-200 bg-rose-50 text-rose-900",
    info: "border-blush-200 bg-blush-50 text-blush-900",
    warning: "border-amber-200 bg-amber-50 text-amber-950",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}

// ---------- Dialog ----------

/** Accessible modal built on the native <dialog> element (focus trap + Esc for free). */
export function Dialog({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // click on the backdrop
      }}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? "max-w-2xl" : "max-w-md"} rounded-2xl bg-white p-0 text-cream-900 shadow-2xl backdrop:bg-cream-950/50`}
    >
      {open && (
        <div className="max-h-[85vh] overflow-y-auto p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={titleId} className="font-display text-xl font-semibold">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="-m-2 rounded-lg p-2 text-cream-500 hover:bg-cream-100 hover:text-cream-900 focus-visible:outline-2 focus-visible:outline-blush-600"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} onClose={onCancel} title={title}>
      <div className="text-cream-700">{message}</div>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={busy}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

// ---------- Pagination ----------

export function Pagination({
  page,
  totalPages,
  total,
  onPage,
  noun = "results",
}: {
  page: number;
  totalPages: number;
  total: number;
  onPage: (p: number) => void;
  noun?: string;
}) {
  if (total === 0) return null;
  return (
    <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-cream-600">
        Page {page} of {totalPages} · {total} {noun}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button variant="secondary" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}

/** A small "label / value" pair used on summary cards. */
export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-sm text-cream-600">{label}</p>
      <p className="mt-1 text-3xl font-display font-semibold tabular-nums tracking-tight text-cream-950">{value}</p>
      {hint && <p className="mt-1 text-sm text-cream-500">{hint}</p>}
    </div>
  );
}

// ---------- Glowwy pieces ----------

/** Small uppercase sage label, as used above sections in the design. */
export function Eyebrow({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <p className={`eyebrow ${className}`}>{children}</p>;
}

/**
 * A pill that can be selected (coral when on). Used for quiz answers, filters and moods.
 * Pass `type="radio"` semantics through role/aria-checked, or plain aria-pressed for toggles.
 */
export function Chip({
  selected,
  onClick,
  children,
  role,
  className = "",
  size = "md",
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  role?: "radio" | "checkbox";
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const sizes = { sm: "min-h-9 px-3 text-sm", md: "min-h-11 px-4 text-sm", lg: "min-h-14 px-5 text-base" };
  return (
    <button
      type="button"
      role={role}
      aria-checked={role ? selected : undefined}
      aria-pressed={role ? undefined : selected}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-full border font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral-600 ${sizes[size]} ${
        selected
          ? "border-coral-500 bg-coral-500 text-white shadow-sm shadow-coral-600/25"
          : "border-cream-200 bg-white text-cream-800 hover:border-coral-300 hover:bg-coral-50"
      } ${className}`}
    >
      {children}
    </button>
  );
}

/** Segmented control (e.g. Morning / Night, Most used / Less used / All). */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className = "",
}: {
  label: string;
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex rounded-full bg-cream-100 p-1 ${className}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className="min-h-10 flex-1 whitespace-nowrap rounded-full px-4 text-sm font-semibold text-cream-600 hover:text-cream-900 focus-visible:outline-2 focus-visible:outline-blush-600 aria-checked:bg-blush-500 aria-checked:text-white aria-checked:shadow-sm"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ value, label, className = "" }: { value: number; label: string; className?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`h-2.5 overflow-hidden rounded-full bg-blush-100 ${className}`}
    >
      <div className="h-full rounded-full bg-linear-to-r from-blush-500 to-coral-500 transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  );
}

/** "★ 4.6" with an accessible label. */
export function Rating({ value, className = "" }: { value: number | null | undefined; className?: string }) {
  if (value === null || value === undefined) return <span className={`text-sm text-cream-500 ${className}`}>No ratings yet</span>;
  return (
    <span className={`inline-flex items-center gap-1 text-sm font-semibold text-cream-800 ${className}`}>
      <span aria-hidden="true" className="text-coral-500">
        ★
      </span>
      <span className="sr-only">Rated</span>
      {Number(value).toFixed(1)}
      <span className="sr-only">out of 5</span>
    </span>
  );
}
