#!/usr/bin/env node
/**
 * ADR-0011 Phase 1 classifier: sort each variant pair into a typed bucket
 * (dialect_variant / orthographic_variant / synonym / noise / duplicate)
 * and pick a canonical spelling. Output was the source of truth for the
 * Python wordlist regenerator (`extract_dictionary.py`).
 *
 * STATUS: legacy / one-time migration tool. The wordlist is now schema v2 and
 * the flat `entry.variants` field this script consumes was removed. Running
 * against v2 input is rejected (exit 2) to prevent silent zero-row CSVs that
 * would corrupt the downstream wordlist when fed to extract_dictionary.py.
 * Restore a v1 wordlist on a side branch to re-run.
 *
 * Modes:
 *   node scripts/audit/classify-variants.mjs              # full classification → variant-classification.csv
 *   node scripts/audit/classify-variants.mjs --check-truth   # gate against accent-only-32.truth.csv
 *   node scripts/audit/classify-variants.mjs --sample        # stratified 50-row review file
 *
 * Exit codes:
 *   0 — success
 *   1 — truth-set mismatch (--check-truth) or unknown flag
 *   2 — wordlist schema is v2+ (script no longer applicable)
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const WORDLIST_PATH = resolve(
  process.cwd(),
  "packages/text-core/src/alupec/alupec-wordlist.json"
);
const OUT_PATH = resolve(
  process.cwd(),
  "arkhe/audit/variant-classification.csv"
);
const SAMPLE_PATH = resolve(
  process.cwd(),
  "arkhe/audit/variant-validation-sample.csv"
);
const TRUTH_PATH = resolve(
  process.cwd(),
  "arkhe/audit/accent-only-32.truth.csv"
);

const args = new Set(process.argv.slice(2));
const MODE_CHECK_TRUTH = args.has("--check-truth");
const MODE_SAMPLE = args.has("--sample");
const MODE_FULL = !MODE_CHECK_TRUTH && !MODE_SAMPLE;

for (const a of args) {
  if (!["--check-truth", "--sample"].includes(a)) {
    console.error(`Unknown flag: ${a}`);
    process.exit(1);
  }
}

const wordlist = JSON.parse(readFileSync(WORDLIST_PATH, "utf-8"));

// Fail-fast guard: this script consumed the legacy flat `entry.variants` field,
// which was removed when the wordlist moved to schema v2 (typed buckets live in
// `dialect_variants` / `orthographic_variants` / `synonyms`). Without this guard
// the loop below silently skips every entry and writes a header-only CSV, which
// then propagates into extract_dictionary.py and produces an empty-bucket
// wordlist on regeneration.
const schemaVersion = wordlist.schema_version ?? 1;
if (schemaVersion >= 2) {
  console.error(
    [
      `classify-variants.mjs is legacy ADR-0011 Phase 1 migration tooling.`,
      ``,
      `Refusing to run: ${WORDLIST_PATH}`,
      `is schema_version=${schemaVersion}. Typed variants now live on each entry as`,
      `\`dialect_variants\` / \`orthographic_variants\` / \`synonyms\`; the flat`,
      `\`entry.variants\` field this script consumes was removed.`,
      ``,
      `If you need to re-classify, restore a v1 wordlist on a side branch and run`,
      `there. See arkhe/specs/030-adr0011-close/plan.md for the pipeline that`,
      `produced the current v2 wordlist.`,
    ].join("\n")
  );
  process.exit(2);
}

const wordSet = new Set(wordlist.entries.map((e) => e.word.toLowerCase()));
const wordPosMap = new Map(
  wordlist.entries.map((e) => [e.word.toLowerCase(), e.pos ?? null])
);

const SIGNAL_RULES = [
  { kind: "sub", from: "dj", to: "lh", label: "dj<->lh" },
  { kind: "sub", from: "dj", to: "l", label: "dj<->l" },
  { kind: "sub", from: "tx", to: "ch", label: "tx<->ch" },
  { kind: "sub", from: "pr", to: "pl", label: "pr<->pl" },
  { kind: "sub", from: "br", to: "bl", label: "br<->bl" },
  { kind: "final-pair", from: "i", to: "e", label: "final:i<->e" },
  { kind: "final-pair", from: "u", to: "o", label: "final:u<->o" },
  { kind: "final-pair", from: "u", to: "i", label: "final:u<->i" },
  { kind: "final-pair", from: "u", to: "e", label: "final:u<->e" },
  { kind: "final-drop", vowel: "u", label: "final:drop-u" },
  { kind: "final-drop", vowel: "i", label: "final:drop-i" },
  { kind: "final-drop", vowel: "a", label: "final:drop-a" },
  { kind: "apostrophe-elision", label: "apostrophe-elision" },
];

function stripAccents(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function hasAccents(s) {
  return s !== stripAccents(s);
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
    } else if (rule.kind === "apostrophe-elision") {
      // Apostrophe-elision: sanpajudu often elides an internal vowel and marks it
      // with an apostrophe (e.g., bota → b'ta, sigui → s'gui). Detect by stripping
      // the apostrophe from one side; if that strip + a vowel insertion brings
      // the forms within a small edit distance, the rule fires.
      if (a.includes("'")) {
        // Strip apostrophe alone (a → bta from b'ta), then we can also insert any
        // vowel at the apostrophe position to test against b
        candidates.push(a.replaceAll("'", ""));
        for (const v of ["a", "e", "i", "o", "u"]) {
          candidates.push(a.replaceAll("'", v));
        }
      }
      if (b.includes("'")) {
        // Symmetric: insert vowels into b's apostrophe slot, see if any matches a
        for (const v of ["a", "e", "i", "o", "u"]) {
          if (a === b.replaceAll("'", v)) candidates.push(a);
        }
        // Also test the simple strip
        if (a === b.replaceAll("'", "")) candidates.push(a);
      }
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

function isAccentOnly(a, b) {
  return a !== b && stripAccents(a) === stripAccents(b);
}

/**
 * Decide which spelling is canonical.
 * Rule (per Step 2 truth set): prefer the fully unaccented form. If both forms
 * are accented (e.g., kórta/kortá, vólta/voltá), derive canonical by stripping
 * accents from one of them and use the stripped form as canonical.
 */
