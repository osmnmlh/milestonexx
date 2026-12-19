"use client";
import { useState } from "react";
import { useConfig } from "wagmi";
import { getPublicClient, simulateContract, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import type { Abi, Address, Hash } from "viem";
import { txUrl } from "./chain";
import { explainError, FAUCET_URL, isInsufficientGas } from "./errors";
import { useToast } from "@/components/Toaster";

/**
 * Monad charges the full GAS LIMIT, not gas used. So we estimate and add a small margin
 * (+15%) instead of letting wallets set a huge default.
 * Also: on Monad an account's 2nd tx within ~3 blocks (~0.9 s) may be excluded (reserve
 * balance rule) — always await the receipt before sending the next tx from the same wallet.
 *
 * Every send() drives one global toast: pending → success (explorer link) | error (reason).
 */
export function useTx() {
  const config = useConfig();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [hash, setHash] = useState<Hash>();
  const [error, setError] = useState<string>();
  const [ms, setMs] = useState<number>();

  async function send(args: {
    address: Address;
    abi: Abi;
    functionName: string;
    args?: readonly unknown[];
    value?: bigint;
    account: Address;
    /** Short Turkish label for the toast, e.g. "Fonlama". */
    label?: string;
  }) {
    const { label = "İşlem", ...call } = args;
    setPending(true);
    setError(undefined);
    setHash(undefined);
    const id = toast.show({ kind: "pending", title: `${label} hazırlanıyor`, body: "Cüzdanında onayla." });
    try {
      // Simulate first: surfaces custom-error reverts before the wallet prompt.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { request } = await simulateContract(config, call as any);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const est = await getPublicClient(config)!.estimateContractGas(call as any);
      const t0 = performance.now();
      const h = await writeContract(config, { ...request, gas: (est * 115n) / 100n });
      setHash(h);
      toast.update(id, { title: `${label} gönderildi`, body: "Blok onayı bekleniyor…", href: txUrl(h) });
      const receipt = await waitForTransactionReceipt(config, { hash: h });
      const elapsed = Math.round(performance.now() - t0);
      setMs(elapsed); // local submit→receipt, NOT protocol finality
      if (receipt.status !== "success") throw new Error("İşlem zincirde geri alındı (revert).");
      toast.update(id, {
        kind: "success",
        title: `${label} tamamlandı`,
        body: `Gönderimden makbuza ${elapsed} ms (yerel ölçüm).`,
        href: txUrl(h),
      });
      return receipt;
    } catch (e) {
      const msg = explainError(e);
      setError(msg);
      toast.update(id, {
        kind: "error",
        title: `${label} başarısız`,
        body: msg,
        ...(isInsufficientGas(msg) ? { href: FAUCET_URL, hrefLabel: "Faucet'e git" } : {}),
      });
      throw e;
    } finally {
      setPending(false);
    }
  }

  return { send, pending, hash, error, ms };
}
