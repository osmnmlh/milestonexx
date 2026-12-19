import { BadgeCheck, FileCheck2, KeyRound, Scale, Undo2, Zap } from "lucide-react";
import { EscrowScene } from "../Illustrations";
import { Reveal } from "../Reveal";
import { SectionHead } from "../SectionHead";
import { IconWell } from "../ui";

const SERVICES = [
  {
    icon: KeyRound,
    title: "Proje başına kasa",
    text: "Her projenin kendi escrow kontratı var. Para kurucunun cüzdanına değil, kurallara emanet.",
  },
  {
    icon: Scale,
    title: "Destekçi onayı",
    text: "Her aşamayı destekçiler onaylar. Oy ağırlığı katkıyla orantılı, sonucu herkes sonuçlandırabilir.",
  },
  {
    icon: BadgeCheck,
    title: "Haklar parayla gelir",
    text: "Proje hakları yalnızca para serbest kaldıkça oluşur. Ödeme ve hak aynı işlemde yazılır.",
  },
  {
    icon: Undo2,
    title: "Harcanmamış kısım geri",
    text: "Proje durursa her destekçi kalan paydaki payını kendisi çeker. Kimseyi beklemez.",
  },
  {
    icon: FileCheck2,
    title: "Kanıtla ilerle",
    text: "Kurucu her aşamada kanıt bağlantısını ve hash'ini zincire yazar. Herkes aynı belgeye bakar.",
  },
  {
    icon: Zap,
    title: "Küçük katkı, gerçek söz",
    text: "Monad'da düşük ücret ve hızlı kesinlik sayesinde küçük bir katkı ve tek bir oy bile anlamlı.",
  },
];

export function Services() {
  return (
    <section id="hizmetler" className="pb-8 pt-10 md:pt-16">
      <div className="grid gap-16 lg:grid-cols-[1fr_1.05fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHead
          level={1}
            eyebrow="Neden MilestoneX"
            lines={["Güven kodda,", <span key="2" className="text-grad">söze gerek yok.</span>]}
            lede="Küçük ekipler ile onları destekleyenler arasındaki anlaşmayı akıllı kontratlara taşıyoruz."
          />
          <Reveal delay={120} className="neu mt-10 overflow-hidden p-4 md:p-6">
            <EscrowScene mode="lock" className="h-auto w-full" />
            <p className="px-2 pb-2 text-center text-[13px] text-muted">Her pay aynı kasada kilitlenir, aşama onaylanana kadar bekler.</p>
          </Reveal>
        </div>
        <ul className="flex flex-col gap-4">
          {SERVICES.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 50}>
              <div className="neu-soft neu-hover group flex items-start gap-5 p-6">
                <IconWell className="transition-colors duration-200 group-hover:bg-accent group-hover:text-white">
                  <s.icon className="size-5" strokeWidth={1.9} />
                </IconWell>
                <div>
                  <h3 className="font-display text-[19px] font-bold tracking-[-0.02em]">{s.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-[1.65] text-muted">{s.text}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
