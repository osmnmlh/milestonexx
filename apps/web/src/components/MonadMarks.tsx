/**
 * Faint Monad-style marks drifting behind white surfaces. Purely decorative,
 * a simplified rounded-diamond mark (not an official logo file).
 */
export function MonadGlyph({ className = "", filled = false }: { className?: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <path
        fillRule="evenodd"
        fill={filled ? "currentColor" : "none"}
        stroke={filled ? "none" : "currentColor"}
        strokeWidth={filled ? 0 : 2.5}
        d="M40,18H60Q82,18 82,40V60Q82,82 60,82H40Q18,82 18,60V40Q18,18 40,18ZM46,37H54Q63,37 63,46V54Q63,63 54,63H46Q37,63 37,54V46Q37,37 46,37Z"
        transform="rotate(45 50 50)"
      />
    </svg>
  );
}

type Spot = { top: string; left?: string; right?: string; size: number; filled?: boolean; delay?: number; rotate?: number };

export function MonadMarks({ spots, className = "" }: { spots: Spot[]; className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className}`}>
      {spots.map((s, i) => (
        <span
          key={i}
          className="absolute block animate-drift text-accent"
          style={{
            top: s.top,
            left: s.left,
            right: s.right,
            width: s.size,
            height: s.size,
            opacity: s.filled ? 0.05 : 0.09,
            animationDelay: `${s.delay ?? 0}s`,
            rotate: `${s.rotate ?? 0}deg`,
          }}
        >
          <MonadGlyph filled={s.filled} className="size-full" />
        </span>
      ))}
    </div>
  );
}
