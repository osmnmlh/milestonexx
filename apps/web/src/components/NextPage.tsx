import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "./Reveal";

/** Bottom-of-page hand-off to the next page, so separate pages still read as one story. */
export function NextPage({ href, kicker = "Sıradaki", title, text }: { href: string; kicker?: string; title: string; text: string }) {
  return (
    <Reveal className="py-16 md:py-20">
      <Link href={href} className="neu neu-hover group flex items-center justify-between gap-6 p-6 md:p-8">
        <div>
          <p className="text-[13px] font-semibold text-accent-strong">{kicker}</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-[-0.03em] md:text-[28px]">{title}</p>
          <p className="mt-2 max-w-lg text-[15px] leading-[1.65] text-muted">{text}</p>
        </div>
        <span className="grid size-14 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,var(--color-indigo),var(--color-accent)_70%)] text-white shadow-[var(--shadow-btn)] transition-transform duration-200 ease-[var(--ease-spring)] group-hover:translate-x-1">
          <ArrowRight className="size-5" strokeWidth={2.25} />
        </span>
      </Link>
    </Reveal>
  );
}
