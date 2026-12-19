"use client";
import { useInView } from "./Reveal";

/*
 * Original flat illustrations in the MilestoneX palette (purple glass, warm coin gold,
 * soft skin tones). Lines draw and coins travel in when the scene scrolls into view.
 */

const SKIN = ["#f1c7a5", "#c98d66", "#8d5a3b", "#e8b48f", "#a86f4c"];
const SHIRT = ["#6e54ff", "#4f6bff", "#2b2d4a", "#e9e4ff", "#8b7bff"];

function Person({ x, y, i, s = 1 }: { x: number; y: number; i: number; s?: number }) {
  const skin = SKIN[i % SKIN.length];
  const shirt = SHIRT[i % SHIRT.length];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="58" rx="26" ry="5" fill="#1b1d34" opacity="0.06" />
      <path d="M-24 58c0-22 10-32 24-32s24 10 24 32Z" fill={shirt} />
      <rect x="-5" y="18" width="10" height="10" rx="3" fill={skin} />
      <circle cx="0" cy="8" r="14" fill={skin} />
      <path d="M-14 6c0-10 6-16 14-16s14 6 14 14c-6-4-14-6-22-4-2 1-4 3-6 6Z" fill="#2b2238" opacity="0.85" />
      <path d="M-9 36h18" stroke="#fff" strokeOpacity="0.25" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

function Coin({ x, y, r = 11, plus = false }: { x: number; y: number; r?: number; plus?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy={r * 0.25} rx={r} ry={r} fill="#d89a2b" />
      <circle cx="0" cy="0" r={r} fill="#f2b544" />
      <circle cx="0" cy="0" r={r * 0.68} fill="none" stroke="#fff3d6" strokeOpacity="0.7" strokeWidth="1.5" />
      {plus && <path d={`M${-r * 0.35} 0H${r * 0.35}M0 ${-r * 0.35}V${r * 0.35}`} stroke="#9a6412" strokeWidth="2" strokeLinecap="round" />}
    </g>
  );
}

/** Glass dome on a pedestal with a coin inside. `open` lifts the lid. */
function Dome({ x, y, open, show }: { x: number; y: number; open: boolean; show: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="0" cy="44" rx="78" ry="12" fill="#1b1d34" opacity="0.06" />
      <rect x="-70" y="22" width="140" height="22" rx="11" fill="#d9d3ff" />
      <rect x="-70" y="22" width="140" height="8" rx="4" fill="#ece8ff" />
      <g style={{ transform: show ? "none" : "translateY(-24px)", opacity: show ? 1 : 0, transition: "all 0.8s var(--ease-spring) 0.2s" }}>
        <Coin x={0} y={8} r={16} />
      </g>
      <g
        style={{
          transformOrigin: "60px 22px",
          transformBox: "view-box",
          transform: open && show ? "translate(18px,-46px) rotate(18deg)" : "none",
          transition: "transform 0.9s var(--ease-spring) 0.5s",
        }}
      >
        <path d="M-62 22a62 62 0 0 1 124 0Z" fill="#6e54ff" fillOpacity="0.16" stroke="#6e54ff" strokeOpacity="0.45" strokeWidth="2" />
        <path d="M-38 -10a46 46 0 0 1 30 -22" stroke="#fff" strokeOpacity="0.9" strokeWidth="5" strokeLinecap="round" fill="none" />
        <circle cx="0" cy="-42" r="5" fill="#8b7bff" />
      </g>
    </g>
  );
}

const ARC = (x1: number, y1: number, x2: number, y2: number, lift = 70) =>
  `M${x1},${y1} C${x1},${y1 - lift} ${x2},${y2 - lift} ${x2},${y2}`;

/**
 * Escrow scene. mode "lock": backers' coins travel into the dome.
 * mode "refund": the lid lifts and coins travel back to every backer.
 */
export function EscrowScene({ mode = "lock", className = "" }: { mode?: "lock" | "refund"; className?: string }) {
  const [ref, inView] = useInView<SVGSVGElement>("0px 0px -15% 0px");
  const people = [72, 166, 354, 448];
  const domeX = 260;
  const domeY = 120;
  return (
    <svg ref={ref} viewBox="0 0 520 330" className={className} role="img" aria-label={mode === "lock" ? "Destekçilerin payları kasada kilitleniyor" : "Kasa açılıyor, paylar destekçilere dönüyor"}>
      <defs>
        <radialGradient id={`glow-${mode}`} cx="0.5" cy="0.45" r="0.5">
          <stop offset="0" stopColor="#6e54ff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#6e54ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={domeX} cy={domeY + 20} rx="210" ry="130" fill={`url(#glow-${mode})`} />
      {people.map((px, i) => {
        const [x1, y1, x2, y2, lift] =
          mode === "lock" ? [px, 214, domeX, domeY + 10, 90] : [domeX, domeY - 10, px, 206, 110];
        const d = ARC(x1, y1, x2, y2, lift);
        // coin sits on the arc near the backer's end
        const t = mode === "lock" ? 0.3 : 0.7;
        const u = 1 - t;
        const bz = (p0: number, p1: number, p2: number, p3: number) =>
          u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
        const mx = bz(x1, x1, x2, x2);
        const my = bz(y1, y1 - lift, y2 - lift, y2);
        const delay = 0.3 + i * 0.14;
        return (
          <g key={px}>
            <path
              d={d}
              fill="none"
              stroke="#6e54ff"
              strokeOpacity="0.5"
              strokeWidth="2"
              strokeDasharray="5 7"
              strokeLinecap="round"
              style={{ opacity: inView ? 1 : 0, transition: `opacity 0.6s ease ${delay}s` }}
            />
            <g
              style={{
                opacity: inView ? 1 : 0,
                transform: inView ? "none" : `translateY(${mode === "lock" ? 14 : -14}px)`,
                transition: `opacity 0.5s ease ${delay + 0.4}s, transform 0.8s var(--ease-spring) ${delay + 0.4}s`,
              }}
            >
              <Coin x={mx} y={my} r={10} plus={mode === "refund"} />
            </g>
          </g>
        );
      })}
      <Dome x={domeX} y={domeY} open={mode === "refund"} show={inView} />
      {people.map((px, i) => (
        <Person key={px} x={px} y={240} i={i + (mode === "refund" ? 2 : 0)} s={1.2} />
      ))}
    </svg>
  );
}

/** Ascending milestone steps; each step lights up in turn, the coin sits on the top one. */
export function StepsScene({ className = "" }: { className?: string }) {
  const [ref, inView] = useInView<SVGSVGElement>("0px 0px -15% 0px");
  const steps = [0, 1, 2, 3];
  return (
    <svg ref={ref} viewBox="0 0 520 290" className={className} role="img" aria-label="Aşamalar sırayla onaylanıyor">
      <ellipse cx="260" cy="268" rx="220" ry="16" fill="#1b1d34" opacity="0.05" />
      {steps.map((i) => {
        const h = 56 + i * 52;
        const x = 60 + i * 104;
        return (
          <g key={i} style={{ opacity: inView ? 1 : 0, transform: inView ? "none" : "translateY(16px)", transition: `all 0.7s var(--ease-spring) ${0.15 + i * 0.15}s` }}>
            <rect x={x} y={262 - h} width="92" height={h} rx="16" fill={i === 3 ? "#6e54ff" : "#ffffff"} />
            <rect x={x} y={262 - h} width="92" height={h} rx="16" fill="none" stroke="#6e54ff" strokeOpacity={i === 3 ? 0 : 0.18} strokeWidth="1.5" />
            <circle cx={x + 46} cy={262 - h + 28} r="12" fill={i === 3 ? "#ffffff" : "#ece8ff"} />
            <path
              d={`M${x + 40} ${262 - h + 28}l4 4 8-8`}
              fill="none"
              stroke="#6e54ff"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray="1"
              style={{ strokeDashoffset: inView ? 0 : 1, transition: `stroke-dashoffset 0.5s ease ${0.6 + i * 0.2}s` }}
            />
          </g>
        );
      })}
      <g style={{ opacity: inView ? 1 : 0, transform: inView ? "none" : "translateY(-30px)", transition: "all 0.9s var(--ease-spring) 1.3s" }}>
        <Coin x={418} y={28} r={18} />
      </g>
      <Person x={210} y={104} i={1} s={0.9} />
    </svg>
  );
}
