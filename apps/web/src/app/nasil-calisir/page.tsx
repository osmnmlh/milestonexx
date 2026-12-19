import type { Metadata } from "next";
import { HowItWorks } from "@/components/home/HowItWorks";
import { NextPage } from "@/components/NextPage";

export const metadata: Metadata = { title: "Nasıl çalışır · MilestoneX" };

export default function NasilCalisirPage() {
  return (
    <>
      <HowItWorks />
      <NextPage href="/projeler" title="Projeler" text="Zincirdeki kampanyalara göz at, bir projenin kasasını aç." />
    </>
  );
}
