"use client";
import { useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { useDirectory } from "@/lib/useDirectory";
import { ProjectRow } from "../ProjectRow";
import { Reveal } from "../Reveal";
import { SectionHead } from "../SectionHead";

const PAGE = 6;

export function ProjectList() {
  const { items, loading, configured } = useDirectory();
  // Infinite scroll: render PAGE rows at a time, load more when the sentinel nears the viewport.
  const [visible, setVisible] = useState(PAGE);
  const sentinel = useRef<HTMLDivElement>(null);
  const hasMore = visible < items.length;
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible((v) => v + PAGE), {
      rootMargin: "400px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, visible]);

  return (
    <section id="projeler" className="pb-8 pt-10 md:pt-16">
      <SectionHead
          level={1}
        eyebrow="Projeler"
        lines={["Zincirdeki", <span key="2" className="text-grad">kampanyalar.</span>]}
        lede="Liste doğrudan zincirden okunur: durum, aşama, toplanan tutar. Bir projeye tıkla, kasasını aç."
      />

      {!configured ? (
        <Empty title="Kontrat adresi tanımlı değil" text="NEXT_PUBLIC_FACTORY değerini deploy çıktısından .env.local dosyasına ekleyin." />
      ) : !loading && items.length === 0 ? (
        <Empty title="Henüz proje yok" text="Factory üzerinden oluşturulan projeler burada görünecek." />
      ) : (
        <ul className="mt-12 flex flex-col gap-4 md:mt-16">
          {items.slice(0, visible).map((p, i) => (
            <Reveal as="li" key={p.address} delay={(i % PAGE) * 60}>
              <ProjectRow p={p} index={i} />
            </Reveal>
          ))}
        </ul>
      )}
      {hasMore && (
        <div ref={sentinel} className="flex justify-center py-10 text-muted">
          <LoaderCircle className="size-5 animate-spin" strokeWidth={1.75} />
        </div>
      )}
    </section>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <Reveal className="neu mt-12 p-8 md:mt-16 md:p-10">
      <p className="font-display text-xl font-semibold">{title}</p>
      <p className="mt-2 max-w-md text-[15px] leading-[1.65] text-muted">{text}</p>
    </Reveal>
  );
}
