import { sha256, stringToHex, zeroHash } from "viem";
import type { Report, ReviewContext } from "./frontend-client.mjs";

export function commitUrl(value: string) {
  const match = /^(https:\/\/github\.com\/[\w-]{1,39}\/([\w.-]{1,100})\/commit\/)([a-f0-9]{40})\/?$/i.exec(value);
  if (!match || [".", ".."].includes(match[2])) return null;
  return match[1] + match[3].toLowerCase();
}

// Render only the committed bytes, never the unsigned parallel "report" object.
export function verifyReview(result: Report, context: ReviewContext, anchor: string) {
  const hash = sha256(stringToHex(result.canonicalJson));
  if (result.hashAlgorithm !== "sha256" || hash !== result.hash || (anchor !== zeroHash && hash !== anchor)) {
    throw new Error("REPORT_HASH_MISMATCH");
  }
  const review: Report["report"] = JSON.parse(result.canonicalJson);
  if (review.schema !== "milestonex-review-v1" || review.chainId !== 10143 ||
      review.project !== context.project.toLowerCase() || review.milestone !== context.milestone ||
      !commitUrl(context.evidenceUrl) || review.evidenceUrl !== commitUrl(context.evidenceUrl) ||
      review.advisoryOnly !== true || typeof review.limitation !== "string" ||
      !Array.isArray(review.findings) || !review.findings.length ||
      !review.findings.every(f => ["positive","negative","unknown"].includes(f.status) &&
        typeof f.criterion === "string" && typeof f.explanation === "string" &&
        Array.isArray(f.sources) && f.sources.every(s => typeof s.path === "string" && s.url === review.evidenceUrl))) {
    throw new Error("REPORT_CONTEXT_MISMATCH");
  }
  return { review, hash, anchored: anchor !== zeroHash };
}
