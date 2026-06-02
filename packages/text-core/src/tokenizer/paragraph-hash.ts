/**
 * Paragraph content hashing for proofread stale-range detection (FR-004).
 *
 * The proofread route requires a stable, content-derived ID per paragraph so
 * the client can detect when a proposal's source paragraph has changed
 * between request and accept time. We use SHA-1 short-hash + byte-offset:
 *
 *   paragraphId = "<8-char-prefix-of-sha1>:<startOffset>"
 *
 * Same text at different offsets → different IDs (offset disambiguates
 * collisions in the same doc). The 8-char prefix is taken from the full
 * SHA-1 hex digest of the normalized text — short enough to be cheap to
 * compare in tooltips/logs, wide enough that real-world collisions need
 * intentional construction.
 *
 * Normalization (`normalizeForHash`) collapses whitespace runs to a single
 * space, trims, and lowercases. This is intentionally aggressive: we want
 * cosmetic edits (extra spaces, case toggles) to be treated as the same
 * paragraph for cache + outdated detection.
 *
 * Implementation: prefers Web Crypto (`crypto.subtle.digest`) so the same
 * code path runs in browser + worker contexts; falls back to `node:crypto`
 * in non-browser environments (vitest jsdom + node).
 */

const WHITESPACE_RUN_RE = /\s+/g;

export function normalizeForHash(text: string): string {
  return text.replace(WHITESPACE_RUN_RE, " ").trim().toLowerCase();
}

function toHex(buffer: ArrayBuffer): string {
  const view = new Uint8Array(buffer);
  let hex = "";
  for (let i = 0; i < view.length; i++) {
    const byte = view[i]!;
    hex += byte.toString(16).padStart(2, "0");
  }
  return hex;
}

async function digestSha1Web(text: string): Promise<string> {
  const encoder = new TextEncoder();
  const buffer = await crypto.subtle.digest("SHA-1", encoder.encode(text));
  return toHex(buffer);
}

async function digestSha1Node(text: string): Promise<string> {
  // `node:crypto` is available in vitest's default node + jsdom envs.
  const { createHash } = await import("node:crypto");
  return createHash("sha1").update(text, "utf8").digest("hex");
}

const hasWebCrypto =
  typeof globalThis !== "undefined" &&
  typeof (globalThis as { crypto?: { subtle?: SubtleCrypto } }).crypto?.subtle
    ?.digest === "function";

/** Full SHA-1 hex digest of `normalizeForHash(text)`. */
export async function paragraphHash(text: string): Promise<string> {
  const normalized = normalizeForHash(text);
  return hasWebCrypto ? digestSha1Web(normalized) : digestSha1Node(normalized);
}

/** First 8 hex chars of a SHA-1 hash. */
export function paragraphIdShort(hash: string): string {
  return hash.slice(0, 8);
}

/**
 * Compose the wire-format paragraph ID: `<8-char-prefix>:<startOffset>`.
 * `hash` may be a full SHA-1 or already a short prefix; both work.
 */
export function paragraphId(input: {
  hash: string;
  startOffset: number;
}): string {
  return `${paragraphIdShort(input.hash)}:${input.startOffset}`;
}