function pickCanonical(a, b, accentOnly) {
  if (accentOnly) {
    const aHas = hasAccents(a);
    const bHas = hasAccents(b);
    if (aHas && !bHas) return { canonical: b, accented: [a], derived: false };
    if (!aHas && bHas) return { canonical: a, accented: [b], derived: false };
    // Both accented → derive by stripping accents
    const derived = stripAccents(a);
    return { canonical: derived, accented: [a, b], derived: true };
  }
  // Non-accent-only: caller decides; default to parent (a) as canonical
  return { canonical: a, accented: [b], derived: false };
}

/**
 * Classify a (parent, variant) pair into a typed bucket.
 * Returns { bucket, confidence, reason } for the typed-variants schema.
 *
 * Buckets:
 *   - duplicate           : variant already a standalone entry → drop
 *   - orthographic_variant: same word, accent/spelling difference within same dialect
 *   - dialect_variant     : phonological rule fires + short edit distance
 *   - synonym             : different lexeme, related meaning (manual review territory)
 *   - noise               : OCR/extraction garbage
 */
function classify(signals) {
  const {
    inWordSet,
    raw,
    lenRatio,
    ruleHits,
    accentOnly,
    sharedFirst,
    parentPos,
    variantPos,
    sharedFirst3,
  } = signals;

  if (inWordSet) {
    return {
      bucket: "duplicate",
      confidence: 1.0,
      reason: "variant exists as standalone entry",
    };
  }
  if (accentOnly) {
    return {
      bucket: "orthographic_variant",
      confidence: 1.0,
      reason: "accent-only difference",
    };
  }
  if (!sharedFirst) {
    return {
      bucket: "synonym",
      confidence: 0.3,
      reason: "different first letter",
    };
  }
  if (lenRatio > 0.4) {
    return { bucket: "noise", confidence: 0.2, reason: "length ratio > 0.4" };
  }
  if (ruleHits.length > 0 && raw <= 2) {
    return {
      bucket: "dialect_variant",
      confidence: 0.95,
      reason: `rule:${ruleHits.join("|")} dist=${raw}`,
    };
  }
  // Per FR-001: dialect_variant @ 0.70 bucket dropped (was kept-by-rule with raw 3-4).
  // Rule-fires-but-too-far now falls through to the close-no-rule path or to noise.
  if (raw === 1 && sharedFirst3) {
    // Tightened orthographic gate: require dist=1 + shared 3-char prefix + same POS
    // (or unknown variant POS, since variant POS is only resolvable via wordSet
    // and most close-no-rule variants are NOT standalone entries).
    if (variantPos !== null && parentPos !== null && variantPos !== parentPos) {
      return {
        bucket: "synonym",
        confidence: 0.4,
        reason: `pos-mismatch (${parentPos}/${variantPos})`,
      };
    }
    return {
      bucket: "orthographic_variant",
      confidence: 0.6,
      reason: `close-no-rule dist=1 sharedFirst3`,
    };
  }
  return { bucket: "noise", confidence: 0.2, reason: "far-no-rule" };
}

