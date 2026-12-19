import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MonadMarks } from "../MonadMarks";
import { VaultCard } from "./VaultCard";

export function Hero() {
  return (
    <section className="relative isolate flex min-h-[min(calc(100svh-72px),820px)] items-center pb-16 pt-12 md:pb-20">
      <MonadMarks
        spots={[
          { top: "70%", left: "-7%", size: 160, rotate: 8 },
          { top: "62%", left: "38%", size: 72, filled: true, delay: 3 },
          { top: "-2%", right: "-4%", size: 260, filled: true, delay: 1.5, rotate: -6 },
          { top: "78%", right: "6%", size: 110, delay: 5 },
        ]}
      />
      <div className="grid w-full items-center gap-16 lg:grid-cols-[1.1fr_1fr] lg:gap-20">
        <div>
          <h1
            lang="en"
            className="animate-fade-up font-display text-[clamp(56px,8.4vw,104px)] font-extrabold leading-[0.95] tracking-[-0.055em] text-ink"
            style={{ animationDelay: "80ms" }}
          >
            Milestone<span className="text-grad">X</span>
          </h1>
          <p
            className="mt-6 animate-fade-up font-display text-[clamp(22px,2.4vw,30px)] font-semibold leading-[1.25] tracking-[-0.025em] text-ink-2"
            style={{ animationDelay: "160ms" }}
          >
            Sözlere değil, <span className="text-grad">ilerlemeye</span> fonla.
          </p>
          <p className="mt-6 max-w-xl animate-fade-up text-[17px] leading-[1.7] text-muted" style={{ animationDelay: "220ms" }}>
            Para, proje başına ayrı bir kasada kilitli durur. Her aşama onaylandığında ödeme ve proje hakları aynı
            işlemde serbest kalır. Proje durursa harcanmamış kısım destekçiye döner.
          </p>
          <div className="mt-10 flex animate-fade-up flex-wrap items-center gap-x-8 gap-y-4" style={{ animationDelay: "300ms" }}>
            <Link
              href="/projeler"
              className="group inline-flex h-14 items-center gap-2.5 rounded-full bg-[linear-gradient(135deg,var(--color-indigo),var(--color-accent)_70%)] pl-7 pr-2 text-[15px] font-semibold text-white shadow-[var(--shadow-btn)] transition-[transform,filter] duration-150 ease-[var(--ease-snap)] hover:brightness-[1.06] active:scale-[0.97]"
            >
              Projeleri keşfet
              <span className="grid size-10 place-items-center rounded-full bg-white/20 transition-transform duration-200 ease-[var(--ease-spring)] group-hover:translate-x-0.5">
                <ArrowRight className="size-[18px]" strokeWidth={2.25} />
              </span>
            </Link>
            <Link
              href="/nasil-calisir"
              className="hit group inline-flex items-center gap-1.5 text-[15px] font-semibold text-ink-2 transition-colors hover:text-accent-strong"
            >
              Nasıl çalışır
              <ArrowRight className="size-4 transition-transform duration-200 ease-[var(--ease-spring)] group-hover:translate-x-0.5" strokeWidth={2.25} />
            </Link>
          </div>
        </div>
        <div className="animate-fade-up" style={{ animationDelay: "260ms" }}>
          <VaultCard />
        </div>
      </div>
    </section>
  );
}
