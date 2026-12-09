/**
 * A product "photo" drawn in SVG: the container shape follows the category
 * (dropper for serums, jar for creams, tube for sunscreen...) and the colours
 * follow the product id, so each product keeps its own look. No image files.
 */

const palettes = [
  { bg: "#f9e4e2", body: "#e6b0ad", cap: "#9c4f57", label: "#fdf8f4" },
  { bg: "#e8eee5", body: "#bccab6", cap: "#55684f", label: "#fdf8f4" },
  { bg: "#fbddd8", body: "#f3a89d", cap: "#a8443a", label: "#fdf8f4" },
  { bg: "#f8eee7", body: "#e0c9bb", cap: "#5a3f3b", label: "#ffffff" },
  { bg: "#f2e6ee", body: "#d8b4c8", cap: "#7f3f47", label: "#fdf8f4" },
  { bg: "#fdf0e4", body: "#f1c9a0", cap: "#a8443a", label: "#fffaf5" },
];

type Shape = "pump" | "bottle" | "dropper" | "jar" | "tube";

function shapeFor(category: string): Shape {
  const c = category.toLowerCase();
  if (c.includes("cleanser")) return "pump";
  if (c.includes("serum") || c.includes("treatment")) return "dropper";
  if (c.includes("moistur") || c.includes("mask")) return "jar";
  if (c.includes("sunscreen") || c.includes("eye") || c.includes("exfol")) return "tube";
  return "bottle";
}

export function ProductArt({
  id,
  category,
  name,
  className = "",
}: {
  id: number;
  category: string;
  name: string;
  className?: string;
}) {
  const p = palettes[id % palettes.length];
  const shape = shapeFor(category);
  const initial = name.trim().charAt(0).toUpperCase();

  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">
      <rect width="200" height="200" fill={p.bg} />
      <ellipse cx="150" cy="40" rx="70" ry="50" fill="#ffffff" opacity="0.45" />
      <ellipse cx="100" cy="178" rx="52" ry="8" fill="#3a2220" opacity="0.08" />
      {shape === "pump" && (
        <g>
          <rect x="94" y="30" width="12" height="22" rx="3" fill={p.cap} />
          <rect x="94" y="30" width="34" height="8" rx="4" fill={p.cap} />
          <rect x="84" y="50" width="32" height="14" rx="4" fill={p.cap} />
          <rect x="68" y="62" width="64" height="114" rx="16" fill={p.body} />
        </g>
      )}
      {shape === "bottle" && (
        <g>
          <rect x="86" y="28" width="28" height="26" rx="5" fill={p.cap} />
          <rect x="72" y="52" width="56" height="124" rx="14" fill={p.body} />
        </g>
      )}
      {shape === "dropper" && (
        <g>
          <ellipse cx="100" cy="36" rx="11" ry="14" fill={p.cap} />
          <rect x="88" y="44" width="24" height="22" rx="4" fill={p.cap} />
          <rect x="74" y="64" width="52" height="112" rx="18" fill={p.body} />
        </g>
      )}
      {shape === "jar" && (
        <g>
          <rect x="54" y="82" width="92" height="22" rx="8" fill={p.cap} />
          <rect x="50" y="100" width="100" height="76" rx="18" fill={p.body} />
        </g>
      )}
      {shape === "tube" && (
        <g transform="rotate(-12 100 110)">
          <path d="M74 40 H126 L120 150 H80 Z" fill={p.body} />
          <rect x="82" y="148" width="36" height="28" rx="5" fill={p.cap} />
        </g>
      )}
      {/* label */}
      <g transform={shape === "tube" ? "rotate(-12 100 110)" : undefined}>
        <rect
          x={shape === "jar" ? 72 : 82}
          y={shape === "jar" ? 120 : shape === "tube" ? 74 : 104}
          width={shape === "jar" ? 56 : 36}
          height={shape === "jar" ? 34 : 44}
          rx="6"
          fill={p.label}
          opacity="0.9"
        />
        <text
          x="100"
          y={shape === "jar" ? 144 : shape === "tube" ? 103 : 133}
          textAnchor="middle"
          fontFamily="Georgia, serif"
          fontSize="20"
          fill={p.cap}
        >
          {initial}
        </text>
      </g>
    </svg>
  );
}
