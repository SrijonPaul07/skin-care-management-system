import { Daisy } from "./Daisy";

/*
  A sunny daisy-field scene, drawn with CSS and SVG (no image files).
  Used as the backdrop of the app, the landing hero, the auth pages and the dashboard hero.
  Colours follow the theme: sage sky, cream haze, white petals, pollen centres.
*/

const clouds = [
  { left: 4, top: 6, width: 30, height: 10, opacity: 0.5 },
  { left: 24, top: 18, width: 18, height: 6, opacity: 0.35 },
  { left: 52, top: 4, width: 32, height: 11, opacity: 0.45 },
  { left: 72, top: 24, width: 22, height: 7, opacity: 0.4 },
  { left: -6, top: 34, width: 26, height: 8, opacity: 0.3 },
  { left: 38, top: 36, width: 28, height: 7, opacity: 0.25 },
];

// [left %, bottom %, size px, blur px]: small daisies scattered over the meadow.
const meadow: [number, number, number, number][] = [
  [4, 14, 26, 0], [10, 5, 40, 1], [17, 18, 18, 0], [23, 9, 30, 0], [31, 15, 20, 0],
  [38, 3, 46, 2], [46, 13, 22, 0], [52, 20, 14, 0], [58, 7, 34, 0], [64, 16, 18, 0],
  [70, 2, 50, 2], [78, 12, 24, 0], [85, 19, 14, 0], [90, 7, 38, 1], [96, 15, 20, 0],
  [27, 22, 12, 0], [42, 24, 11, 0], [61, 25, 10, 0], [83, 26, 10, 0], [13, 25, 12, 0],
];

export function SkyScene({ className = "absolute inset-0" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`overflow-hidden ${className}`}
      style={{
        background: "linear-gradient(180deg, #46632f 0%, #6a8c45 26%, #93b46c 52%, #c6daa9 76%, #efeadb 100%)",
      }}
    >
      {/* sun glow */}
      <div
        className="absolute -top-1/4 right-[6%] aspect-square w-[60%] rounded-full"
        style={{ background: "radial-gradient(circle, rgba(255,244,205,0.65) 0%, rgba(255,244,205,0.22) 35%, transparent 65%)" }}
      />
      {/* clouds */}
      {clouds.map((c, i) => (
        <div
          key={i}
          className="absolute rounded-full bg-white blur-2xl"
          style={{ left: `${c.left}%`, top: `${c.top}%`, width: `${c.width}%`, height: `${c.height}%`, opacity: c.opacity }}
        />
      ))}
      {/* rolling hills */}
      <svg className="absolute inset-x-0 bottom-0 h-[38%] w-full" viewBox="0 0 1000 300" preserveAspectRatio="none">
        <path d="M0 120 C 150 80 300 110 450 95 C 600 80 780 120 1000 90 L1000 300 L0 300 Z" fill="#b4cd94" opacity="0.6" />
        <path d="M0 190 C 200 150 420 185 640 160 C 800 145 900 165 1000 150 L1000 300 L0 300 Z" fill="#98b871" opacity="0.85" />
        <path d="M0 250 C 250 225 500 255 1000 230 L1000 300 L0 300 Z" fill="#7b9d55" />
      </svg>
      {/* the hero daisy, on a stem, swaying gently */}
      <div className="animate-sway absolute -bottom-[4%] -right-[30%] flex h-[92%] max-h-[60rem] w-auto aspect-[3/5] flex-col sm:right-[3%]">
        <div className="relative z-10 aspect-square w-full -rotate-12">
          <Daisy size={100} petals={22} className="h-full w-full drop-shadow-[0_24px_30px_rgba(27,39,19,0.35)]" />
        </div>
        <div className="-mt-[50%] flex-1">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full">
            <path d="M50 0 C 44 40, 58 70, 47 100" stroke="#3a5228" strokeWidth="7" fill="none" vectorEffect="non-scaling-stroke" />
            <path d="M52 62 C 66 50, 80 50, 90 44 C 80 58, 66 64, 52 66 Z" fill="#4a6833" />
          </svg>
        </div>
      </div>
      {/* out-of-focus daisies in front, for depth */}
      <Daisy size={100} petals={14} className="absolute bottom-[6%] right-[34%] aspect-square h-auto w-[10%] min-w-14 opacity-90 blur-[2px]" />
      <Daisy size={100} petals={16} className="absolute -bottom-[6%] left-[4%] aspect-square h-auto w-[15%] min-w-20 opacity-80 blur-[5px]" />
      {meadow.map(([left, bottom, size, blur], i) => (
        <Daisy
          key={i}
          size={size}
          className="absolute"
          style={{ left: `${left}%`, bottom: `${bottom}%`, filter: blur ? `blur(${blur}px)` : undefined }}
        />
      ))}
    </div>
  );
}

/** Darkens the left side of a scene so white text on top of it stays readable. */
export function SceneShade() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 bg-linear-to-r from-sage-950/60 via-sage-950/25 to-transparent"
    />
  );
}
