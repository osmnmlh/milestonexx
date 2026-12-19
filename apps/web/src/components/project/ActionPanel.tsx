"use client";
import { useCallback, useState } from "react";
import { isAddress, keccak256, parseEther, stringToHex, toHex, type Abi, type Address } from "viem";
import { useAccount, useConnect, useReadContract } from "wagmi";
import {
  Ban,
  CircleCheck,
  CircleDollarSign,
  FileUp,
  Gavel,
  Handshake,
  PartyPopper,
  RotateCcw,
  Send,
  ThumbsDown,
  ThumbsUp,
  Wallet,
} from "lucide-react";
import { MilestoneEscrowAbi } from "@/lib/contracts";
import { fmtAmount, fmtUnits, UNIT } from "@/lib/labels";
import { useTx } from "@/lib/tx";
import { fmtCountdown, useNow } from "@/lib/useNow";
import { Sheet } from "../Sheet";
import { Button } from "../ui";
import type { ProjectData } from "./useProject";

const STATE = { Funding: 0, Active: 1, Review: 2, Completed: 3, Cancelled: 4 } as const;
const ZERO = "0x0000000000000000000000000000000000000000" as const;
const REASONS = ["Eksik teslim", "Hedef değişti", "Kanıt yetersiz"] as const;
const field =
  "well mt-2 h-12 w-full rounded-[14px] px-4 text-sm outline-none ring-accent/40 transition-shadow focus:ring-2";

/** Split a total across phases in proportion to the phase targets (illustrative, D43); remainder to the last. */
function split(total: bigint, targets: bigint[]) {
  const sum = targets.reduce((a, b) => a + b, 0n);
  if (!sum || !targets.length) return [];
  const parts = targets.map((t) => (total * t) / sum);
  parts[parts.length - 1] += total - parts.reduce((a, b) => a + b, 0n);
  return parts;
}

