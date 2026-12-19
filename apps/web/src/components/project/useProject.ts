"use client";
import type { Address } from "viem";
import { useAccount, useBalance, useReadContracts } from "wagmi";
import { MilestoneEscrowAbi, ProjectRightsAbi } from "@/lib/contracts";

const ZERO = "0x0000000000000000000000000000000000000000" as const;
const LIVE = { refetchInterval: 1500 };
const MAX_PHASES = 12;

export type Milestone = {
  amount: bigint; // phase target (a goal, not a cap)
  minimum: bigint; // approved MON needed before approvals become payable
  approved: bigint;
  submitDeadline: bigint;
  reviewEnd: bigint;
  evidenceHash: `0x${string}`;
  reportHash: `0x${string}`;
  evidenceURI: string;
  status: number; // 0 pending, 1 review, 2 passed, 3 failed (derived)
};

type Agreement = readonly [`0x${string}`, bigint, bigint, bigint, bigint, bigint, number, boolean, boolean, boolean];

/** All on-chain state the project page needs (v1, native MON), batched and polled. */
export function useProject(escrow: Address) {
  const { address } = useAccount();
  const e = { address: escrow, abi: MilestoneEscrowAbi } as const;

  const core = useReadContracts({
    contracts: [
      { ...e, functionName: "name" },
      { ...e, functionName: "state" },
      { ...e, functionName: "founder" },
      { ...e, functionName: "target" },
      { ...e, functionName: "totalFunded" },
      { ...e, functionName: "totalReleased" },
      { ...e, functionName: "totalRefunded" },
      { ...e, functionName: "currentMilestone" },
      { ...e, functionName: "rights" },
      { ...e, functionName: "backerCount" },
      { ...e, functionName: "fundingDeadline" },
      { ...e, functionName: "reviewWindow" },
      { ...e, functionName: "milestoneCount" },
      { ...e, functionName: "reporter" },
      { ...e, functionName: "totalPenalties" },
      { ...e, functionName: "feesClaimed" },
    ],
    query: LIVE,
  });
  const r = core.data?.map((x) => x.result);
  const p = {
    name: r?.[0] as string | undefined,
    state: r?.[1] as number | undefined,
    founder: r?.[2] as Address | undefined,
    target: r?.[3] as bigint | undefined,
    funded: r?.[4] as bigint | undefined,
    released: r?.[5] as bigint | undefined,
    refunded: r?.[6] as bigint | undefined,
    current: r?.[7] as bigint | undefined,
    rights: r?.[8] as Address | undefined,
    backers: r?.[9] as bigint | undefined,
    fundingDeadline: r?.[10] as bigint | undefined,
    reviewWindow: r?.[11] as bigint | undefined,
    count: r?.[12] as bigint | undefined,
    reporter: r?.[13] as Address | undefined,
    feesOwed: r?.[14] !== undefined && r?.[15] !== undefined ? (r[14] as bigint) - (r[15] as bigint) : undefined,
  };

  const n = Math.min(Number(p.count ?? 0n), MAX_PHASES);
  const ms = useReadContracts({
    contracts: Array.from({ length: n }, (_, i) => ({ ...e, functionName: "getMilestone", args: [BigInt(i)] }) as const),
    query: { ...LIVE, enabled: n > 0 },
  });
  const milestones: Milestone[] | undefined = ms.data
    ?.map((x) => x.result as Omit<Milestone, "status" | "amount"> & { target: bigint } | undefined)
    .filter((m): m is NonNullable<typeof m> => !!m)
    .map((m, i) => {
      const cur = Number(p.current ?? 0n);
      let status = 0;
      if (p.state === 3 || i < cur) status = 2;
      else if (i === cur && p.state === 2) status = 1;
      else if (i === cur && p.state === 4 && m.reviewEnd > 0n && m.approved < m.minimum) status = 3;
      return { ...m, amount: m.target, status };
    });

  const me = address ?? ZERO;
  const cur = p.current ?? 0n;
  const mine = useReadContracts({
    contracts: [
      { ...e, functionName: "agreements", args: [me] },
      { ...e, functionName: "getTranches", args: [me] },
      { ...e, functionName: "refundableOf", args: [me] },
      { ...e, functionName: "withdrawalQuote", args: [me] },
      { ...e, functionName: "approved", args: [me, cur] },
      { ...e, functionName: "committedOf", args: [me] },
      { address: p.rights ?? ZERO, abi: ProjectRightsAbi, functionName: "balanceOf", args: [me] },
      { address: p.rights ?? ZERO, abi: ProjectRightsAbi, functionName: "reserved", args: [me] },
      { address: p.rights ?? ZERO, abi: ProjectRightsAbi, functionName: "balanceOf", args: [p.founder ?? ZERO] },
    ],
    query: { ...LIVE, enabled: !!p.rights },
  });
  const perPhase = useReadContracts({
    contracts: Array.from({ length: n }, (_, i) => [
      { ...e, functionName: "approved", args: [me, BigInt(i)] } as const,
      { ...e, functionName: "settled", args: [me, BigInt(i)] } as const,
    ]).flat(),
    query: { ...LIVE, enabled: !!address && n > 0 },
  });
  const bal = useBalance({ address, query: { ...LIVE, enabled: !!address } });
  const m = mine.data?.map((x) => x.result);
  const a = m?.[0] as Agreement | undefined;
  const offered = !!a && a[0] !== "0x0000000000000000000000000000000000000000000000000000000000000000";
  const quote = m?.[3] as readonly [bigint, bigint] | undefined;
  const user = {
    address,
    agreement: offered
      ? {
          id: a[0],
          total: a[1],
          authorized: a[2],
          paid: a[3],
          next: a[4],
          expiry: a[5],
          units: BigInt(a[6]),
          accepted: a[7],
          funded: a[8],
          exited: a[9],
        }
      : undefined,
    tranches: m?.[1] as readonly bigint[] | undefined,
    contribution: a?.[8] ? a[1] : 0n,
    refundable: m?.[2] as bigint | undefined,
    withdrawal: quote ? { refund: quote[0], fee: quote[1] } : undefined,
    voted: m?.[4] as boolean | undefined,
    committed: m?.[5] as bigint | undefined,
    rights: m?.[6] as bigint | undefined,
    reservedRights: m?.[7] as bigint | undefined,
    monBalance: bal.data?.value,
    approvedPhases: Array.from({ length: n }, (_, i) => perPhase.data?.[2 * i]?.result === true),
    settledPhases: Array.from({ length: n }, (_, i) => perPhase.data?.[2 * i + 1]?.result === true),
    isFounder: !!address && !!p.founder && p.founder.toLowerCase() === address.toLowerCase(),
    isReporter: !!address && !!p.reporter && p.reporter.toLowerCase() === address.toLowerCase(),
  };
  const rights = { founderRights: m?.[8] as bigint | undefined };

  const refetchAll = () => Promise.all([core.refetch(), ms.refetch(), mine.refetch(), perPhase.refetch(), bal.refetch()]);

  return {
    escrow,
    p,
    milestones,
    rights,
    user,
    loading: core.isLoading,
    notFound: !!core.data && core.data[0]?.status === "failure",
    refetchAll,
  };
}

export type ProjectData = ReturnType<typeof useProject>;
