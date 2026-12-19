import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "good" | "bad";

const VARIANTS: Record<Variant, string> = {
  primary:
    "text-white bg-[linear-gradient(135deg,var(--color-indigo),var(--color-accent)_70%)] shadow-[var(--shadow-btn)] hover:brightness-[1.06]",
  secondary:
    "text-ink bg-raised shadow-[var(--shadow-soft)] border border-white hover:text-accent-strong active:shadow-[var(--shadow-press)]",
  ghost: "text-ink-2 hover:bg-white/70 hover:text-ink",
  good: "text-white bg-good shadow-[0_10px_24px_-10px_rgb(18_160_107/0.6)] hover:brightness-[1.06]",
  bad: "text-bad bg-raised border border-bad/20 shadow-[var(--shadow-soft)] hover:bg-bad-soft",
};

/**
 * Buttons: min 44px tall at md (Fitts), snappy 150ms feedback, press scale.
 * `sm` keeps a 36px visual size but gets an invisible 10px hit margin (.hit).
 */
export function Button({
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" | "lg" }) {
  const sz =
    size === "sm" ? "hit h-9 px-4 text-[13px]" : size === "lg" ? "h-14 px-7 text-[15px]" : "h-11 px-5 text-sm";
  return (
    <button
      {...props}
      className={`inline-flex select-none items-center justify-center gap-2 rounded-full font-semibold tracking-[-0.005em] transition-[transform,filter,box-shadow,background-color,color] duration-150 ease-[var(--ease-snap)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 ${sz} ${VARIANTS[variant]} ${className}`}
    />
  );
}

type Tone = "neutral" | "accent" | "good" | "bad" | "warn";
const TONES: Record<Tone, string> = {
  neutral: "bg-sunken text-ink-2",
  accent: "bg-accent-soft text-accent-strong",
  good: "bg-good-soft text-good",
  bad: "bg-bad-soft text-bad",
  warn: "bg-warn-soft text-warn",
};

export function Badge({ tone = "neutral", children, className = "" }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

/** Small kicker above section titles, with a purple dot. */
export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-accent-strong">
      <span className="size-1.5 rounded-full bg-accent" aria-hidden />
      {children}
    </p>
  );
}

/** Round raised icon well, like the reference kit's icon buttons. */
export function IconWell({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`grid size-11 shrink-0 place-items-center rounded-2xl bg-raised text-accent shadow-[var(--shadow-soft)] ${className}`}
    >
      {children}
    </span>
  );
}
