"use client";

import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAccount, useReadContract } from "wagmi";
import { type Address, zeroAddress } from "viem";
import { MilestoneEscrowAbi } from "@/abi/v1/MilestoneEscrow";
import { createAIClient } from "@/lib/frontend-client.mjs";
import { commitUrl, verifyReview } from "@/lib/verifyReview";
import { useNow } from "@/lib/useNow";
import { useToast } from "../Toaster";

const service = process.env.NEXT_PUBLIC_AI_REVIEW_URL;
const status = { positive: "Olumlu", negative: "Olumsuz", unknown: "Kanıt yetersiz" };

// Only notify the connected investor while their own decision is pending.
export function ReviewNotice({ escrow, phase }: { escrow: Address; phase: bigint }) {
  const { address } = useAccount();
  const now = useNow();
  const toast = useToast();
  const last = useRef("");
  const contract = { address: escrow, abi: MilestoneEscrowAbi, chainId: 10143 } as const;
  const { data: terms } = useReadContract({
    ...contract, functionName: "agreements", args: [address ?? zeroAddress],
    query: { enabled: !!address, retry: false, refetchInterval: 4000 },
  });
  const eligible = !!address && !!terms && terms[8] && !terms[9] && terms[4] === phase;
  const { data: m } = useReadContract({
    ...contract, functionName: "getMilestone", args: [phase],
    query: { enabled: eligible, refetchInterval: 4000 },
  });
  const proof = commitUrl(m?.evidenceURI ?? "");
  const open = eligible && !!m && Number(m.reviewEnd) > now;
  const report = useQuery({
    queryKey: ["review", escrow, phase.toString(), proof, m?.reportHash, service],
    enabled: open && !!proof && !!service,
    queryFn: async () => {
      if (!service || !proof || !m) return null;
      const ctx = { project: escrow, milestone: Number(phase), evidenceUrl: proof };
      const result = await createAIClient(service).getReview(ctx);
      if (!result) return null;
      try { return verifyReview(result, ctx, m.reportHash); }
      catch { throw new Error("INVALID_REPORT"); }
    },
    retry: false,
    refetchInterval: query => query.state.data ? false : 6000,
  });
  const result = report.data;
  useEffect(() => {
    if (!open || !result) return;
    const key = address + ":" + result.hash;
    if (last.current === key) return;
    last.current = key;
    toast.show({ kind: "success", title: "AI raporu hazır",
      body: "Kanıtları inceleyip kendi ödemen için karar verebilirsin." });
  }, [open, address, result, toast]);

  if (!open) return null;
  const message = !proof ? "Bu bağlantı için otomatik inceleme yok."
    : !service ? "AI hizmeti yapılandırılmamış."
    : report.error?.message === "INVALID_REPORT" ? "Rapor doğrulanamadı ve gösterilmedi."
    : report.isError ? "AI hizmetine ulaşılamıyor."
    : report.isPending ? "Rapor kontrol ediliyor." : "Rapor henüz yayımlanmadı.";
  return (
    <section className="bento mt-6 space-y-3 p-6" aria-label="AI incelemesi">
      <h2 className="font-poster text-2xl uppercase">Kademe {Number(phase) + 1} · AI incelemesi</h2>
      <p className="text-sm">Rapor yalnızca bilgi verir. Ödeme için kendi kararın gerekir.</p>
      {!result ? <p role="status" className="text-sm text-muted">{message} Kanıtları kendin inceleyebilirsin.</p> :
        <details>
          <summary className="cursor-pointer font-semibold">Bulguları incele ({result.review.findings.length})</summary>
          {result.review.findings.map((finding, i) => (
            <article key={i} className="mt-4 space-y-1 border-t border-line pt-3 text-sm">
              <h3 className="font-semibold">{status[finding.status]} · {finding.criterion}</h3>
              <p>{finding.explanation}</p>
              {finding.sources.map((s, j) => (
                <a key={j} className="block break-all underline" href={s.url} target="_blank" rel="noreferrer">{s.path}</a>
              ))}
            </article>
          ))}
          <p className="mt-3 text-sm text-muted">{result.review.limitation}</p>
          <p className="mt-2 break-all text-xs">{result.anchored ? "Rapor özeti zincirle eşleşti" : "Rapor özeti zincirde kayıtlı değil"} · SHA-256 {result.hash}</p>
        </details>}
      {proof && <a className="inline-block text-sm underline" href={proof} target="_blank" rel="noreferrer">GitHub değişikliklerini aç</a>}
    </section>
  );
}
