/**
 * Regression guard: bans raw `\b` ASCII word boundaries in rule source files.
 *
 * JavaScript's `\b` only treats `[A-Za-z0-9_]` as word chars, which produces
 * false positives for Kriolu text containing non-ASCII letters (e.g. `sa`
 * matched inside `saúdi`). Use `unicodeWord` / `UNICODE_WORD_BEFORE` /
 * `UNICODE_WORD_AFTER` from `../regex-utils.ts` instead.
 *
 * Context: docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md
 */

import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RULES_DIR = dirname(fileURLToPath(import.meta.url));

function findOffenders(probe: RegExp, message: string): string {
  const offenders: string[] = [];

  for (const name of readdirSync(RULES_DIR)) {
    if (!name.endsWith(".ts")) continue;
    if (name.endsWith(".test.ts")) continue;

    const source = readFileSync(join(RULES_DIR, name), "utf8");
    const lines = source.split("\n");

    lines.forEach((rawLine, i) => {
      // Strip single-line comments so docstrings mentioning the pattern don't trip.
      const code = rawLine.replace(/\/\/.*$/, "");
      if (probe.test(code)) {
        offenders.push(`${name}:${i + 1}: ${rawLine.trim()}`);
      }
    });
  }

  return offenders.length === 0
    ? ""
    : `${message}\nOffenders:\n${offenders.join("\n")}`;
}

describe("rules/*.ts uses Unicode-aware word boundaries", () => {
  it("contains no raw `\\b` regex token in rule source", () => {
    const failure = findOffenders(
      /\\b/,
      "Found raw \\b usages in rules/. Use unicodeWord() / UNICODE_WORD_BEFORE / UNICODE_WORD_AFTER from ../regex-utils.ts instead."
    );
    expect(failure, failure).toBe("");
  });

  it("contains no inline `\\p{L}\\p{N}_` lookarounds in rule source", () => {
    const failure = findOffenders(
      /\\p\{L\}\\p\{N\}_/,
      "Found inline Unicode-boundary literal in rules/. Use unicodeWord() / UNICODE_WORD_BEFORE / UNICODE_WORD_AFTER from ../regex-utils.ts instead — keep the abstraction in one place."
    );
    expect(failure, failure).toBe("");
  });
});
