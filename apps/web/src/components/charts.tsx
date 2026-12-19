"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useInView } from "./Reveal";

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Tweens 0 → target once `active` is true, then follows target changes from the
 * current value. easeOutCubic, ~1.1s. Respects prefers-reduced-motion.
 */
export function useTween(target: number, active: boolean, ms = 1100) {
  const [v, setV] = useState(0);
  const cur = useRef(0);
  useEffect(() => {
    if (!active) return;
    if (reduced()) {
      cur.current = target;
      setV(target);
      return;
    }
    let raf = 0;
    const from = cur.current;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - t, 3);
      cur.current = from + (target - from) * e;
      setV(cur.current);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, active, ms]);
  return v;
}

/** Number that counts up from zero when it scrolls into view. */
export function CountUp({
  value,
  decimals = 0,
  suffix = "",
  className = "",
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const [ref, inView] = useInView<HTMLSpanElement>();
  const v = useTween(value, inView);
  return (
    <span ref={ref} className={`tabular ${className}`}>
      {v.toLocaleString("tr-TR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}

/**
 * Donut ring in an inset neumorphic well; the arc sweeps from 0 when in view.
 * `marks` draws thin ticks (e.g. a 50% threshold).
 */
export function Ring({
  value,
  size = 168,
  stroke = 14,
  label,
  sub,
  marks = [],
}: {
  value: number; // 0..100
  size?: number;
  stroke?: number;
  label?: React.ReactNode;
  sub?: React.ReactNode;
  marks?: number[];
}) {
  const id = useId().replace(/:/g, "");
  const [ref, inView] = useInView<HTMLDivElement>();
  const v = useTween(Math.max(0, Math.min(100, value)), inView);
  const r = (size - stroke) / 2 - 6;
  const c = 2 * Math.PI * r;
  const cx = size / 2;
  return (
    <div ref={ref} className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <div className="well absolute inset-0 rounded-full" />
      <div
        className="absolute rounded-full bg-raised shadow-[var(--shadow-soft)]"
        style={{ inset: stroke + Math.round(size * 0.05) }}
        aria-hidden
      />
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <defs>
          <linearGradient id={`rg-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#4f6bff" />
            <stop offset="1" stopColor="#6e54ff" />
          </linearGradient>
        </defs>
        <circle
          cx={cx}
          cy={cx}
          r={r}
          fill="none"
          stroke={`url(#rg-${id})`}
          strokeWidth={stroke - 4}
          strokeLinecap="round"
          strokeDasharray={`${(v / 100) * c} ${c}`}
          opacity={v > 0.2 ? 1 : 0}
        />
        {marks.map((m) => {
          const a = (m / 100) * 2 * Math.PI;
          const x1 = cx + (r - stroke / 2) * Math.cos(a);
          const y1 = cx + (r - stroke / 2) * Math.sin(a);
          const x2 = cx + (r + stroke / 2) * Math.cos(a);
          const y2 = cx + (r + stroke / 2) * Math.sin(a);
          return <line key={m} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#1b1d34" strokeOpacity="0.35" strokeWidth="1.5" />;
        })}
      </svg>
      <div className="relative text-center">
        <p className="font-display font-bold leading-none tracking-[-0.03em] text-ink tabular" style={{ fontSize: Math.max(12, Math.round(size * 0.165)) }}>
          {label ?? `${Math.round(v)}%`}
        </p>
        {sub && <p className="mt-1.5 text-[11px] font-medium text-muted">{sub}</p>}
      </div>
    </div>
  );
}

/** Horizontal progress bar inside an inset track; fills from 0 when in view. */
export function Meter({
  value,
  tone = "accent",
  height = 10,
  className = "",
  mark,
}: {
  value: number; // 0..100
  tone?: "accent" | "good" | "bad" | "muted";
  height?: number;
  className?: string;
  mark?: number;
}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const v = useTween(Math.max(0, Math.min(100, value)), inView);
  const fill =
    tone === "good"
      ? "bg-good"
      : tone === "bad"
        ? "bg-bad"
        : tone === "muted"
          ? "bg-faint"
          : "bg-[linear-gradient(90deg,var(--color-indigo),var(--color-accent))]";
  return (
    <div ref={ref} className={`well relative overflow-hidden rounded-full ${className}`} style={{ height }}>
      <div className={`h-full rounded-full ${fill}`} style={{ width: `${v}%` }} />
      {mark !== undefined && (
        <span className="absolute inset-y-0 w-px bg-ink/30" style={{ left: `${mark}%` }} aria-hidden />
      )}
    </div>
  );
}

/**
 * Smooth area sparkline. Draws itself (stroke-dashoffset) when in view.
 * `points` are raw values; scaled to the box.
 */
export function Sparkline({
  points,
  width = 280,
  height = 72,
  className = "",
}: {
  points: number[];
  width?: number;
  height?: number;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const [ref, inView] = useInView<SVGSVGElement>();
  const pts = points.length >= 2 ? points : [0, points[0] ?? 0];
  const max = Math.max(...pts, 1);
  const min = Math.min(...pts, 0);
  const pad = 6;
  const xy = pts.map((p, i) => [
    pad + (i / (pts.length - 1)) * (width - pad * 2),
    height - pad - ((p - min) / (max - min || 1)) * (height - pad * 2),
  ]);
  let d = `M${xy[0][0]},${xy[0][1]}`;
  for (let i = 1; i < xy.length; i++) {
    const [x0, y0] = xy[i - 1];
    const [x1, y1] = xy[i];
    const mx = (x0 + x1) / 2;
    d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
  }
  const area = `${d} L${xy[xy.length - 1][0]},${height} L${xy[0][0]},${height} Z`;
  const last = xy[xy.length - 1];
  return (
    <svg ref={ref} viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden>
      <defs>
        <linearGradient id={`sa-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6e54ff" stopOpacity="0.18" />
          <stop offset="1" stopColor="#6e54ff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`sl-${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#4f6bff" />
          <stop offset="1" stopColor="#6e54ff" />
        </linearGradient>
      </defs>
      <path
        d={area}
        fill={`url(#sa-${id})`}
        style={{ opacity: inView ? 1 : 0, transition: "opacity 0.9s var(--ease-soft) 0.5s" }}
      />
      <path
        d={d}
        fill="none"
        stroke={`url(#sl-${id})`}
        strokeWidth="2.5"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1"
        style={{ strokeDashoffset: inView ? 0 : 1, transition: "stroke-dashoffset 1.3s var(--ease-soft)" }}
      />
      <circle
        cx={last[0]}
        cy={last[1]}
        r="4.5"
        fill="#fff"
        stroke="#6e54ff"
        strokeWidth="2.5"
        style={{ opacity: inView ? 1 : 0, transition: "opacity 0.3s ease 1.2s" }}
      />
    </svg>
  );
}

/** Vertical bars inside an inset well; each grows from zero, staggered. */
export function Bars({ values, labels, className = "" }: { values: number[]; labels?: string[]; className?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  const max = Math.max(...values, 1);
  return (
    <div ref={ref} className={`flex items-end justify-around gap-4 ${className}`}>
      {values.map((v, i) => (
        <div key={i} className="flex h-full w-24 min-w-0 flex-col items-center justify-end" title={labels?.[i]}>
          <div className="well relative w-10 flex-1 overflow-hidden rounded-[10px]">
            <div
              className="absolute inset-x-0 bottom-0 rounded-[10px] bg-[linear-gradient(180deg,var(--color-accent),var(--color-indigo))] transition-[height] duration-[1100ms] ease-[var(--ease-soft)]"
              style={{ height: inView ? `${Math.max(4, (v / max) * 100)}%` : "0%", transitionDelay: `${150 + i * 90}ms` }}
            />
          </div>
          {labels && <p className="mt-2 w-full truncate text-center text-[11px] font-medium text-muted">{labels[i]}</p>}
        </div>
      ))}
    </div>
  );
}
