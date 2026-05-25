/**
 * Brand and proper-noun allowlist consulted by rules that would otherwise
 * misfire on capitalized foreign tokens (e.g. CH_TO_TX flagging `ChatGPT`).
 *
 * Entries are lowercase; lookup is case-insensitive. Downstream tools (the
 * kriolu-proofread skill, the VS Code extension) can compose against this
 * set rather than forking it.
 *
 * Seed list comes from the 2026-05 intro-Python field retrospective:
 * docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md
 */
export const PROPER_NOUNS: ReadonlySet<string> = new Set([
  "chatgpt",
  "chrome",
  "cherokee",
  "chia",
  "chicago",
  "chechen",
  // c/q-elimination brand/place carve-outs (spec 046, FR-001)
  "cabo",
  "cisco",
]);

export function isProperNoun(token: string): boolean {
  if (!token) return false;
  return PROPER_NOUNS.has(token.toLowerCase());
}
