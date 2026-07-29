import type { Token } from "./types.js";

/**
 * Set of characters treated as punctuation for detachment.
 */
const PUNCT_CHARS = new Set([
  ".",
  ",",
  ";",
  ":",
  "!",
  "?",
  "(",
  ")",
  "[",
  "]",
  '"',
  "'",
]);

/**
 * Check whether a character is a "word" character (not punctuation, not whitespace).
 */
function isWordChar(ch: string): boolean {
  return !PUNCT_CHARS.has(ch) && ch.trim().length > 0;
}

/**
 * Tokenize text into word and punctuation tokens.
 *
 * Splits on whitespace, then detaches leading/trailing punctuation from each
 * chunk. Apostrophes are kept attached when they appear within or immediately
 * after word characters (e.g. "N'" or "don't").
 *
 * @param text - The input string to tokenize
 * @returns Array of Token objects with correct offsets
 */
export function tokenizeWords(text: string): Token[] {
  if (!text || !text.trim()) return [];

  const tokens: Token[] = [];
  const chunkPattern = /\S+/g;
  let match: RegExpExecArray | null;

  while ((match = chunkPattern.exec(text)) !== null) {
    const chunk = match[0];
    const chunkStart = match.index;

    tokenizeChunk(chunk, chunkStart, tokens);
  }

  return tokens;
}

/**
 * Process a single whitespace-delimited chunk, splitting it into leading
 * punctuation, a word core, and trailing punctuation tokens.
 */
function tokenizeChunk(
  chunk: string,
  chunkStart: number,
  tokens: Token[]
): void {
  // Determine leading punctuation boundary
  let leadEnd = 0;
  while (leadEnd < chunk.length && PUNCT_CHARS.has(chunk[leadEnd]!)) {
    // Special case: apostrophe followed by a word character is NOT leading punct
    // — it starts the word (e.g. the apostrophe in 'hello should detach, but
    // if there were a case like 'N then the apostrophe would detach).
    // Actually: a leading apostrophe IS detached unless it is the ONLY leading
    // punct AND the rest starts with a word char AND... no. The spec says:
    // 'hello → [', hello]. So apostrophe IS detached when leading.
    // But "N'" → the apostrophe is trailing and should stay.
    // So for leading, we just consume all punct chars including apostrophes.
    leadEnd++;
  }

  // Determine trailing punctuation boundary
  let trailStart = chunk.length;
  while (trailStart > leadEnd && PUNCT_CHARS.has(chunk[trailStart - 1]!)) {
    // Special case: don't detach trailing apostrophe if preceded by word char(s)
    // Examples: N' → keep apostrophe with word; don't → keep apostrophe with word
    if (chunk[trailStart - 1] === "'") {
      // Check if there's a word character before this position
      const beforeIdx = trailStart - 2;
      if (beforeIdx >= leadEnd && isWordChar(chunk[beforeIdx]!)) {
        // Apostrophe is part of the word — stop consuming trailing punct here
        break;
      }
    }
    trailStart--;
  }

  // If the entire chunk is punctuation (leadEnd reached trailStart or beyond)
  if (leadEnd >= trailStart) {
    // Entire chunk is punctuation — emit as a single punctuation token
    tokens.push({
      text: chunk,
      start: chunkStart,
      end: chunkStart + chunk.length,
      type: "punctuation",
    });
    return;
  }

  // Emit leading punctuation tokens (each individual punct char)
  // Actually, we should group consecutive same-type punct? The spec says
  // clusters like "..." and "?!" are single tokens. Let's group consecutive
  // leading punct into one token since they're all punctuation anyway.
  if (leadEnd > 0) {
    const leadText = chunk.slice(0, leadEnd);
    tokens.push({
      text: leadText,
      start: chunkStart,
      end: chunkStart + leadEnd,
      type: "punctuation",
    });
  }

  // Emit word token (the middle part)
  const wordText = chunk.slice(leadEnd, trailStart);
  tokens.push({
    text: wordText,
    start: chunkStart + leadEnd,
    end: chunkStart + trailStart,
    type: "word",
  });

  // Emit trailing punctuation token (grouped as single token)
  if (trailStart < chunk.length) {
    const trailText = chunk.slice(trailStart);
    tokens.push({
      text: trailText,
      start: chunkStart + trailStart,
      end: chunkStart + chunk.length,
      type: "punctuation",
    });
  }
}
