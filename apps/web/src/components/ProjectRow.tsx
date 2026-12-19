import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { fmtAmount, pct, STATE_TR, UNIT } from "@/lib/labels";
import type { ProjectSummary } from "@/lib/useDirectory";
import { Ring } from "./charts";
import { Badge } from "./ui";

/** One project as a raised row: funding ring, name + status, amount, arrow. */
export function ProjectRow({ p }: { p: ProjectSummary; index: number }) {
  const st = p.state !== undefined ? STATE_TR[p.state] : undefined;
  const progress = pct(p.funded, p.target);
  const step =
    p.state === 3
      ? "Tüm aşamalar bitti"
      : p.count !== undefined && p.current !== undefined
        ? `Aşama ${Math.min(Number(p.current) + 1, Number(p.count))}/${p.count}`
        : "…";
  return (
    <Link
      href={`/p/${p.address}`}
      className="neu-soft neu-hover group grid grid-cols-[auto_1fr_auto] items-center gap-x-6 gap-y-4 p-5 md:grid-cols-[auto_1.4fr_1fr_48px] md:gap-x-10 md:p-6"
    >
      <Ring value={progress} size={76} stroke={9} label={<span className="text-[15px]">%{Math.round(progress)}</span>} />
      <div className="min-w-0">
        <h3 className="truncate font-display text-xl font-bold tracking-[-0.02em] md:text-[22px]">{p.name ?? "…"}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <Badge tone={st?.tone}>{st?.label ?? "…"}</Badge>
          <span>{p.backers?.toString() ?? "…"} destekçi</span>
          <span aria-hidden>·</span>
          <span>{step}</span>
        </div>
      </div>
      <span className="grid size-11 place-items-center rounded-full bg-raised text-faint shadow-[var(--shadow-soft)] transition-colors duration-200 group-hover:bg-accent group-hover:text-white md:order-last">
        <ArrowUpRight className="size-5 transition-transform duration-200 ease-[var(--ease-spring)] group-hover:-translate-y-0.5 group-hover:translate-x-0.5" strokeWidth={2} />
      </span>
      <div className="col-span-3 md:col-span-1 md:text-right">
        <p className="text-[12px] font-medium text-muted">Toplanan</p>
        <p className="mt-0.5 font-display text-lg font-bold tabular">
          {fmtAmount(p.funded)} <span className="font-medium text-muted">/ {fmtAmount(p.target)} {UNIT}</span>
        </p>
      </div>
    </Link>
  );
}
