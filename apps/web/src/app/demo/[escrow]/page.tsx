import { notFound } from "next/navigation";
import { isAddress } from "viem";
import { NativeProject } from "./NativeProject";

export default async function Project({params}:{params: Promise<{escrow:string}>}) {
  const { escrow } = await params;
  if(process.env.LOCAL_DEMO !== "1" || !isAddress(escrow)) notFound();
  return <NativeProject escrow={escrow}/>;
}
