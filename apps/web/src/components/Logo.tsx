/** MilestoneX mark: three ascending steps (milestones) on a soft purple tile. */
export function LogoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <defs>
        <linearGradient id="mx-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f6bff" />
          <stop offset="1" stopColor="#6e54ff" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="10" fill="url(#mx-tile)" />
      <rect x="7.5" y="18.5" width="4.5" height="6" rx="1.5" fill="#fff" opacity="0.55" />
      <rect x="13.75" y="13.5" width="4.5" height="11" rx="1.5" fill="#fff" opacity="0.8" />
      <rect x="20" y="8" width="4.5" height="16.5" rx="1.5" fill="#fff" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span lang="en" className="font-display text-[19px] font-extrabold leading-none tracking-[-0.03em] text-ink">
        Milestone<span className="text-accent">X</span>
      </span>
    </span>
  );
}
