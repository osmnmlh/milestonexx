"use client";
import { CircleDollarSign, FileUp, Vote, Wallet } from "lucide-react";
import { useInView } from "../Reveal";
import { SectionHead } from "../SectionHead";
import { StepsScene } from "../Illustrations";

const STEPS = [
  { icon: Wallet, title: "Fonla", text: "Destekçiler hedefe ulaşana kadar katkı yapar. Hedef dolunca ağırlıklar donar." },
  { icon: FileUp, title: "Kanıt gönder", text: "Kurucu aşamayı bitirir; kanıt bağlantısını ve hash'ini zincire yazar." },
  { icon: Vote, title: "Onayla", text: "Destekçiler katkılarıyla orantılı oy verir. Pencere süreyle sınırlı." },
  { icon: CircleDollarSign, title: "Öde ya da iade et", text: "Onay: ödeme ve haklar tek işlemde. Ret: kalan para destekçiye açılır." },
];

export function HowItWorks() {
  const [ref, inView] = useInView<HTMLDivElement>("0px 0px -20% 0px");
  return (
    <section id="nasil" className="pb-8 pt-10 md:pt-16">
      <SectionHead
          level={1}
        center
        eyebrow="Nasıl çalışır"
        lines={["Dört adım,", <span key="2" className="text-grad">hepsi zincirde.</span>]}
      />
      <div ref={ref} className="neu mt-16 p-6 md:p-12">
        <div className="mx-auto max-w-md">
          <StepsScene className="h-auto w-full" />
        </div>
        <ol className="relative mt-12 grid gap-10 md:grid-cols-4 md:gap-8">
          <span aria-hidden className="well absolute left-[22px] right-[22px] top-[21px] hidden h-1.5 rounded-full md:block">
            <span
              className="block h-full rounded-full bg-[linear-gradient(90deg,var(--color-indigo),var(--color-accent))] transition-[width] duration-[1600ms] ease-[var(--ease-soft)]"
              style={{ width: inView ? "100%" : "0%" }}
            />
          </span>
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className="relative transition-[opacity,transform] duration-700 ease-[var(--ease-spring)]"
              style={{
                opacity: inView ? 1 : 0,
                transform: inView ? "none" : "translateY(14px)",
                transitionDelay: `${200 + i * 260}ms`,
              }}
            >
              <span className="relative z-10 grid size-11 place-items-center rounded-full bg-raised text-accent shadow-[var(--shadow-soft)]">
                <s.icon className="size-5" strokeWidth={1.9} />
              </span>
              <p className="mt-6 text-[12px] font-semibold text-faint tabular">Adım {i + 1}</p>
              <h3 className="mt-1 font-display text-[19px] font-bold tracking-[-0.02em]">{s.title}</h3>
              <p className="mt-2 text-[15px] leading-[1.65] text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
