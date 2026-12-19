"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { EIP1193Provider } from "viem";
import { useAccount, useBalance, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Copy,
  Droplets,
  LogOut,
  PlusCircle,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { addrUrl, monadTestnet } from "@/lib/chain";
import { addMonadTestnet } from "@/lib/addChain";
import { explainError, FAUCET_URL } from "@/lib/errors";
import { Wordmark } from "./Logo";
import { Button } from "./ui";
import { useToast } from "./Toaster";

const NAV = [
  { href: "/hizmetler", label: "Hizmetler" },
  { href: "/nasil-calisir", label: "Nasıl çalışır" },
  { href: "/projeler", label: "Projeler" },
  { href: "/me", label: "Portföyüm" },
];

export function ConnectBar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="stage-dim sticky top-0 z-40 px-4 pt-3">
      <div
        className={`mx-auto flex h-16 max-w-6xl items-center justify-between rounded-full pl-5 pr-2 transition-[background-color,box-shadow,border-color] duration-500 ease-[var(--ease-soft)] md:pl-6 ${
          scrolled
            ? "border border-white bg-raised/85 shadow-[0_12px_32px_-14px_rgb(110_84_255/0.25),0_2px_8px_-4px_rgb(163_177_198/0.5)] backdrop-blur-xl"
            : "border border-transparent"
        }`}
      >
        <Link href="/" aria-label="MilestoneX ana sayfa" className="transition-opacity hover:opacity-80">
          <Wordmark />
        </Link>
        <nav className="hidden items-center gap-2 md:flex">
          {NAV.map((n) => {
            const active = isActive(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "true" : undefined}
                className={`group relative flex h-10 items-center px-3.5 text-[14px] font-semibold transition-colors duration-150 ${
                  active ? "text-accent-strong" : "text-ink-2 hover:text-ink"
                }`}
              >
                {n.label}
                <span
                  aria-hidden
                  className={`absolute bottom-1 left-1/2 h-[3px] -translate-x-1/2 rounded-full bg-[linear-gradient(90deg,var(--color-indigo),var(--color-accent))] transition-[width,opacity] duration-300 ease-[var(--ease-spring)] ${
                    active ? "w-5 opacity-100" : "w-0 opacity-0 group-hover:w-3 group-hover:opacity-60"
                  }`}
                />
              </Link>
            );
          })}
        </nav>
        <WalletButton />
      </div>
    </header>
  );
}

