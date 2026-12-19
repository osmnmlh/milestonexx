import type { Metadata } from "next";
import { Services } from "@/components/home/Services";
import { NextPage } from "@/components/NextPage";

export const metadata: Metadata = { title: "Hizmetler · MilestoneX" };

export default function HizmetlerPage() {
  return (
    <>
      <Services />
      <NextPage href="/nasil-calisir" title="Nasıl çalışır" text="Fonlamadan iadeye dört adım, hepsi zincirde." />
    </>
  );
}
