import Link from "next/link";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { addrUrl, monadTestnet } from "@/lib/chain";
import { ADDR } from "@/lib/contracts";
import { FAUCET_URL } from "@/lib/errors";
import { Wordmark } from "./Logo";
import { MonadMarks } from "./MonadMarks";

const PRODUCT = [
  { href: "/hizmetler", label: "Hizmetler" },
  { href: "/nasil-calisir", label: "Nasıl çalışır" },
  { href: "/projeler", label: "Projeler" },
  { href: "/me", label: "Portföyüm" },
];

const NETWORK = [
  { href: FAUCET_URL, label: "Test MON al (faucet)" },
  { href: monadTestnet.blockExplorers.default.url, label: "MonadVision explorer" },
  { href: "https://docs.monad.xyz", label: "Monad dokümanları" },
];

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function Footer() {
  const contracts = [
    { label: "Proje fabrikası", addr: ADDR.factory },
  ];
  return (
    <footer className="relative isolate mt-12 px-4 pb-6">
      <div className="neu relative mx-auto max-w-6xl overflow-hidden px-6 pb-8 pt-12 md:px-12 md:pt-14">
        <MonadMarks spots={[{ top: "-20%", right: "-4%", size: 240, filled: true }, { top: "55%", right: "22%", size: 80, delay: 4 }]} />
        <div className="grid gap-12 md:grid-cols-[1.5fr_1fr_1fr_1fr] md:gap-10">
          <div>
            <Wordmark />
            <p className="mt-5 font-display text-[19px] font-bold leading-snug tracking-[-0.02em] text-ink">
              Sözlere değil, <span className="text-grad">ilerlemeye</span> fonla.
            </p>
            <p className="mt-3 max-w-xs text-[14px] leading-[1.65] text-muted">
              Aşama onaylı fonlama: para proje kasasında kilitli durur, onayla serbest kalır, proje durursa geri döner.
            </p>
            <Link
              href="/projeler"
              className="group mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-[linear-gradient(135deg,var(--color-indigo),var(--color-accent)_70%)] px-5 text-sm font-semibold text-white shadow-[var(--shadow-btn)] transition-[transform,filter] duration-150 hover:brightness-[1.06] active:scale-[0.97]"
            >
              Projeleri keşfet
              <ArrowUpRight className="size-4 transition-transform duration-200 ease-[var(--ease-spring)] group-hover:-translate-y-px group-hover:translate-x-px" strokeWidth={2.25} />
            </Link>
          </div>

          <Col title="Ürün">
            {PRODUCT.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={linkCls}>
                  {l.label}
                </Link>
              </li>
            ))}
          </Col>

          <Col title="Monad testnet">
            {NETWORK.map((l) => (
              <li key={l.href}>
                <a href={l.href} target="_blank" rel="noreferrer" className={`group ${linkCls}`}>
                  {l.label}
                  <ArrowUpRight className="size-3.5 text-faint transition-colors group-hover:text-accent" strokeWidth={2} />
                </a>
              </li>
            ))}
          </Col>

          <Col title="Kontratlar">
            {contracts.map((c) => (
              <li key={c.label}>
                <p className="text-[12px] font-medium text-muted">{c.label}</p>
                {c.addr ? (
                  <a href={addrUrl(c.addr)} target="_blank" rel="noreferrer" className="hit mt-1 inline-flex items-center gap-1 font-mono text-[13px] text-ink-2 transition-colors hover:text-accent-strong">
                    {short(c.addr)}
                    <ArrowUpRight className="size-3.5" strokeWidth={2} />
                  </a>
                ) : (
                  <p className="mt-1 text-[13px] text-faint">Tanımlı değil</p>
                )}
              </li>
            ))}
          </Col>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-line pt-6 text-[13px] text-muted md:flex-row md:items-center md:justify-between">
          <p className="max-w-2xl leading-relaxed">
            © 2026 MilestoneX · Monad Blitz Kayseri. Yalnızca Monad testnet. Proje hakları devredilemez testnet
            birimleridir; hisse, yatırım ya da getiri vaadi değildir.
          </p>
          <a
            href="#"
            className="group inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-full bg-raised px-4 font-semibold text-ink-2 shadow-[var(--shadow-soft)] transition-[box-shadow,color] hover:text-accent-strong active:shadow-[var(--shadow-press)] md:self-auto"
          >
            Başa dön
            <ArrowUp className="size-4 transition-transform duration-200 ease-[var(--ease-spring)] group-hover:-translate-y-0.5" strokeWidth={2.25} />
          </a>
        </div>
      </div>
    </footer>
  );
}

const linkCls =
  "hit inline-flex items-center gap-1 text-[14px] font-medium text-ink-2 transition-colors duration-150 hover:text-accent-strong";

function Col({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-ink">{title}</p>
      <ul className="mt-5 space-y-3.5">{children}</ul>
    </div>
  );
}
