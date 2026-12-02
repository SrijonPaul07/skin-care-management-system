import { Daisy, DaisyMark } from "./Daisy";

// Seeded random numbers, so the meadow looks the same on every render.
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface Flower {
  x: number;
  y: number;
  r: number;
  tilt: number;
}

// Far daisies are small and high up; near ones are large and low.
const flowers: Flower[] = (() => {
  const rand = seeded(42);
  const list: Flower[] = [];
  for (let i = 0; i < 46; i++) {
    const depth = rand(); // 0 = far, 1 = near
    list.push({
      x: rand() * 420 - 10,
      y: 250 + depth * 330,
      r: 7 + depth * depth * 30,
      tilt: rand() * 40 - 20,
    });
  }
  return list.sort((a, b) => a.y - b.y);
})();

/** A meadow of daisies, drawn in SVG. Decorative. */
export function DaisyMeadow() {
  return (
    <svg viewBox="0 0 400 600" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="meadow-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#eef3e4" />
          <stop offset="0.45" stopColor="#d0e0bb" />
          <stop offset="1" stopColor="#98b871" />
        </linearGradient>
        <radialGradient id="meadow-sun" cx="0.78" cy="0.12" r="0.5">
          <stop offset="0" stopColor="#fff8dc" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff8dc" stopOpacity="0" />
        </radialGradient>
        <g id="meadow-daisy">
          {Array.from({ length: 12 }, (_, i) => (
            <ellipse key={i} cx="0" cy="-27" rx="9" ry="21" fill="#fff" transform={`rotate(${i * 30})`} />
          ))}
          <circle r="14" fill="#f0b93a" />
          <circle r="14" fill="#b9780d" opacity="0.18" transform="translate(3 3) scale(0.8)" />
        </g>
      </defs>
      <rect width="400" height="600" fill="url(#meadow-sky)" />
      <rect width="400" height="600" fill="url(#meadow-sun)" />
      {/* soft hills */}
      <path d="M0 300 C 90 270 170 290 240 278 C 310 266 360 280 400 272 L400 600 L0 600 Z" fill="#b4cd94" opacity="0.7" />
      <path d="M0 380 C 110 350 220 372 400 345 L400 600 L0 600 Z" fill="#98b871" opacity="0.8" />
      {flowers.map((f, i) => (
        <g key={i}>
          <path
            d={`M${f.x} ${f.y} q ${f.tilt * 0.3} ${f.r * 1.6} ${-f.tilt * 0.2} ${f.r * 4}`}
            stroke="#5f8140"
            strokeWidth={Math.max(1, f.r / 9)}
            fill="none"
            opacity="0.8"
          />
          <use href="#meadow-daisy" transform={`translate(${f.x} ${f.y}) rotate(${f.tilt}) scale(${f.r / 50} ${(f.r / 50) * 0.78})`} />
        </g>
      ))}
    </svg>
  );
}

/** A skin-care jar with a sage lid and a daisy label. Decorative. */
export function CreamJar() {
  return (
    <svg viewBox="0 0 240 200" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="jar-body" x1="0" x2="1">
          <stop offset="0" stopColor="#ddd0b6" />
          <stop offset="0.35" stopColor="#f1e9da" />
          <stop offset="1" stopColor="#d3c4a6" />
        </linearGradient>
        <linearGradient id="jar-lid" x1="0" x2="1">
          <stop offset="0" stopColor="#7b9d55" />
          <stop offset="0.35" stopColor="#a9c585" />
          <stop offset="1" stopColor="#6f9149" />
        </linearGradient>
      </defs>
      {/* plinth */}
      <rect x="20" y="160" width="200" height="40" rx="4" fill="#cfc6b6" />
      <rect x="20" y="160" width="200" height="6" fill="#e3dccf" />
      {/* shadow */}
      <ellipse cx="120" cy="161" rx="78" ry="7" fill="#000" opacity="0.12" />
      {/* jar */}
      <rect x="48" y="86" width="144" height="74" rx="14" fill="url(#jar-body)" />
      <rect x="44" y="42" width="152" height="50" rx="16" fill="url(#jar-lid)" />
      <rect x="44" y="84" width="152" height="6" rx="3" fill="#000" opacity="0.08" />
      <g transform="translate(82 67)">
        <g transform="scale(0.16)">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <ellipse key={a} cx="0" cy="-26" rx="13" ry="24" fill="#fff" transform={`rotate(${a})`} />
          ))}
          <circle r="13" fill="#fff" />
        </g>
      </g>
      <text x="94" y="73" fill="#fff" fontSize="19" fontFamily="var(--font-display-serif), Georgia, serif">
        skincare
      </text>
      <text x="120" y="122" textAnchor="middle" fill="#85796a" fontSize="11" fontFamily="var(--font-display-serif), Georgia, serif">
        gentle day cream
      </text>
      <g opacity="0.35" transform="translate(166 136) scale(0.3)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <ellipse key={a} cx="0" cy="-26" rx="13" ry="24" fill="#fff" transform={`rotate(${a})`} />
        ))}
      </g>
    </svg>
  );
}

/** Sage brand tile with a large daisy mark. */
export function BrandTile() {
  return (
    <div className="flex h-full items-center justify-center gap-2 bg-sage-400 px-4 sm:gap-3 sm:px-6" aria-hidden="true">
      <DaisyMark size={36} />
      <span className="font-display text-3xl font-medium tracking-tight text-white sm:text-5xl">skincare</span>
    </div>
  );
}

/** Close-up daisy on a soft blurred field, for the auth pages. */
export function DaisyCloseUp() {
  return (
    <div className="relative h-full overflow-hidden bg-linear-to-br from-pollen-300/60 via-sage-200 to-sage-400" aria-hidden="true">
      <Daisy size={520} petals={16} className="absolute -bottom-40 -right-32 opacity-90 blur-[1px]" />
      <Daisy size={180} petals={14} className="absolute left-10 top-16 opacity-70 blur-[2px]" />
      <Daisy size={90} petals={12} className="animate-sway absolute bottom-48 left-1/3" />
    </div>
  );
}
