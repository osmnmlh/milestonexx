"use client";
import { Layers } from "lucide-react";
import { fmtUnits, pct } from "@/lib/labels";
import type { ProjectData } from "./useProject";
import { Meter } from "../charts";
import { IconWell } from "../ui";


export function RightsPanel({ data }: { data: ProjectData }) {
  const { rights, user, p } = data;
  const vested = pct(p.released, p.target);
  return (
    <div className="neu p-6 md:p-8">
      <div className="flex items-center gap-3">
        <IconWell className="size-10 rounded-xl"><Layers className="size-[18px]" strokeWidth={1.9} /></IconWell>
        <p className="font-display text-lg font-bold tracking-[-0.02em]">Proje hakları</p>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Cell label="Senin kazanılmış hakkın" value={user.address ? fmtUnits(user.rights) : "—"} strong />
        <Cell label="Anlaşmadaki toplam hakkın" value={user.agreement ? fmtUnits(user.agreement.units) : "—"} />
        <Cell label="Kurucuda kalan" value={fmtUnits(rights.founderRights)} />
        <Cell label="Toplam birim" value="10.000 (%100)" />
      </div>
      <div className="mt-5">
        <div className="flex justify-between text-xs text-muted">
          <span>Ödenen para = kazanılan haklar</span>
          <span className="tabular-nums">%{vested.toFixed(0)}</span>
        </div>
        <Meter value={vested} height={8} className="mt-2" />
      </div>
      <p className="mt-4 text-[13px] leading-relaxed text-muted">
        <b className="font-medium text-ink-2">Haklar paranın peşinden gider.</b> Anlaşmada kabul edilen hak, yatırımcının
        onaylanan payı kurucuya ödendikçe aynı işlemde kazanılır. Haklar devredilemeyen test birimidir, hisse değildir.
      </p>
    </div>
  );
}

function Cell({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="well rounded-2xl p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 truncate font-display tabular-nums tracking-[-0.02em] ${strong ? "text-xl font-medium text-ink" : "text-base text-ink-2"}`}>
        {value}
      </p>
    </div>
  );
}
