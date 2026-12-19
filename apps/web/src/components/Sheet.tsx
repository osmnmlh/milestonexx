"use client";
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

/**
 * Bottom sheet with stage focus: the page behind recedes (blur + dim + slight scale),
 * the sheet springs up from the bottom edge. Esc / backdrop / handle close it.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    document.body.dataset.stage = "focus";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      delete document.body.dataset.stage;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Kapat" onClick={onClose} className="absolute inset-0 animate-fade-in cursor-default bg-[#1b1d34]/25" />
      <div className="relative w-full max-w-lg animate-sheet-in rounded-t-[32px] border border-b-0 border-white bg-[linear-gradient(180deg,#fff,var(--color-surface))] px-6 pb-[max(24px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-24px_60px_-20px_rgb(110_84_255/0.25)] md:px-8">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-sunken shadow-[var(--shadow-well)]" />
        <div className="mt-5 flex items-center justify-between">
          <p className="font-display text-2xl font-bold tracking-[-0.03em]">{title}</p>
          <button onClick={onClose} aria-label="Kapat" className="hit rounded-full p-2 text-muted transition-colors hover:bg-sunken hover:text-ink">
            <X className="size-5" strokeWidth={1.75} />
          </button>
        </div>
        <div className="mt-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
