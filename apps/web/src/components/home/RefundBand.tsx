import { ShieldCheck } from "lucide-react";
import { EscrowScene } from "../Illustrations";
import { MonadMarks } from "../MonadMarks";
import { Reveal } from "../Reveal";
import { SectionHead } from "../SectionHead";

/** The promise that matters most to a backer: unspent money comes back. */
export function RefundBand() {
  return (
    <section className="relative isolate py-16 md:py-20">
      <MonadMarks spots={[{ top: "10%", right: "-3%", size: 200, delay: 2 }, { top: "70%", left: "-4%", size: 120, filled: true }]} />
      <div className="neu grid items-center gap-10 overflow-hidden p-6 md:p-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
        <Reveal className="well order-last rounded-[var(--radius-inner)] p-4 lg:order-first">
          <EscrowScene mode="refund" className="h-auto w-full" />
        </Reveal>
        <div>
          <SectionHead
            eyebrow="Destekçi güvencesi"
            lines={["Plan tutmazsa", <span key="2" className="text-grad">kasa açılır.</span>]}
            lede="Bir aşama reddedilirse proje durur. Harcanmamış her pay, sahibine kendi cüzdanından tek işlemle geri döner. Kimseden izin beklemez."
          />
          <Reveal delay={200} className="mt-8 flex items-center gap-3 text-[14px] font-semibold text-good">
            <ShieldCheck className="size-5" strokeWidth={2} />
            Ödenmiş aşamalar korunur, kalan tutar paylaştırılır.
          </Reveal>
        </div>
      </div>
    </section>
  );
}
