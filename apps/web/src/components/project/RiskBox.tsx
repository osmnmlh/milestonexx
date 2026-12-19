import { ShieldAlert } from "lucide-react";

export function RiskBox() {
  return (
    <div className="neu p-6 md:p-8">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-xl bg-warn-soft text-warn">
          <ShieldAlert className="size-[18px]" strokeWidth={1.9} />
        </span>
        <p className="font-display text-lg font-bold tracking-[-0.02em]">Riskleri bil</p>
      </div>
      <ul className="mt-5 space-y-3 text-[13px] leading-relaxed text-muted">
        <li>
          <b className="font-medium text-ink-2">Bireysel onay:</b> Her yatırımcı yalnızca kendi payını onaylar. Bir aşamanın
          asgari onay bütçesi dolmazsa ödeme olmaz ve kesinleşmemiş para iade edilebilir. Eşik, kurucunun kontrol ettiği bir
          cüzdanla da doldurulabilir; kurucuyu ve kanıtı kendin değerlendir.
        </li>
        <li>
          <b className="font-medium text-ink-2">Çıkış:</b> Retle ya da korumalı durumlarda (süre aşımı, iptal) iade kesintisizdir.
          Gönüllü çıkışta kesinleşmemiş paydan aşama sırasıyla %5 / %3 / %1 kesilir.
        </li>
        <li>
          <b className="font-medium text-ink-2">AI raporu:</b> Yalnızca tavsiyedir; ödeme yetkisi yoktur ve doğruluğu garanti
          edilmez.
        </li>
        <li>
          <b className="font-medium text-ink-2">Süreler:</b> Fonlama ve teslim süreleri kaçarsa herkes projeyi iptal edebilir.
          Onaylanmış ödemeler kesindir, geri alınamaz.
        </li>
        <li>
          <b className="font-medium text-ink-2">Kanıt:</b> Hash, kurucunun belgeye bağlılığını kanıtlar; işin kalitesini değil.
        </li>
        <li>
          <b className="font-medium text-ink-2">Testnet:</b> Proje hakları devredilemez testnet birimleridir; hisse, yatırım ya
          da getiri vaadi değildir.
        </li>
      </ul>
    </div>
  );
}
