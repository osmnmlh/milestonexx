import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { notFound } from "next/navigation";
import { DeployPanel } from "./DeployPanel";

export const dynamic = "force-dynamic";

export default async function Demo() {
  if (process.env.LOCAL_DEMO !== "1") notFound();
  const path = resolve(process.cwd(), "../../contracts/out/ProjectFactory.sol/ProjectFactory.json");
  const artifact = JSON.parse(await readFile(path, "utf8"));
  return <DeployPanel bytecode={artifact.bytecode.object} runtime={artifact.deployedBytecode.object} />;
}
