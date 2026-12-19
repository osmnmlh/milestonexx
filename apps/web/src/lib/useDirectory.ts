"use client";
import type { Address } from "viem";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { ADDR, MilestoneEscrowAbi, ProjectFactoryAbi, ProjectRightsAbi } from "./contracts";

const FIELDS = [
  "name",
  "state",
  "totalFunded",
  "target",
  "totalReleased",
  "totalRefunded",
  "backerCount",
  "currentMilestone",
  "milestoneCount",
  "founder",
  "rights",
] as const;

export type ProjectSummary = {
  address: Address;
  name?: string;
  state?: number;
  funded?: bigint;
  target?: bigint;
  released?: bigint;
  refunded?: bigint;
  backers?: bigint;
  current?: bigint;
  count?: bigint;
  founder?: Address;
  rights?: Address;
};

/** Every factory project with its summary fields, read from chain and polled. */
export function useDirectory() {
  const list = useReadContract({
    address: ADDR.factory,
    abi: ProjectFactoryAbi,
    functionName: "getProjects",
    query: { enabled: !!ADDR.factory, refetchInterval: 5000 },
  });
  const projects = (list.data ?? []) as readonly Address[];
  const q = useReadContracts({
    contracts: projects.flatMap((p) => FIELDS.map((f) => ({ address: p, abi: MilestoneEscrowAbi, functionName: f }))),
    query: { enabled: projects.length > 0, refetchInterval: 2000 },
  });
  const items: ProjectSummary[] = projects.map((address, i) => {
    const r = (k: number) => q.data?.[i * FIELDS.length + k]?.result;
    return {
      address,
      name: r(0) as string | undefined,
      state: r(1) as number | undefined,
      funded: r(2) as bigint | undefined,
      target: r(3) as bigint | undefined,
      released: r(4) as bigint | undefined,
      refunded: r(5) as bigint | undefined,
      backers: r(6) as bigint | undefined,
      current: r(7) as bigint | undefined,
      count: r(8) as bigint | undefined,
      founder: r(9) as Address | undefined,
      rights: r(10) as Address | undefined,
    };
  });
  return { items, loading: list.isLoading || (projects.length > 0 && q.isLoading), configured: !!ADDR.factory, refetch: q.refetch };
}

/** Per-user positions across the given projects. */
export function usePositions(items: ProjectSummary[]) {
  const { address } = useAccount();
  const me = address ?? "0x0000000000000000000000000000000000000000";
  const ready = !!address && items.length > 0 && items.every((p) => !!p.rights);
  const PER = 4;
  const q = useReadContracts({
    contracts: items.flatMap((p) => [
      { address: p.address, abi: MilestoneEscrowAbi, functionName: "agreements", args: [me] },
      { address: p.address, abi: MilestoneEscrowAbi, functionName: "refundableOf", args: [me] },
      { address: p.address, abi: MilestoneEscrowAbi, functionName: "approved", args: [me, p.current ?? 0n] },
      { address: p.rights!, abi: ProjectRightsAbi, functionName: "balanceOf", args: [me] },
    ]),
    query: { enabled: ready, refetchInterval: 2000 },
  });
  const positions = items.map((p, i) => {
    const r = (k: number) => q.data?.[i * PER + k]?.result;
    return {
      project: p,
      contribution: r(0) as bigint | undefined,
      refundable: r(1) as bigint | undefined,
      hasRefunded: r(2) as boolean | undefined,
      voted: r(2) as boolean | undefined,
      rights: r(3) as bigint | undefined,
      isFounder: !!address && p.founder?.toLowerCase() === address.toLowerCase(),
    };
  });
  return { address, positions, loading: q.isLoading, refetch: q.refetch };
}
