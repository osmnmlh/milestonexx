import type { ReactNode } from "react";
import { Reveal } from "./Reveal";
import { Eyebrow } from "./ui";

/** Section header: kicker, title revealed line by line through a mask, optional lede. */
export function SectionHead({
  eyebrow,
  lines,
  lede,
  center = false,
  level = 2,
}: {
  eyebrow: string;
  lines: ReactNode[];
  lede?: ReactNode;
  center?: boolean;
  level?: 1 | 2;
}) {
  const H = level === 1 ? "h1" : "h2";
  return (
    <Reveal className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <H className="mt-4 font-display text-[clamp(32px,4.4vw,52px)] font-bold leading-[1.08] tracking-[-0.035em] text-ink">
        {lines.map((l, i) => (
          <span key={i} className="block overflow-hidden pb-[0.06em]">
            <span className="mask-reveal block" style={{ "--reveal-delay": `${i * 110}ms` } as React.CSSProperties}>
              {l}
            </span>
          </span>
        ))}
      </H>
      {lede && <p className="mt-5 text-[17px] leading-[1.7] text-muted">{lede}</p>}
    </Reveal>
  );
}