/**
 * If classified as dialect_variant, decide which dialect bucket it belongs to.
 * Returns 'badiu' | 'sanpajudu' | null.
 *
 * Heuristic: dialect_variants is keyed by the dialect the VARIANT belongs to.
 * - parent_dialect=badiu → variant belongs to sanpajudu (the other dialect)
 * - parent_dialect=sanpajudu → variant belongs to badiu
 * - parent_dialect=common → undecidable from data alone; default to sanpajudu
 *   (most variant entries are sanpajudu spellings of common-dialect words per
 *   the original dataset's "see also" column convention).
 */
function pickDialectBucket(parentDialect) {
  if (parentDialect === "badiu") return "sanpajudu";
  if (parentDialect === "sanpajudu") return "badiu";
  return "sanpajudu";
}

// ─────────────────────────────────────────────────────────────────────────────
// Main classification
// ─────────────────────────────────────────────────────────────────────────────

const rows = [];
for (const entry of wordlist.entries) {
  if (!entry.variants || entry.variants.length === 0) continue;
  for (const variant of entry.variants) {
    const a = entry.word.toLowerCase();
    const b = variant.toLowerCase();
    const inWordSet = wordSet.has(b);
    const raw = levenshtein(a, b);
    const maxLen = Math.max(a.length, b.length);
    const lenRatio = maxLen === 0 ? 0 : Math.abs(a.length - b.length) / maxLen;
    const ruleHits = detectRuleHits(a, b);
    const accentOnly = isAccentOnly(a, b);
    const aBase = stripAccents(a);
    const bBase = stripAccents(b);
    const sharedFirst = aBase[0] === bBase[0];
    const sharedFirst3 = aBase.slice(0, 3) === bBase.slice(0, 3);
    const parentPos = entry.pos ?? null;
    const variantPos = wordPosMap.get(b) ?? null;

    const { bucket, confidence, reason } = classify({
      inWordSet,
      raw,
      lenRatio,
      ruleHits,
      accentOnly,
      sharedFirst,
      sharedFirst3,
      parentPos,
      variantPos,
    });

    const canonicalInfo = pickCanonical(a, b, accentOnly);
    const dialectBucket =
      bucket === "dialect_variant" ? pickDialectBucket(entry.dialect) : "";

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
      bucket,
      confidence: confidence.toFixed(2),
      reason,
      canonical: canonicalInfo.canonical,
      accentedVariants: canonicalInfo.accented.join("|"),
      canonicalDerived: canonicalInfo.derived,
      dialectBucket,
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
  "bucket",
  "confidence",
  "reason",
  "canonical",
  "accented_variants",
  "canonical_derived",
  "dialect_bucket",
];

function csvEscape(v) {
  const s = String(v);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

function rowToCsv(r) {
  return [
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
    r.bucket,
    r.confidence,
    r.reason,
    r.canonical,
    r.accentedVariants,
    r.canonicalDerived,
    r.dialectBucket,
  ]
    .map(csvEscape)
    .join(",");
}

// ─────────────────────────────────────────────────────────────────────────────
// Mode: --check-truth
// ─────────────────────────────────────────────────────────────────────────────

if (MODE_CHECK_TRUTH) {
  if (!existsSync(TRUTH_PATH)) {
    console.error(`Truth file not found: ${TRUTH_PATH}`);
    process.exit(1);
  }
  const truth = readFileSync(TRUTH_PATH, "utf-8").trim().split("\n").slice(1);
  const truthRows = truth.map((line) => {
    const [
      canonical,
      accentedVariants,
      english,
      pos,
      dialect,
      canonicalDerived,
    ] = line.split(",");
    return {
      canonical,
      accentedVariants,
      english,
      pos,
      dialect,
      canonicalDerived: canonicalDerived === "true",
    };
  });

  console.log(`Truth file: ${truthRows.length} rows`);
  console.log(`Verifying classifier output for accent-only pairs...`);

  let mismatches = 0;
  let matched = 0;
  for (const t of truthRows) {
    const accentedSet = new Set(t.accentedVariants.split("|"));
    const candidates = rows.filter(
      (r) =>
        r.bucket === "orthographic_variant" &&
        r.accentOnly &&
        (accentedSet.has(r.parent) ||
          accentedSet.has(r.variant) ||
          r.canonical === t.canonical)
    );
    if (candidates.length === 0) {
      console.error(
        `  MISS: canonical=${t.canonical} accented=[${t.accentedVariants}] — no matching classifier row`
      );
      mismatches++;
      continue;
    }
    const c = candidates[0];
    if (c.canonical !== t.canonical) {
      console.error(
        `  CANONICAL MISMATCH: expected=${t.canonical} actual=${c.canonical} (parent=${c.parent} variant=${c.variant})`
      );
      mismatches++;
      continue;
    }
    if (c.canonicalDerived !== t.canonicalDerived) {
      console.error(
        `  DERIVED MISMATCH: ${c.canonical} expected_derived=${t.canonicalDerived} actual=${c.canonicalDerived}`
      );
      mismatches++;
      continue;
    }
    matched++;
  }

  console.log(`\nMatched: ${matched}/${truthRows.length}`);
  if (mismatches > 0) {
    console.error(`FAIL: ${mismatches} mismatch(es) against truth set`);
    process.exit(1);
  }
  console.log("PASS: classifier output matches truth set");
  process.exit(0);
}

// ─────────────────────────────────────────────────────────────────────────────
// Mode: --sample (stratified 50-row validation)
// ─────────────────────────────────────────────────────────────────────────────

if (MODE_SAMPLE) {
  // Stratification (post-Wave-1 tightening, per arkhe/specs/030-adr0011-close/plan.md):
  //   25 dialect_variant @ confidence=0.95 (only remaining dialect bucket; widened
  //                                         from 10 to tighten the precision CI on
  //                                         the ADR's enforced gate)
  //   15 orthographic_variant @ confidence=0.6 (close-no-rule + dist=1 + sharedFirst3
  //                                             + same-POS, post-T-02; ambiguous
  //                                             rows that need human call)
  //   10 noise @ confidence=0.2 (far-no-rule; verify they really are noise)
  // dialect_variant @ 0.70 stratum dropped in T-02 (bucket no longer produced).
  function pickN(predicate, n) {
    const candidates = rows.filter(predicate);
    // Deterministic sample: stride through the population
    if (candidates.length <= n) return candidates;
    const stride = candidates.length / n;
    const out = [];
    for (let i = 0; i < n; i++) out.push(candidates[Math.floor(i * stride)]);
    return out;
  }

  const sample = [
    ...pickN(
      (r) => r.bucket === "dialect_variant" && r.confidence === "0.95",
      25
    ),
    ...pickN(
      (r) =>
        r.bucket === "orthographic_variant" &&
        !r.accentOnly &&
        r.confidence === "0.60",
      15
    ),
    ...pickN((r) => r.bucket === "noise" && r.reason === "far-no-rule", 10),
  ];

  const sampleHeader = [...HEADER, "verdict", "verdict_notes"];
  const sampleLines = [sampleHeader.join(",")];
  for (const r of sample) {
    sampleLines.push(rowToCsv(r) + ",,");
  }
  writeFileSync(SAMPLE_PATH, sampleLines.join("\n") + "\n", "utf-8");

  console.log(`Wrote ${sample.length} sample rows to ${SAMPLE_PATH}`);
  console.log("Stratification:");
  const buckets = sample.reduce((acc, r) => {
    const k = `${r.bucket}@${r.confidence}`;
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});
  for (const [k, v] of Object.entries(buckets)) {
    console.log(`  ${k.padEnd(35)} ${v}`);
  }
  console.log("\nReview workflow:");
  console.log(`  1. Open ${SAMPLE_PATH}`);
  console.log(
    `  2. For each row, fill 'verdict' column with one of: agree | wrong-bucket:<bucket> | drop | flag-gloss`
  );
  console.log(`  3. Optionally add 'verdict_notes' for ambiguous calls`);
  console.log(
    `  4. Save and report precision per bucket against the 95% gate (ADR-0011 § Decision)`
  );
  process.exit(0);
}

// ─────────────────────────────────────────────────────────────────────────────
// Mode: full classification
// ─────────────────────────────────────────────────────────────────────────────

const lines = [HEADER.join(",")];
for (const r of rows) lines.push(rowToCsv(r));
writeFileSync(OUT_PATH, lines.join("\n") + "\n", "utf-8");

const bucketCounts = rows.reduce((acc, r) => {
  acc[r.bucket] = (acc[r.bucket] ?? 0) + 1;
  return acc;
}, {});

console.log(`Wrote ${rows.length} classified pairs to ${OUT_PATH}`);
console.log("Bucket distribution:");
for (const [bucket, count] of Object.entries(bucketCounts).sort(
  (a, b) => b[1] - a[1]
)) {
  const pct = ((count / rows.length) * 100).toFixed(1);
  console.log(`  ${bucket.padEnd(24)} ${String(count).padStart(5)}  ${pct}%`);
}

// Sanity check (mirrors probe-variants.mjs)
console.log('\nKnown noise cases (should be "noise" or "synonym"):');
for (const target of [
  ["abajour", "konki"],
  ["abastesi", "ainda"],
]) {
  const r = rows.find((r) => r.parent === target[0] && r.variant === target[1]);
  console.log(
    `  ${target[0]}/${target[1]}:`,
    r ? `${r.bucket} (${r.reason})` : "NOT FOUND"
  );
}
