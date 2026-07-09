import type { SentenceInfo } from "./types.js";

/**
 * Known abbreviations that should NOT be treated as sentence boundaries
 * when followed by a period. Checked case-insensitively.
 */
const ABBREVIATIONS = new Set(["sr", "sra", "dr", "etc", "ex", "p", "fig"]);

/**
 * Extracts the word immediately preceding a given position in the text.
 * Returns the lowercase word, or an empty string if no word is found.
 */
function precedingWord(text: string, dotIndex: number): string {
  let end = dotIndex;
  // Walk backwards over any non-alpha, non-digit chars that might be right before the dot
  // Actually, the dot is at dotIndex; we want the word right before dotIndex.
  let i = dotIndex - 1;
  while (i >= 0 && text[i] === " ") {
    i--;
  }
  end = i + 1;
  while (i >= 0 && /[a-zA-ZÀ-ÿ]/.test(text[i]!)) {
    i--;
  }
  const start = i + 1;
  if (start >= end) return "";
  return text.slice(start, end).toLowerCase();
}

/**
 * Segments input text into sentences using a state-machine scan.
 *
 * Rules:
 * - Splits on `.` `!` `?` followed by whitespace or end-of-string
 * - Abbreviations (sr, sra, dr, etc, ex, p, fig) are NOT boundaries
 * - Decimal numbers (digit.digit) are NOT boundaries
 * - Ellipsis (3+ dots) is treated as ONE boundary
 * - Consecutive end-punctuation (?!, !!, etc.) is treated as single boundary
 * - No final punctuation → entire input is one sentence
 * - Empty/whitespace-only → returns []
 * - Sentence text INCLUDES trailing punctuation
 */
export function segmentSentences(text: string): SentenceInfo[] {
  // Handle empty/whitespace-only input
  if (!text || !text.trim()) {
    return [];
  }

  const sentences: SentenceInfo[] = [];
  const len = text.length;
  let sentenceStart = -1; // will be set to the first non-whitespace char
  let i = 0;

  // Skip leading whitespace to find the start of the first sentence
  while (i < len && /\s/.test(text[i]!)) {
    i++;
  }
  if (i >= len) return [];
  sentenceStart = i;

  while (i < len) {
    const ch = text[i];

    if (ch === ".") {
      // Check for ellipsis (3+ dots)
      if (i + 1 < len && text[i + 1] === ".") {
        // Consume all consecutive dots
        let dotsEnd = i;
        while (dotsEnd < len && text[dotsEnd] === ".") {
          dotsEnd++;
        }
        const dotCount = dotsEnd - i;
        if (dotCount >= 3) {
          // Ellipsis: this IS a sentence boundary
          // Check if followed by whitespace or end-of-string
          if (dotsEnd >= len || /\s/.test(text[dotsEnd]!)) {
            const sentenceText = text.slice(sentenceStart, dotsEnd).trim();
            if (sentenceText) {
              // Find exact trimmed start
              let trimStart = sentenceStart;
              while (trimStart < dotsEnd && /\s/.test(text[trimStart]!)) {
                trimStart++;
              }
              sentences.push({
                index: sentences.length,
                text: sentenceText,
                start: trimStart,
                end: dotsEnd,
              });
            }
            // Skip whitespace to next sentence
            i = dotsEnd;
            while (i < len && /\s/.test(text[i]!)) {
              i++;
            }
            sentenceStart = i;
            continue;
          } else {
            // Ellipsis not followed by whitespace/end: not a boundary, skip dots
            i = dotsEnd;
            continue;
          }
        }
        // Two dots: not ellipsis, not a standard boundary, just advance
        i = dotsEnd;
        continue;
      }

      // Check for decimal: digit.digit
      if (
        i > 0 &&
        i + 1 < len &&
        /\d/.test(text[i - 1]!) &&
        /\d/.test(text[i + 1]!)
      ) {
        i++;
        continue;
      }

      // Check for abbreviation
      const word = precedingWord(text, i);
      if (word && ABBREVIATIONS.has(word)) {
        i++;
        continue;
      }

      // Regular period: check if followed by whitespace or end-of-string
      if (i + 1 >= len || /\s/.test(text[i + 1]!)) {
        const endPos = i + 1;
        const sentenceText = text.slice(sentenceStart, endPos).trim();
        if (sentenceText) {
          let trimStart = sentenceStart;
          while (trimStart < endPos && /\s/.test(text[trimStart]!)) {
            trimStart++;
          }
          sentences.push({
            index: sentences.length,
            text: sentenceText,
            start: trimStart,
            end: endPos,
          });
        }
        i = endPos;
        while (i < len && /\s/.test(text[i]!)) {
          i++;
        }
        sentenceStart = i;
        continue;
      }

      // Period not followed by whitespace/end: not a boundary
      i++;
      continue;
    }

    if (ch === "!" || ch === "?") {
      // Consume consecutive end punctuation (!, ?, or mixed)
      let punctEnd = i;
      while (
        punctEnd < len &&
        (text[punctEnd] === "!" || text[punctEnd] === "?")
      ) {
        punctEnd++;
      }

      // Check if followed by whitespace or end-of-string
      if (punctEnd >= len || /\s/.test(text[punctEnd]!)) {
        const sentenceText = text.slice(sentenceStart, punctEnd).trim();
        if (sentenceText) {
          let trimStart = sentenceStart;
          while (trimStart < punctEnd && /\s/.test(text[trimStart]!)) {
            trimStart++;
          }
          sentences.push({
            index: sentences.length,
            text: sentenceText,
            start: trimStart,
            end: punctEnd,
          });
        }
        i = punctEnd;
        while (i < len && /\s/.test(text[i]!)) {
          i++;
        }
        sentenceStart = i;
        continue;
      }

      // Not followed by whitespace/end: skip
      i = punctEnd;
      continue;
    }

    i++;
  }

  // Handle remaining text (no final punctuation)
  if (sentenceStart < len) {
    const sentenceText = text.slice(sentenceStart).trim();
    if (sentenceText) {
      let trimStart = sentenceStart;
      while (trimStart < len && /\s/.test(text[trimStart]!)) {
        trimStart++;
      }
      let trimEnd = len;
      while (trimEnd > trimStart && /\s/.test(text[trimEnd - 1]!)) {
        trimEnd--;
      }
      sentences.push({
        index: sentences.length,
        text: sentenceText,
        start: trimStart,
        end: trimEnd,
      });
    }
  }

  return sentences;
}

/**
 * Segment `text` into sentences and project to their raw texts.
 *
 * The `SentenceInfo[]` → `string[]` projection every TM caller needs; lives
 * here so ingestion, retrieval, and the eval harness can't drift apart.
 * Whitespace-only input yields `[]`, matching `segmentSentences`.
 */
export function segmentSentenceTexts(text: string): string[] {
  return segmentSentences(text).map((s) => s.text);
}
