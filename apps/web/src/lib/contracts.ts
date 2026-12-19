import type { Address } from "viem";
// v1 contracts (native testnet MON). Regenerate with contracts/script/export-abi.sh.
export { ProjectFactoryAbi } from "@/abi/v1/ProjectFactory";
export { MilestoneEscrowAbi } from "@/abi/v1/MilestoneEscrow";
export { ProjectRightsAbi } from "@/abi/v1/ProjectRights";

// Filled from real deploy output (contracts/script/Deploy.s.sol). Never invent addresses.
export const ADDR = {
  factory: process.env.NEXT_PUBLIC_FACTORY as Address | undefined,
};

export const STATE = ["Funding", "Active", "Review", "Completed", "Cancelled"] as const;
/** Derived per-phase status for the UI: 0 pending, 1 in review, 2 passed, 3 failed. */
export const MSTATUS = ["Pending", "Review", "Passed", "Failed"] as const;

export const MON_DECIMALS = 18;
/** Project rights are fixed units out of 10,000 (testnet units, not equity). */
export const RIGHTS_TOTAL = 10_000n;
