"use client";
import Link from "next/link";
import type { Abi } from "viem";
import { useConnect } from "wagmi";
import { ArrowUpRight, Gavel, RotateCcw, Wallet } from "lucide-react";
import { MilestoneEscrowAbi } from "@/lib/contracts";
import { fmtAmount, fmtUnits, STATE_TR, UNIT } from "@/lib/labels";
import { useTx } from "@/lib/tx";
import { useDirectory, usePositions } from "@/lib/useDirectory";
import { Reveal } from "@/components/Reveal";
import { Badge, Button, Eyebrow } from "@/components/ui";

export default function Portfolio() {
  const dir = useDirectory();
  const { address, positions, refetch } = usePositions(dir.items);
  const { connect, connectors } = useConnect();
  const tx = useTx();

  const backed = positions.filter((x) => (x.contribution ?? 0n) > 0n);
  const founded = positions.filter((x) => x.isFounder);
  const totalIn = backed.reduce((a, x) => a + (x.contribution ?? 0n), 0n);
  const totalRefundable = backed.reduce((a, x) => a + (x.project.state === 4 ? (x.refundable ?? 0n) : 0n), 0n);
  const pendingVotes = backed.filter((x) => x.project.state === 2 && !x.voted).length;
  const withRights = positions.filter((x) => (x.rights ?? 0n) > 0n).length;

  async function claim(escrow: `0x${string}`) {
    if (!address) return;
    try {
      await tx.send({ address: escrow, abi: MilestoneEscrowAbi as Abi, functionName: "claimRefund", account: address, label: "İade" });
    } finally {
      await Promise.all([refetch(), dir.refetch()]);
    }
  }

  return (
    <div className="pb-10 pt-12 md:pt-16">
      <div className="animate-fade-up">
        <Eyebrow>Portföyüm</Eyebrow>
        <h1 className="mt-4 font-display text-[clamp(40px,5.6vw,68px)] font-extrabold leading-[1.02] tracking-[-0.045em]">
          Desteklediğin <span className="text-grad">projeler</span>
        </h1>
        <p className="mt-5 max-w-xl text-[17px] leading-[1.7] text-muted">Katkıların, hak birimlerin ve iade edilebilir tutarların; hepsi zincirden.</p>
      </div>

      {!address ? (
        <Reveal className="mt-10">
          <div className="neu flex flex-col items-center px-6 py-16 text-center">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-raised text-accent shadow-[var(--shadow-soft)]">
              <Wallet className="size-6" strokeWidth={1.6} />
            </span>
            <p className="mt-4 font-medium">Portföyünü görmek için cüzdan bağla</p>
            <Button className="mt-5" onClick={() => connect({ connector: connectors[0] })}>
              Cüzdan bağla
            </Button>
          </div>
        </Reveal>
      ) : (
        <>
          <Reveal className="mt-10">
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
              <Tile label={`Toplam katkı (${UNIT})`} value={fmtAmount(totalIn)} />
              <Tile label="Hak birimi olan proje" value={String(withRights)} />
              <Tile label="Karar bekleyen aşama" value={String(pendingVotes)} tone={pendingVotes ? "warn" : undefined} />
              <Tile label={`İade edilebilir (${UNIT})`} value={fmtAmount(totalRefundable)} tone={totalRefundable ? "good" : undefined} />
            </dl>
          </Reveal>

          <Reveal className="mt-8">
            <div className="neu overflow-hidden px-6 md:px-8">
              <div className="hidden grid-cols-[1.6fr_1fr_1fr_1fr_1.2fr] gap-4 border-b border-line py-5 text-[12px] font-semibold text-muted md:grid">
                <span>Proje</span>
                <span className="text-right">Katkın</span>
                <span className="text-right">Hak birimin</span>
                <span className="text-right">İade edilebilir</span>
                <span className="text-right">Hızlı işlem</span>
              </div>
              {backed.length === 0 ? (
                <p className="py-12 text-sm text-muted">
                  Henüz bir projeyi desteklemedin.{" "}
                  <Link href="/projeler" className="font-medium text-accent hover:text-accent-strong">
                    Projelere göz at
                  </Link>
                </p>
              ) : (
                <ul>
                  {backed.map((x) => {
                    const st = x.project.state !== undefined ? STATE_TR[x.project.state] : undefined;
                    const refundable = x.refundable ?? 0n;
                    return (
                      <li
                        key={x.project.address}
                        className="grid grid-cols-2 items-center gap-x-4 gap-y-2 border-b border-line py-5 transition-colors last:border-b-0 md:grid-cols-[1.6fr_1fr_1fr_1fr_1.2fr]"
                      >
                        <Link href={`/p/${x.project.address}`} className="group col-span-2 md:col-span-1">
                          <p className="flex items-center gap-1 font-medium">
                            {x.project.name ?? "…"}
                            <ArrowUpRight className="size-4 text-faint transition-all group-hover:text-accent" strokeWidth={1.75} />
                          </p>
                          {st && <Badge tone={st.tone} className="mt-1">{st.label}</Badge>}
                        </Link>
                        <Num label="Katkın" value={`${fmtAmount(x.contribution)} ${UNIT}`} />
                        <Num label="Hak birimin" value={fmtUnits(x.rights)} />
                        <Num label="İade edilebilir" value={refundable ? `${fmtAmount(refundable)} ${UNIT}` : x.hasRefunded ? "Alındı" : "—"} />
                        <div className="col-span-2 flex justify-end md:col-span-1">
                          {refundable > 0n ? (
                            <Button size="sm" disabled={tx.pending} onClick={() => claim(x.project.address)}>
                              <RotateCcw className="size-3.5" strokeWidth={2} /> İademi al
                            </Button>
                          ) : x.project.state === 2 && !x.voted ? (
                            <Link href={`/p/${x.project.address}`}>
                              <Button size="sm" variant="secondary">
                                <Gavel className="size-3.5" strokeWidth={2} /> Karar ver
                              </Button>
                            </Link>
                          ) : (
                            <Link href={`/p/${x.project.address}`}>
                              <Button size="sm" variant="ghost">Görüntüle</Button>
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </Reveal>

          {founded.length > 0 && (
            <Reveal className="mt-10">
              <h2 className="font-display text-xl font-bold tracking-[-0.02em]">Kurucusu olduğun projeler</h2>
              <ul className="mt-4 grid gap-4 md:grid-cols-2">
                {founded.map((x) => (
                  <li key={x.project.address}>
                    <Link href={`/p/${x.project.address}`} className="neu-soft neu-hover group flex items-center justify-between p-6">
                      <div>
                        <p className="font-medium">{x.project.name}</p>
                        <p className="mt-1 text-[13px] text-muted">
                          {fmtAmount(x.project.released)} {UNIT} aldın · {fmtUnits(x.rights)} hak
                        </p>
                      </div>
                      <ArrowUpRight className="size-5 text-faint transition-all group-hover:text-accent" strokeWidth={1.75} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
        </>
      )}
    </div>
  );
}

function Tile({ label, value, tone }: { label: string; value: string; tone?: "good" | "warn" }) {
  return (
    <div className="neu-soft p-5 md:p-6">
      <dt className="text-[13px] font-medium text-muted">{label}</dt>
      <dd className={`mt-3 font-display text-3xl font-bold tabular-nums tracking-[-0.03em] ${tone === "good" ? "text-good" : tone === "warn" ? "text-warn" : ""}`}>
        {value}
      </dd>
    </div>
  );
}

function Num({ label, value }: { label: string; value: string }) {
  return (
    <div className="md:text-right">
      <p className="text-[11px] text-muted md:hidden">{label}</p>
      <p className="text-sm tabular-nums">{value}</p>
    </div>
  );
}
