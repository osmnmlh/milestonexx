"use client";
import Link from "next/link";
import { use } from "react";
import { formatUnits, isAddress, type Address } from "viem";
import { ArrowLeft, ArrowUpRight, Users } from "lucide-react";
import { addrUrl } from "@/lib/chain";
import { fmtAmount, pct, STATE_TR, UNIT } from "@/lib/labels";
import { useProject } from "@/components/project/useProject";
import { Milestones } from "@/components/project/Milestones";
import { ActionPanel } from "@/components/project/ActionPanel";
import { ReviewNotice } from "@/components/project/ReviewNotice";
import { RightsPanel } from "@/components/project/RightsPanel";
import { RiskBox } from "@/components/project/RiskBox";
import { Reveal } from "@/components/Reveal";
import { Badge } from "@/components/ui";
import { CountUp, Meter, Ring } from "@/components/charts";
import { MonadMarks } from "@/components/MonadMarks";
import { MON_DECIMALS } from "@/lib/contracts";

const toN = (v?: bigint) => (v === undefined ? undefined : Number(formatUnits(v, MON_DECIMALS)));

export default function ProjectPage({ params }: { params: Promise<{ escrow: string }> }) {
  const raw = use(params).escrow;
  if (!isAddress(raw)) {
    return <p className="py-24 text-center text-muted">Geçersiz proje adresi.</p>;
  }
  return <Project escrow={raw} />;
}

function Project({ escrow }: { escrow: Address }) {
  const data = useProject(escrow);
  const { p } = data;

  if (data.notFound) {
    return <p className="py-24 text-center text-muted">Bu adreste bir MilestoneX projesi bulunamadı (Monad Testnet).</p>;
  }

  const st = p.state !== undefined ? STATE_TR[p.state] : undefined;
  const inEscrow =
    p.funded !== undefined && p.released !== undefined ? p.funded - p.released - (p.refunded ?? 0n) : undefined;
  const progress = pct(p.funded, p.target);

  return (
    <div className="pb-10 pt-10 md:pt-12">
      <Link
        href="/projeler"
        className="hit group inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-4 transition-transform duration-300 group-hover:-translate-x-0.5" strokeWidth={1.75} />
        Projeler
      </Link>

      <header className="mt-6 animate-fade-up">
        <div className="flex flex-wrap items-center gap-2">
          {st && <Badge tone={st.tone}>{st.label}</Badge>}
          <Badge>
            <Users className="size-3.5" strokeWidth={2} /> {p.backers?.toString() ?? "…"} destekçi
          </Badge>
        </div>
        <h1 className="mt-5 font-display text-[clamp(40px,5.6vw,68px)] font-extrabold leading-[1.02] tracking-[-0.045em]">
          {p.name ?? <span className="text-faint">Yükleniyor…</span>}
        </h1>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
          <ExtLink href={addrUrl(escrow)}>Escrow kontratı</ExtLink>
          {p.rights && <ExtLink href={addrUrl(p.rights)}>Hak kontratı</ExtLink>}
          {p.founder && <ExtLink href={addrUrl(p.founder)}>Kurucu {p.founder.slice(0, 6)}…{p.founder.slice(-4)}</ExtLink>}
        </div>
      </header>

      {/* Summary: funding ring + figures that count up from zero */}
      <Reveal className="neu relative isolate mt-10 overflow-hidden p-6 md:p-10">
        <MonadMarks spots={[{ top: "-30%", right: "-6%", size: 220, filled: true }]} />
        <div className="grid items-center gap-8 md:grid-cols-[auto_1fr] md:gap-12">
          <Ring value={progress} size={180} sub="fonlandı" />
          <div>
            <dl className="grid gap-6 sm:grid-cols-3 sm:gap-8">
              <Figure label="Toplanan" value={toN(p.funded)} sub={`/ ${fmtAmount(p.target)} ${UNIT}`} />
              <Figure label="Kurucuya ödenen" value={toN(p.released)} tone="good" sub={UNIT} />
              <Figure label="Kasada kilitli" value={toN(inEscrow)} sub={UNIT} />
            </dl>
            <Meter value={progress} className="mt-8" />
            <div className="mt-2 flex justify-between text-xs text-muted tabular">
              <span>%0</span>
              <span>Hedef {fmtAmount(p.target)} {UNIT}</span>
            </div>
          </div>
        </div>
      </Reveal>

      {p.state === 2 && p.current !== undefined && <ReviewNotice escrow={escrow} phase={p.current} />}
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Reveal>
          <Milestones data={data} />
        </Reveal>
        <div className="space-y-6 lg:sticky lg:top-24">
          <Reveal delay={80}>
            <ActionPanel data={data} />
          </Reveal>
          <Reveal delay={140}>
            <RightsPanel data={data} />
          </Reveal>
          <Reveal delay={200}>
            <RiskBox />
          </Reveal>
        </div>
      </div>
    </div>
  );
}

function Figure({ label, value, sub, tone }: { label: string; value?: number; sub: string; tone?: "good" }) {
  return (
    <div>
      <dt className="text-[13px] font-medium text-muted">{label}</dt>
      <dd className="mt-2 font-display text-[32px] font-bold leading-none tracking-[-0.04em]">
        <span className={tone === "good" ? "text-good" : ""}>
          {value === undefined ? "…" : <CountUp value={value} decimals={value % 1 ? 2 : 0} />}
        </span>
      </dd>
      <p className="mt-2 text-[13px] text-muted">{sub}</p>
    </div>
  );
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="group inline-flex items-center gap-1 transition-colors hover:text-accent">
      {children}
      <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:-translate-y-px group-hover:translate-x-px" strokeWidth={2} />
    </a>
  );
}
