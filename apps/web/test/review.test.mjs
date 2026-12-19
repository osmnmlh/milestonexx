import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { zeroHash } from "viem";
import { verifyReview, commitUrl } from "../src/lib/verifyReview.ts";
import { createAIClient } from "../src/lib/frontend-client.mjs";

const context = { project: "0x" + "1".repeat(40), milestone: 0,
  evidenceUrl: "https://github.com/example/demo/commit/" + "a".repeat(40) };
const report = { ...context, advisoryOnly: true, chainId: 10143, schema: "milestonex-review-v1",
  limitation: "Örnek", findings: [{ criterion: "Teslim", status: "unknown", explanation: "Eksik", sources: [] }] };
const canonicalJson = JSON.stringify(report);
const hash = "0x" + createHash("sha256").update(canonicalJson).digest("hex");
const envelope = { hash, hashAlgorithm: "sha256", canonicalJson, report: { ...report, advisoryOnly: false } };

test("render only verified canonical bytes and distinguish optional anchors", () => {
  assert.equal(verifyReview(envelope, context, hash).review.advisoryOnly, true);
  assert.equal(verifyReview(envelope, context, hash).anchored, true);
  assert.equal(verifyReview(envelope, context, zeroHash).anchored, false);
});
test("ignore incorrect content or on-chain digest", () => {
  assert.throws(() => verifyReview({ ...envelope, canonicalJson: canonicalJson + " " }, context, hash));
  assert.throws(() => verifyReview(envelope, context, "0x" + "f".repeat(64)));
});
test("bind a report to the exact project, phase and commit", () => {
  for (const patch of [{ project: "0x" + "2".repeat(40) }, { milestone: 1 },
      { evidenceUrl: context.evidenceUrl.slice(0, -1) + "1" }]) {
    assert.throws(() => verifyReview(envelope, { ...context, ...patch }, hash));
  }
  assert.equal(commitUrl("https://example.org/video"), null);
});
test("missing report is distinct from unavailable service", async () => {
  const client = createAIClient("http://localhost", async () =>
    Response.json({error: "REPORT_NOT_FOUND"}, { status: 404 }));
  assert.equal(await client.getReview(context), null);
  const unavailable = createAIClient("http://localhost", async () => { throw new Error(); });
  await assert.rejects(unavailable.getReview(context), /SERVICE_UNAVAILABLE/);
});
