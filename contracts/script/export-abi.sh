#!/usr/bin/env bash
# Keep the v0 web client isolated until the #29 migration is ready.
set -euo pipefail
cd "$(dirname "$0")/.."
forge build "$@"
node --input-type=module <<'NODE'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const output = '../apps/web/src/abi/v1';
mkdirSync(output, { recursive: true });
for (const name of ['ProjectFactory', 'MilestoneEscrow', 'ProjectRights']) {
  const { abi } = JSON.parse(readFileSync(`out/${name}.sol/${name}.json`, 'utf8'));
  if (!Array.isArray(abi) || !abi.length) throw new Error('Missing ABI for ' + name);
  writeFileSync(`${output}/${name}.ts`, `export const ${name}Abi = ${JSON.stringify(abi, null, 2)} as const;\n`);
  console.log('exported v1', name);
}
NODE
