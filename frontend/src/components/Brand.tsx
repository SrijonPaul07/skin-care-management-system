import Link from "next/link";

/**
 * The Glowwy mark: three soft overlapping ovals (rose, sage, coral).
 * Decorative only: the wordmark next to it carries the name.
 */
export function GlowwyMark({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <ellipse cx="24" cy="30" rx="13" ry="20" transform="rotate(-18 24 30)" fill="#c98286" opacity="0.85" />
      <ellipse cx="40" cy="30" rx="13" ry="20" transform="rotate(18 40 30)" fill="#889c82" opacity="0.8" />
      <ellipse cx="32" cy="40" rx="18" ry="12" fill="#e57062" opacity="0.75" />
    </svg>
  );
}

/** Mark + "Glowwy" wordmark, linking home. */
export function Logo({ size = "md", href = "/" }: { size?: "md" | "lg"; href?: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 rounded-full text-cream-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blush-600"
    >
      <GlowwyMark size={size === "lg" ? 48 : 36} />
      <span className={`font-display leading-none tracking-tight ${size === "lg" ? "text-4xl" : "text-[1.7rem]"}`}>
        Glowwy
      </span>
    </Link>
  );
}

const blobs = [
  { className: "-left-[12%] -top-[10%] h-[48%] w-[42%] bg-blush-200", r: "-20deg" },
  { className: "-right-[10%] top-[8%] h-[40%] w-[34%] bg-coral-100", r: "25deg" },
  { className: "left-[30%] top-[45%] h-[38%] w-[30%] bg-leaf-100", r: "-35deg" },
  { className: "-bottom-[12%] -right-[6%] h-[46%] w-[40%] bg-blush-100", r: "15deg" },
  { className: "-bottom-[16%] -left-[8%] h-[34%] w-[30%] bg-coral-50", r: "40deg" },
];

/**
 * The page backdrop from the design: cream with a blush gradient and large,
 * blurred oval blobs. Pure CSS, no images.
 */
export function GlowBackdrop({ className = "fixed inset-0 -z-10" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden ${className}`}
      style={{ background: "linear-gradient(160deg, #fdf8f4 0%, #fbeae6 45%, #fdf3ee 75%, #fdf8f4 100%)" }}
    >
      {blobs.map((b, i) => (
        <div
          key={i}
          className={`animate-drift absolute rounded-[50%] opacity-70 blur-3xl ${b.className}`}
          style={{ "--r": b.r, animationDelay: `${i * -3}s` } as React.CSSProperties}
        />
      ))}
    </div>
  );
}