export function ActionPanel({ data }: { data: ProjectData }) {
  const { isConnected } = useAccount();
  const { connect, connectors } = useConnect();
  const { p, user, milestones, escrow, refetchAll } = data;
  const tx = useTx();
  const now = useNow();
  const [amount, setAmount] = useState("0.01");
  const [share, setShare] = useState("1");
  const [proof, setProof] = useState("");
  const [reason, setReason] = useState<string>(REASONS[0]);
  const [lookup, setLookup] = useState("");
  const [sheet, setSheet] = useState(false);
  const [pulse, setPulse] = useState(0);
  const closeSheet = useCallback(() => setSheet(false), []);

  const i = p.current ?? 0n;
  const cur = milestones?.[Number(i)];
  const a = user.agreement;

  async function run(label: string, functionName: string, args?: readonly unknown[], value?: bigint) {
    if (!user.address) return;
    try {
      await tx.send({ address: escrow, abi: MilestoneEscrowAbi as Abi, functionName, args, value, account: user.address, label });
      setPulse((n) => n + 1);
      setTimeout(() => setPulse(0), 1900);
    } finally {
      await refetchAll();
    }
  }

  // ---------- derived ----------
  let total: bigint | undefined;
  try {
    total = amount ? parseEther(amount) : undefined;
  } catch {
    total = undefined;
  }
  const units = /^\d+(\.\d{1,2})?$/.test(share) ? BigInt(Math.round(Number(share) * 100)) : undefined;
  const parts = total && milestones ? split(total, milestones.map((m) => m.amount)) : [];
  const offerValid = !!total && total > 0n && units !== undefined && units <= 10000n && parts.length > 0;
  const fundingOpen = p.fundingDeadline !== undefined && now < Number(p.fundingDeadline);
  const submitExpired = !!cur && now > Number(cur.submitDeadline);
  const reviewOpen = !!cur && p.state === STATE.Review && now < Number(cur.reviewEnd);
  const eligible = !!a && a.funded && !a.exited && a.next === i;
  const proofValid = /^https:\/\/\S+\.\S+/.test(proof.trim());
  const proofHash = proofValid ? keccak256(toHex(proof.trim())) : undefined;
  const payable = (milestones ?? [])
    .map((m, k) => ({ k, m }))
    .filter(({ k, m }) => user.approvedPhases[k] && !user.settledPhases[k] && m.approved >= m.minimum);
  const refundable = user.refundable ?? 0n;

  // Founder: look up an investor's offer by address (no event indexer in the MVP).
  const who = (isAddress(lookup) ? lookup : ZERO) as Address;
  const look = useReadContract({
    address: escrow,
    abi: MilestoneEscrowAbi,
    functionName: "agreements",
    args: [who],
    query: { enabled: user.isFounder && who !== ZERO, refetchInterval: 3000 },
  });
  const la = look.data as readonly [`0x${string}`, bigint, bigint, bigint, bigint, bigint, number, boolean, boolean, boolean] | undefined;
  const lookOffered = !!la && la[1] > 0n;

  // ---------- render ----------
  let body: React.ReactNode;

  if (!isConnected) {
    body = (
      <Hint icon={<Wallet />} title="İşlem yapmak için cüzdan bağla" text="Teklif, fonlama, onay ve iade için Monad Testnet cüzdanı gerekir.">
        <Button className="mt-4 w-full" onClick={() => connect({ connector: connectors[0] })}>
          Cüzdan bağla
        </Button>
      </Hint>
    );
  } else if (p.state === STATE.Funding) {
    body = user.isFounder ? (
      <div>
        <Title icon={<Handshake />}>Yatırım tekliflerini kabul et</Title>
        <p className="mt-2 text-[13px] leading-[1.6] text-muted">
          Yatırımcı adresini gir; teklif koşullarını gör ve kabul et. Kabul edilen hak, sonraki tekliflerle seyreltilemez.
        </p>
        <input className={field} placeholder="0x… yatırımcı adresi" value={lookup} onChange={(x) => setLookup(x.target.value.trim())} />
        {lookOffered && la && (
          <div className="mt-3 rounded-2xl bg-raised p-4 text-[13px] shadow-[var(--shadow-soft)]">
            <p>
              <b className="tabular-nums">{fmtAmount(la[1])} {UNIT}</b> · {fmtUnits(BigInt(la[6]))} hak ·{" "}
              {la[8] ? "Fonlandı" : la[7] ? "Kabul edildi, fon bekleniyor" : "Kabul bekliyor"}
            </p>
            {!la[7] && now < Number(la[5]) && (
              <Button className="mt-3 w-full" disabled={tx.pending} onClick={() => run("Teklif kabulü", "accept", [who, la[0]])}>
                Koşulları kabul et
              </Button>
            )}
          </div>
        )}
        {(p.funded ?? 0n) > 0n && (
          <Button variant="secondary" className="mt-4 w-full" disabled={tx.pending} onClick={() => run("Çalışmayı başlat", "start")}>
            Fonlamayı kapat ve çalışmayı başlat
          </Button>
        )}
      </div>
    ) : !a ? (
      fundingOpen ? (
        <div>
          <Title icon={<Send />}>Yatırım teklifi ver</Title>
          <p className="mt-2 text-[13px] leading-[1.6] text-muted">
            Tutarı ve istediğin hak payını öner. Kurucu kabul edince tam tutarı yatırırsın. Teklif{" "}
            {fmtCountdown(Number(p.fundingDeadline) - now)} içinde geçerli.
          </p>
          <Button size="lg" className="mt-5 w-full" disabled={tx.pending} onClick={() => setSheet(true)}>
            <Send className="size-5" strokeWidth={1.75} /> Teklif ver
          </Button>
          <Sheet open={sheet} onClose={closeSheet} title="Yatırım teklifi">
            <p className="text-sm text-muted">
              {p.name} · bakiyen <b className="tabular-nums text-ink">{fmtAmount(user.monBalance)} {UNIT}</b>
            </p>
            <label className="mt-5 block text-[13px] font-medium text-muted">
              Toplam tutar ({UNIT})
              <input inputMode="decimal" className={field} value={amount} onChange={(x) => setAmount(x.target.value.replace(",", "."))} />
            </label>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {["0.01", "0.05", "0.1"].map((v) => (
                <button
                  key={v}
                  onClick={() => setAmount(v)}
                  className={`h-11 rounded-[14px] text-sm font-semibold tabular-nums transition-[box-shadow,color,background-color] duration-150 active:scale-[0.97] ${
                    amount === v ? "bg-accent-soft text-accent-strong shadow-[var(--shadow-press)]" : "bg-raised text-ink-2 shadow-[var(--shadow-soft)] hover:text-accent-strong"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            <label className="mt-4 block text-[13px] font-medium text-muted">
              İstenen proje hakkı (%)
              <input inputMode="decimal" className={field} value={share} onChange={(x) => setShare(x.target.value.replace(",", "."))} />
            </label>
            {parts.length > 0 && (
              <p className="mt-3 text-xs leading-[1.6] text-muted">
                Aşamalara dağılım (aşama hedeflerine göre öneri):{" "}
                {parts.map((x, k) => `A${k + 1} ${fmtAmount(x)}`).join(" · ")} {UNIT}. Hedefler tavan değil; fazlası kabul edilir.
              </p>
            )}
            <div className="mt-6 flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={closeSheet}>
                Vazgeç
              </Button>
              <Button
                className="flex-[2]"
                disabled={tx.pending || !offerValid}
                onClick={async () => {
                  await run("Teklif", "offer", [parts, Number(units), p.fundingDeadline]);
                  setSheet(false);
                }}
              >
                {tx.pending ? "İşlem sürüyor…" : "Teklifi gönder"}
              </Button>
            </div>
          </Sheet>
        </div>
      ) : (
        <Hint icon={<CircleDollarSign />} title="Fonlama kapandı" text="Bu proje yeni teklif kabul etmiyor." />
      )
    ) : !a.accepted ? (
      <Hint
        icon={<Handshake />}
        title="Teklifin kurucu onayı bekliyor"
        text={`${fmtAmount(a.total)} ${UNIT} · ${fmtUnits(a.units)} hak. Kurucuya adresini ilet: ${user.address}`}
      />
    ) : !a.funded ? (
      <div>
        <Title icon={<CircleDollarSign />}>Teklifin kabul edildi</Title>
        <p className="mt-2 text-[13px] text-muted">
          Anlaşılan tutarı yatır. Para proje kasasında kilitli kalır; her aşamayı sen onaylamadan kurucuya geçmez.
        </p>
        <Button size="lg" className="mt-5 w-full" disabled={tx.pending || now >= Number(a.expiry)} onClick={() => run("Fonlama", "fund", [], a.total)}>
          {fmtAmount(a.total)} {UNIT} yatır
        </Button>
      </div>
    ) : (
      <Hint icon={<CircleCheck />} title="Fonladın" text={`${fmtAmount(a.total)} ${UNIT} kasada. Kurucu çalışmayı başlatınca ilk aşama açılır.`} />
    );
    if (a && !a.funded && (!fundingOpen || now >= Number(a.expiry))) {
      body = (
        <>
          {body}
          <Button variant="secondary" size="sm" className="mt-3 w-full" disabled={tx.pending} onClick={() => run("Rezervasyonu kaldır", "expireOffer", [user.address])}>
            Süresi dolan teklifi kaldır
          </Button>
        </>
      );
    }
    if (!user.isFounder && !fundingOpen && (p.funded ?? 0n) > 0n) {
      body = (
        <>
          {body}
          <Button variant="secondary" className="mt-3 w-full" disabled={tx.pending} onClick={() => run("Çalışmayı başlat", "start")}>
            Fonlama bitti · çalışmayı başlat
          </Button>
        </>
      );
    }
  } else if (p.state === STATE.Active) {
    body = user.isFounder && !submitExpired ? (
      <div>
        <Title icon={<FileUp />}>Aşama {Number(i) + 1} kanıtını gönder</Title>
        <p className="mt-1 text-[13px] text-muted">GitHub commit veya demo bağlantısı; keccak256 özeti zincire yazılır.</p>
        <input className={field} placeholder="https://github.com/…/commit/…" value={proof} onChange={(x) => setProof(x.target.value)} />
        {proofHash && <p className="mt-2 truncate font-mono text-[11px] text-muted">hash: {proofHash}</p>}
        <Button className="mt-4 w-full" disabled={tx.pending || !proofValid} onClick={() => run("Kanıt gönderimi", "submitMilestone", [proofHash, proof.trim()])}>
          İncelemeye sun
        </Button>
        {cur && <p className="mt-2 text-center text-xs text-faint">Son teslim: {fmtCountdown(Number(cur.submitDeadline) - now)} kaldı</p>}
      </div>
    ) : !submitExpired ? (
      <Hint icon={<FileUp />} title="Kurucunun kanıtı bekleniyor" text={cur ? `Aşama ${Number(i) + 1} için son teslime ${fmtCountdown(Number(cur.submitDeadline) - now)} var.` : ""} />
    ) : (
      <div className="rounded-2xl bg-warn-soft p-4">
        <p className="text-[13px] text-warn">Kurucu teslim süresini kaçırdı. Herkes projeyi iptal edip iadeleri açabilir.</p>
        <Button variant="secondary" size="sm" className="mt-3 w-full" disabled={tx.pending} onClick={() => run("İptal", "cancelExpired")}>
          Süre aşımını kaydet
        </Button>
      </div>
    );
  } else if (p.state === STATE.Review) {
    const tranche = user.tranches?.[Number(i)];
    body = (
      <>
        {reviewOpen && eligible ? (
          <div>
            <Title icon={<Gavel />}>Aşama {Number(i) + 1}: kararın</Title>
            <p className="mt-1 text-[13px] text-muted">
              Onay yalnızca senin <b className="tabular-nums text-ink">{fmtAmount(tranche)} {UNIT}</b> payını yetkilendirir. Ret seni
              kesintisiz çıkarır; diğer yatırımcılar devam edebilir.
            </p>
            <Button variant="good" className="mt-4 w-full" disabled={tx.pending} onClick={() => run("Onay", "approve", [i])}>
              <ThumbsUp className="size-4" strokeWidth={1.75} /> Payımı onayla
            </Button>
            <select className={field} value={reason} onChange={(x) => setReason(x.target.value)} aria-label="Ret nedeni">
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <Button variant="bad" className="mt-2 w-full" disabled={tx.pending} onClick={() => run("Ret ve çıkış", "reject", [i, keccak256(stringToHex(reason))])}>
              <ThumbsDown className="size-4" strokeWidth={1.75} /> Reddet ve ayrıl
            </Button>
          </div>
        ) : user.voted ? (
          <Hint icon={<CircleCheck />} title="Payını onayladın" text="Eşik aşılırsa payın kurucuya ödenebilir; aşılmazsa iade alırsın." />
        ) : reviewOpen ? (
          <Hint icon={<Gavel />} title="İnceleme sürüyor" text={user.isFounder ? "Yatırımcılar kanıtını değerlendiriyor." : "Bu aşamada karar verecek payın yok."} />
        ) : null}
        <div className="mt-4 border-t border-line pt-4">
          <Button variant="secondary" className="w-full" disabled={tx.pending || reviewOpen} onClick={() => run("Sonuçlandırma", "finalizeMilestone")}>
            Aşamayı sonuçlandır
          </Button>
          <p className="mt-2 text-center text-xs text-faint">
            {reviewOpen && cur ? `İnceleme ${fmtCountdown(Number(cur.reviewEnd) - now)} sonra kapanıyor; sonra herkes sonuçlandırabilir.` : "Eşik aşıldıysa sonraki aşama açılır, aşılmadıysa proje iptal olur."}
          </p>
        </div>
      </>
    );
  } else if (p.state === STATE.Completed) {
    body = <Hint icon={<PartyPopper />} title="Proje tamamlandı" text="Tüm aşamalar eşiği geçti; onaylanan paylar ödenebilir, haklar ödemeyle kazanılır." />;
  } else if (p.state === STATE.Cancelled) {
    body = refundable > 0n ? null : a?.exited ? (
      <Hint icon={<CircleCheck />} title="İaden alındı" text="Bu projedeki kesinleşmemiş payın cüzdanına döndü." />
    ) : (
      <Hint icon={<Ban />} title="Proje iptal edildi" text="Bu cüzdan için iade edilecek tutar yok." />
    );
  } else {
    body = <p className="text-sm text-muted">Yükleniyor…</p>;
  }

  return (
    <div key={pulse} className={`neu p-6 md:p-8 ${pulse ? "pulse-confirm" : ""}`}>
      <p className="mb-5 text-[13px] font-semibold text-muted">İşlemler</p>
      {body}

      {isConnected && refundable > 0n && (
        <div className="mt-5 border-t border-line pt-5">
          <Title icon={<RotateCcw />}>İadeni al</Title>
          <p className="mt-1 text-[13px] text-muted">Korumalı iade, kesintisiz. Yalnızca fonladığın cüzdana döner.</p>
          <Button className="mt-3 w-full" disabled={tx.pending} onClick={() => run("İade", "claimRefund")}>
            {fmtAmount(refundable)} {UNIT} iade al
          </Button>
        </div>
      )}

      {isConnected && payable.length > 0 && (
        <div className="mt-5 border-t border-line pt-5">
          <p className="text-[13px] text-muted">Eşiği geçen onaylı payların kurucuya aktarılabilir; haklar aynı işlemde kazanılır.</p>
          {payable.map(({ k }) => (
            <Button key={k} variant="secondary" size="sm" className="mt-2 w-full" disabled={tx.pending} onClick={() => run("Ödeme", "settle", [user.address, BigInt(k)])}>
              Aşama {k + 1} payını kurucuya aktar
            </Button>
          ))}
        </div>
      )}

      {isConnected && user.withdrawal && user.withdrawal.refund > 0n && (
        <details className="mt-5 border-t border-line pt-5 text-[13px] text-muted">
          <summary className="cursor-pointer">Gönüllü ayrıl · kesinti {fmtAmount(user.withdrawal.fee)} {UNIT}</summary>
          <p className="mt-2">Aşama sırasıyla %5, %3, %1 kesilir; ret ve korumalı iadeler kesintisizdir.</p>
          <Button variant="secondary" size="sm" className="mt-2 w-full" disabled={tx.pending} onClick={() => run("Gönüllü çıkış", "withdraw", [i])}>
            {fmtAmount(user.withdrawal.refund)} {UNIT} al ve ayrıl
          </Button>
        </details>
      )}

      {user.isFounder && (p.feesOwed ?? 0n) > 0n && (
        <Button variant="secondary" size="sm" className="mt-5 w-full" disabled={tx.pending} onClick={() => run("Kesintileri al", "claimFees")}>
          {fmtAmount(p.feesOwed)} {UNIT} çıkış kesintisini al
        </Button>
      )}

      {user.isFounder && p.state !== undefined && p.state < STATE.Completed && (
        <details className="mt-5 border-t border-line pt-5 text-[13px] text-muted">
          <summary className="cursor-pointer">Projeyi durdur</summary>
          <p className="mt-2">Ödenebilir onaylar korunur; kalan para yatırımcılara iade edilebilir olur.</p>
          <Button variant="bad" size="sm" className="mt-2 w-full" disabled={tx.pending} onClick={() => run("Projeyi durdur", "stop")}>
            Projeyi kalıcı olarak durdur
          </Button>
        </details>
      )}
    </div>
  );
}

function Title({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 font-display text-lg font-bold tracking-[-0.02em] [&>svg]:size-5 [&>svg]:stroke-[1.9] [&>svg]:text-accent">
      {icon}
      {children}
    </p>
  );
}

function Hint({ icon, title, text, children }: { icon: React.ReactNode; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div>
      <span className="flex size-11 items-center justify-center rounded-2xl bg-raised text-accent shadow-[var(--shadow-soft)] [&>svg]:size-5 [&>svg]:stroke-[1.9]">{icon}</span>
      <p className="mt-4 font-display font-bold tracking-[-0.01em]">{title}</p>
      {text && <p className="mt-1 break-words text-[13px] leading-relaxed text-muted">{text}</p>}
      {children}
    </div>
  );
}
