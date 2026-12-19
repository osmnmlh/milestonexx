"use client";
import { formatUnits } from "viem";
import { Lock, Send, Users } from "lucide-react";
import { MON_DECIMALS } from "@/lib/contracts";
import { pct, UNIT } from "@/lib/labels";
import { useDirectory } from "@/lib/useDirectory";
import { Bars, CountUp, Ring } from "../charts";
import { IconWell } from "../ui";

const n = (v: bigint) => Number(formatUnits(v, MON_DECIMALS));

/** Above-the-fold summary of every campaign, read live from the factory. */
export function VaultCard() {
  const { items, configured } = useDirectory();
  const funded = items.reduce((a, p) => a + (p.funded ?? 0n), 0n);
  const target = items.reduce((a, p) => a + (p.target ?? 0n), 0n);
  const released = items.reduce((a, p) => a + (p.released ?? 0n), 0n);
  const refunded = items.reduce((a, p) => a + (p.refunded ?? 0n), 0n);
  const locked = funded - released - refunded;
  const backers = items.reduce((a, p) => a + Number(p.backers ?? 0n), 0);
  const series = items.map((p) => n(p.funded ?? 0n));

  return (
    <div className="neu p-6 md:p-8">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[13px] font-semibold text-muted">Tüm kasalar</p>
          <p className="mt-1 font-display text-lg font-bold tracking-[-0.02em]">Zincirden canlı özet</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-good-soft px-2.5 py-1 text-xs font-semibold text-good">
          <span className="size-1.5 animate-pulse rounded-full bg-good" /> Canlı
        </span>
      </div>

      <div className="mt-8 flex flex-col items-center gap-8 sm:flex-row">
        <Ring value={pct(funded, target)} sub="hedefe ulaştı" />
        <dl className="grid w-full flex-1 gap-5">
          <Stat icon={<Lock className="size-[18px]" strokeWidth={2} />} label="Kasada kilitli">
            <CountUp value={n(locked < 0n ? 0n : locked)} /> <span className="text-sm font-medium text-muted">{UNIT}</span>
          </Stat>
          <Stat icon={<Send className="size-[18px]" strokeWidth={2} />} label="Kurucuya ödenen">
            <CountUp value={n(released)} /> <span className="text-sm font-medium text-muted">{UNIT}</span>
          </Stat>
          <Stat icon={<Users className="size-[18px]" strokeWidth={2} />} label="Destekçi kaydı">
            <CountUp value={backers} />
          </Stat>
        </dl>
      </div>

      <div className="mt-8 rounded-[var(--radius-inner)] bg-surface px-5 pb-4 pt-4">
        <div className="flex items-baseline justify-between text-[12px] font-medium text-muted">
          <span>Proje başına toplanan</span>
          <span className="tabular">{items.length} proje</span>
        </div>
        {configured && series.length > 0 ? (
          <Bars values={series.slice(0, 8)} labels={items.slice(0, 8).map((p) => p.name ?? "…")} className="mt-3 h-[96px]" />
        ) : (
          <p className="py-6 text-center text-[13px] text-faint">
            {configured ? "Henüz proje yok" : "Kontrat adresi tanımlanınca veriler burada görünür"}
          </p>
        )}
      </div>
    </div>
  );
}

function Stat({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4">
      <IconWell className="size-10 rounded-xl">{icon}</IconWell>
      <div>
        <dt className="text-[12px] font-medium text-muted">{label}</dt>
        <dd className="font-display text-xl font-bold tracking-[-0.02em] text-ink">{children}</dd>
      </div>
    </div>
  );
}