function WalletButton() {
  const { address, chainId, isConnected, connector } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync, isPending: switching } = useSwitchChain();
  const { data: bal } = useBalance({ address, chainId: monadTestnet.id, query: { enabled: !!address } });
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hasWallet, setHasWallet] = useState(true);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => setHasWallet(typeof window !== "undefined" && "ethereum" in window), []);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const wrongChain = isConnected && chainId !== monadTestnet.id;

  async function addNetwork() {
    try {
      const provider = (await connector?.getProvider()) as EIP1193Provider | undefined;
      if (!provider) throw new Error("Cüzdan sağlayıcısı bulunamadı.");
      await addMonadTestnet(provider);
      toast.show({ kind: "success", title: "Monad Testnet eklendi" });
    } catch (e) {
      toast.show({ kind: "error", title: "Ağ eklenemedi", body: explainError(e) });
    }
  }

  async function toMonad() {
    try {
      await switchChainAsync({ chainId: monadTestnet.id });
    } catch {
      // Wallet doesn't know the chain (or refused): try adding it explicitly.
      await addNetwork();
    }
  }

  if (!hasWallet) {
    return (
      <a href="https://metamask.io/download/" target="_blank" rel="noreferrer">
        <Button variant="secondary" size="sm">
          <Wallet className="size-4" strokeWidth={1.75} /> Cüzdan yükle
        </Button>
      </a>
    );
  }

  if (!isConnected) {
    return (
      <Button size="sm" disabled={isPending} onClick={() => connect({ connector: connectors[0] })}>
        <Wallet className="size-4" strokeWidth={1.75} />
        {isPending ? "Bağlanıyor…" : "Cüzdan bağla"}
      </Button>
    );
  }

  if (wrongChain) {
    return (
      <div className="flex items-center gap-2">
        <Button size="sm" variant="secondary" className="!bg-warn-soft !text-warn" disabled={switching} onClick={toMonad}>
          <TriangleAlert className="size-4" strokeWidth={1.75} />
          {switching ? "Geçiliyor…" : "Monad Testnet'e geç"}
        </Button>
        <Button size="sm" variant="ghost" onClick={addNetwork} title="Ağı cüzdana ekle">
          <PlusCircle className="size-4" strokeWidth={1.75} />
        </Button>
      </div>
    );
  }

  const short = `${address?.slice(0, 6)}…${address?.slice(-4)}`;
  const mon = bal ? Number(bal.formatted).toLocaleString("tr-TR", { maximumFractionDigits: 3 }) : "…";

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 items-center gap-2.5 rounded-full border border-white bg-raised pl-4 pr-3 text-sm shadow-[var(--shadow-soft)] transition-[box-shadow] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-accent/40 active:shadow-[var(--shadow-press)]"
      >
        <span className="relative flex size-2">
          <span className="absolute inset-0 animate-ping rounded-full bg-good/50" />
          <span className="relative size-2 rounded-full bg-good" />
        </span>
        <span className="font-semibold tabular-nums text-ink">{short}</span>
        <ChevronDown className={`size-4 text-faint transition-transform duration-300 ${open ? "rotate-180" : ""}`} strokeWidth={1.75} />
      </button>
      {open && (
        <div className="absolute right-0 mt-3 w-72 origin-top-right animate-toast-in rounded-[20px] border border-white bg-raised p-1.5 shadow-[var(--shadow-lift)]">
          <div className="well m-1 mb-2 rounded-[16px] px-4 py-3.5">
            <p className="text-[12px] font-medium text-muted">Bakiye · {monadTestnet.name}</p>
            <p className="mt-1 font-display text-2xl font-bold tracking-[-0.03em] tabular-nums text-ink">
              {mon} <span className="text-sm font-semibold text-muted">MON</span>
            </p>
          </div>
          <MenuItem
            icon={
              <span className="icon-swap">
                <Copy data-on={!copied} className="size-4" strokeWidth={1.75} />
                <Check data-on={copied} className="size-4 text-good" strokeWidth={2.25} />
              </span>
            }
            onClick={() => {
              navigator.clipboard.writeText(address!);
              setCopied(true);
              setTimeout(() => setCopied(false), 1400);
            }}
          >
            {copied ? "Kopyalandı" : "Adresi kopyala"}
          </MenuItem>
          <MenuLink icon={<ArrowUpRight className="size-4" strokeWidth={1.75} />} href={addrUrl(address!)}>
            Explorer&apos;da gör
          </MenuLink>
          <MenuLink icon={<Droplets className="size-4" strokeWidth={1.75} />} href={FAUCET_URL}>
            Test MON al (faucet)
          </MenuLink>
          <MenuItem icon={<PlusCircle className="size-4" strokeWidth={1.75} />} onClick={addNetwork}>
            Ağı cüzdana ekle
          </MenuItem>
          <div className="my-1 h-px bg-line" />
          <MenuItem icon={<LogOut className="size-4" strokeWidth={1.75} />} onClick={() => disconnect()}>
            Bağlantıyı kes
          </MenuItem>
        </div>
      )}
    </div>
  );
}

const itemCls =
  "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-ink-2 transition-colors duration-150 hover:bg-accent-soft hover:text-ink";

function MenuItem({ icon, children, onClick }: { icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return (
    <button className={itemCls} onClick={onClick}>
      <span className="text-faint">{icon}</span>
      {children}
    </button>
  );
}

function MenuLink({ icon, children, href }: { icon: React.ReactNode; children: React.ReactNode; href: string }) {
  return (
    <a className={itemCls} href={href} target="_blank" rel="noreferrer">
      <span className="text-faint">{icon}</span>
      {children}
    </a>
  );
}
