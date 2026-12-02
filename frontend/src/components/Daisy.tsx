/**
 * A daisy drawn in SVG: rounded white petals around a pollen-yellow centre.
 * Purely decorative (aria-hidden). Used for the logo and the landing/auth art.
 */
export function Daisy({
  size = 48,
  petals = 12,
  petalColor = "#ffffff",
  centerColor = "#f0b93a",
  className = "",
  style,
}: {
  size?: number;
  petals?: number;
  petalColor?: string;
  centerColor?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const list = Array.from({ length: petals }, (_, i) => (360 / petals) * i);
  return (
    <svg
      width={size}
      height={size}
      viewBox="-50 -50 100 100"
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      {list.map((angle) => (
        <ellipse
          key={angle}
          cx="0"
          cy="-27"
          rx="9"
          ry="21"
          fill={petalColor}
          stroke="rgba(60,50,30,0.08)"
          strokeWidth="1"
          transform={`rotate(${angle})`}
        />
      ))}
      <circle r="15" fill={centerColor} />
      <circle r="15" fill="url(#daisy-shade)" />
      <defs>
        <radialGradient id="daisy-shade" cx="0.35" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#b9780d" stopOpacity="0.35" />
        </radialGradient>
      </defs>
    </svg>
  );
}

/** Simple flat daisy mark (white petals, no centre), like a printed logo stamp. */
export function DaisyMark({ size = 20, color = "#ffffff" }: { size?: number; color?: string }) {
  const angles = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" aria-hidden="true" focusable="false">
      {angles.map((a) => (
        <ellipse key={a} cx="0" cy="-26" rx="13" ry="24" fill={color} transform={`rotate(${a})`} />
      ))}
      <circle r="13" fill={color} />
    </svg>
  );
}
