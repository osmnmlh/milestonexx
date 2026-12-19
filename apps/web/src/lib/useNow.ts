"use client";
import { useEffect, useState } from "react";

/** Wall-clock seconds, ticking every second. Contracts use block.timestamp (1 s granularity). */
export function useNow() {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function fmtCountdown(sec: number) {
  if (sec <= 0) return "süre doldu";
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (d) return `${d}g ${h}s`;
  if (h) return `${h}s ${m}dk`;
  if (m) return `${m}dk ${s.toString().padStart(2, "0")}sn`;
  return `${s}sn`;
}

export function fmtDate(sec?: bigint | number) {
  if (sec === undefined || Number(sec) === 0) return "—";
  return new Date(Number(sec) * 1000).toLocaleString("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
