import { formatUnits } from "viem";
import { MON_DECIMALS } from "./contracts";

export type Tone = "neutral" | "accent" | "good" | "bad" | "warn";

/** Turkish labels + badge tones for on-chain enums (order matches contracts). */
export const STATE_TR: { label: string; tone: Tone }[] = [
  { label: "Fonlanıyor", tone: "accent" },
  { label: "Aktif", tone: "neutral" },
  { label: "İncelemede", tone: "warn" },
  { label: "Tamamlandı", tone: "good" },
  { label: "İptal edildi", tone: "bad" },
];

export const MSTATUS_TR: { label: string; tone: Tone }[] = [
  { label: "Bekliyor", tone: "neutral" },
  { label: "İncelemede", tone: "warn" },
  { label: "Eşik aşıldı", tone: "good" },
  { label: "Eşik aşılmadı", tone: "bad" },
];

export const UNIT = "MON";

export function fmtAmount(v?: bigint, decimals = MON_DECIMALS) {
  if (v === undefined) return "…";
  return Number(formatUnits(v, decimals)).toLocaleString("tr-TR", { maximumFractionDigits: 4 });
}

/** Rights units (0 decimals, out of 10,000) as a percentage string. */
export function fmtUnits(v?: bigint) {
  if (v === undefined) return "…";
  return `%${(Number(v) / 100).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`;
}

export function pct(part?: bigint, whole?: bigint) {
  if (part === undefined || !whole) return 0;
  return Math.min(100, Number((part * 10000n) / whole) / 100);
}
