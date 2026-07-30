#!/usr/bin/env node
/**
 * Phase 3 probe: dump signal data for all variant strings so we can eyeball
 * whether the proposed heuristics actually separate the population.
 *
 * Run: node scripts/audit/probe-variants.mjs
 * Output: arkhe/audit/variant-probe.csv
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const WORDLIST_PATH = resolve(
  process.cwd(),
  "packages/text-core/src/alupec/alupec-wordlist.json"
);
const OUT_PATH = resolve(process.cwd(), "arkhe/audit/variant-probe.csv");

const wordlist = JSON.parse(readFileSync(WORDLIST_PATH, "utf-8"));
const wordSet = new Set(wordlist.entries.map((e) => e.word.toLowerCase()));

/**
 * Sanpajudu (Barlavento) ↔ Badiu (Sotavento) phonological signals.
 * A variant must exhibit at least one of these to be auto-tagged `dialect`.
 */
const SIGNAL_RULES = [
  // Substring substitutions anywhere in the word
  { kind: "sub", from: "dj", to: "lh", label: "dj<->lh" },
  { kind: "sub", from: "dj", to: "l", label: "dj<->l" },
  { kind: "sub", from: "tx", to: "ch", label: "tx<->ch" },
  { kind: "sub", from: "pr", to: "pl", label: "pr<->pl" },
  { kind: "sub", from: "br", to: "bl", label: "br<->bl" },
  // Final-vowel patterns (Sanpajudu retains, Badiu raises/drops)
  { kind: "final-pair", from: "i", to: "e", label: "final:i<->e" },
  { kind: "final-pair", from: "u", to: "o", label: "final:u<->o" },
  // Final-vowel drop (Sanpajudu often drops final unstressed -u, -i)
  { kind: "final-drop", vowel: "u", label: "final:drop-u" },
  { kind: "final-drop", vowel: "i", label: "final:drop-i" },
  { kind: "final-drop", vowel: "a", label: "final:drop-a" },
];

function stripAccents(s) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

/**
 * Detect which phonological rules can transform `a` into `b` (or vice versa).
 * Returns the list of rule labels that fire AND would actually reduce distance.
 */
function detectRuleHits(a, b) {
  const hits = [];
  const baseDist = levenshtein(a, b);
  for (const rule of SIGNAL_RULES) {
    const candidates = [];
    if (rule.kind === "sub") {
      if (a.includes(rule.from))
        candidates.push(a.replaceAll(rule.from, rule.to));
      if (a.includes(rule.to))
        candidates.push(a.replaceAll(rule.to, rule.from));
    } else if (rule.kind === "final-pair") {
      if (a.endsWith(rule.from)) candidates.push(a.slice(0, -1) + rule.to);
      if (a.endsWith(rule.to)) candidates.push(a.slice(0, -1) + rule.from);
    } else if (rule.kind === "final-drop") {
      if (a.endsWith(rule.vowel)) candidates.push(a.slice(0, -1));
      if (b.endsWith(rule.vowel)) candidates.push(a + rule.vowel);
    }
    for (const cand of candidates) {
      if (levenshtein(cand, b) < baseDist) {
        hits.push(rule.label);
        break;
      }
    }
  }
  return [...new Set(hits)];
}

/**
 * Accent-only signal: strings differ ONLY by diacritics.
 */
function isAccentOnly(a, b) {
  return a !== b && stripAccents(a) === stripAccents(b);
}

function classify({
  inWordSet,
  raw,
  lenRatio,
  ruleHits,
  accentOnly,
  sharedFirst,
}) {
  if (inWordSet) return "reject:in-wordset";
  if (accentOnly) return "dialect:accent-only";
  if (lenRatio > 0.4) return "reject:length-ratio";
  if (!sharedFirst) return "reject:diff-first-letter";
  // Require BOTH a phonological signal AND short distance to claim dialect
  if (ruleHits.length > 0 && raw <= 2) return "dialect:rule";
  if (ruleHits.length > 0 && raw <= 4) return "unsure:rule-medium";
  if (raw <= 2) return "unsure:close-no-rule";
  return "reject:far-no-rule";
}

const rows = [];
let variantCount = 0;
for (const entry of wordlist.entries) {
  if (!entry.variants || entry.variants.length === 0) continue;
  for (const variant of entry.variants) {
    variantCount++;
    const a = entry.word.toLowerCase();
    const b = variant.toLowerCase();
    const inWordSet = wordSet.has(b);
    const raw = levenshtein(a, b);
    const maxLen = Math.max(a.length, b.length);
    const lenRatio = maxLen === 0 ? 0 : Math.abs(a.length - b.length) / maxLen;
    const ruleHits = detectRuleHits(a, b);
    const accentOnly = isAccentOnly(a, b);
    const sharedFirst = stripAccents(a)[0] === stripAccents(b)[0];
    const tag = classify({
      inWordSet,
      raw,
      lenRatio,
      ruleHits,
      accentOnly,
      sharedFirst,
    });
    rows.push({
      parent: entry.word,
      variant,
      english: entry.english,
      pos: entry.pos ?? "",
      parentDialect: entry.dialect,
      inWordSet,
      raw,
      lenRatio: lenRatio.toFixed(2),
      accentOnly,
      sharedFirst,
      ruleHits: ruleHits.join("|"),
      tag,
    });
  }
}

const HEADER = [
  "parent",
  "variant",
  "english",
  "pos",
  "parent_dialect",
  "in_wordset",
  "raw_distance",
  "len_ratio",
  "accent_only",
  "shared_first",
  "rule_hits",
  "tag",
];

function csvEscape(v) {
  const s = String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

const lines = [HEADER.join(",")];
for (const r of rows) {
  lines.push(
    [
      r.parent,
      r.variant,
      r.english,
      r.pos,
      r.parentDialect,
      r.inWordSet,
      r.raw,
      r.lenRatio,
      r.accentOnly,
      r.sharedFirst,
      r.ruleHits,
      r.tag,
    ]
      .map(csvEscape)
      .join(",")
  );
}

writeFileSync(OUT_PATH, lines.join("\n"), "utf-8");

const tagCounts = rows.reduce((acc, r) => {
  acc[r.tag] = (acc[r.tag] ?? 0) + 1;
  return acc;
}, {});

console.log(
  `Wrote ${rows.length} variant rows (${variantCount} variants from ${rows.length} parent links) to ${OUT_PATH}`
);
console.log("Tag distribution:");
for (const [tag, count] of Object.entries(tagCounts).sort(
  (a, b) => b[1] - a[1]
)) {
  const pct = ((count / rows.length) * 100).toFixed(1);
  console.log(`  ${tag.padEnd(28)} ${String(count).padStart(5)}  ${pct}%`);
}

// Sanity check examples
console.log("\nKnown noise cases (should be rejected):");
for (const target of [
  ["abajour", "konki"],
  ["abastesi", "ainda"],
]) {
  const r = rows.find((r) => r.parent === target[0] && r.variant === target[1]);
  console.log(`  ${target[0]}/${target[1]}:`, r ? r.tag : "NOT FOUND");
}
