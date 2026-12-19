import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";

/** Custom contract errors → short Turkish explanations shown in toasts and forms. */
const CONTRACT_ERRORS: Record<string, string> = {
  InvalidTerms: "Koşullar geçersiz ya da süresi dolmuş (tutar, hak birimi, son tarih veya teklif kimliği).",
  InvalidDecision: "Bu aşamada karar verecek payın yok ya da inceleme süresi doldu.",
  WrongState: "Proje şu an bu işlem için uygun aşamada değil.",
  Unauthorized: "Bu işlem için yetkin yok (yalnızca kurucu ya da raporcu).",
  NotPayable: "Ödenecek bir tutar yok: onay yok, eşik dolmadı ya da zaten ödendi.",
  NoRefund: "İade edilecek bir tutar yok (ya da zaten iade aldın).",
  TransferFailed: "MON transferi alıcı cüzdan tarafından reddedildi.",
  FounderMustBeSender: "Kurucu adresi işlemi gönderen adres olmalı.",
  NonTransferable: "Proje hakları devredilemez (testnet birimi).",
  InsufficientRights: "Toplam hak %100'ü aşamaz; bu teklif kabul edilemez.",
  ReentrancyGuardReentrantCall: "İşlem güvenlik kontrolüne takıldı.",
};

export const FAUCET_URL = "https://faucet.monad.xyz";

/** Best-effort human message for any wallet / RPC / contract error. */
export function explainError(e: unknown): string {
  if (e instanceof BaseError) {
    const reverted = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (reverted instanceof ContractFunctionRevertedError) {
      const name = reverted.data?.errorName;
      if (name && CONTRACT_ERRORS[name]) return CONTRACT_ERRORS[name];
      if (name) return `Kontrat işlemi reddetti: ${name}`;
      if (reverted.reason) return `Kontrat işlemi reddetti: ${reverted.reason}`;
    }
    if (e.walk((x) => x instanceof UserRejectedRequestError)) return "İşlemi cüzdanda iptal ettin.";
    const text = `${e.shortMessage} ${e.details ?? ""}`.toLowerCase();
    if (text.includes("insufficient funds") || text.includes("insufficient balance"))
      return "Gas için yeterli MON yok. Faucet'ten test MON alabilirsin.";
    return e.shortMessage;
  }
  if (e instanceof Error) return e.message;
  return String(e);
}

export function isInsufficientGas(msg?: string) {
  return !!msg && msg.includes("yeterli MON yok");
}
