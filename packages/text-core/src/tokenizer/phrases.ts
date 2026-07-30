import type { Token } from "./types.js";

/** Known Kriolu multi-word expressions (lowercase) */
export const MWE_LIST: string[] = [
  "pa modi", // "because"
  "dja ki", // "since"
  "pa ki", // "so that"
  "txeu bes", // "many times"
  "sta ta", // progressive marker (Barlavento)
  "sa ta", // progressive marker (informal)
];

/** MWE entries split into word arrays, sorted by descending word count (longest-match-first) */
const MWE_PATTERNS: string[][] = MWE_LIST.map((mwe) => mwe.split(/\s+/)).sort(
  (a, b) => b.length - a.length
);

/**
 * Detect multi-word expressions in a token list and merge matching
 * consecutive word tokens into single phrase tokens.
 *
 * - Case-insensitive matching; original casing is preserved in merged text
 * - Punctuation tokens between words prevent matching
 * - Input array is never mutated
 */
export function detectPhrases(tokens: Token[]): Token[] {
  const result: Token[] = [];
  let i = 0;

  while (i < tokens.length) {
    let matched = false;

    for (const pattern of MWE_PATTERNS) {
      const n = pattern.length;

      // Not enough tokens remaining
      if (i + n > tokens.length) continue;

      // Check that all candidate tokens are words with matching text
      let isMatch = true;
      for (let j = 0; j < n; j++) {
        const tok = tokens[i + j]!;
        if (tok.type !== "word" || tok.text.toLowerCase() !== pattern[j]!) {
          isMatch = false;
          break;
        }
      }

      if (isMatch) {
        const first = tokens[i]!;
        const last = tokens[i + n - 1]!;
        const mergedText = tokens
          .slice(i, i + n)
          .map((t) => t.text)
          .join(" ");

        result.push({
          text: mergedText,
          start: first.start,
          end: last.end,
          type: "phrase",
        });

        i += n;
        matched = true;
        break;
      }
    }

    if (!matched) {
      result.push(tokens[i]!);
      i++;
    }
  }

  return result;
}
