#!/usr/bin/env node
/**
 * Spec 070 T-03 — ALUPEC gate over the translated message catalogs.
 *
 * Skrebe checks Kriolu for its users. This runs the same check over Skrebe's
 * own interface text, so the product cannot ship orthography it would flag in
 * a user's document.
 *
 * Spec 068 deferred this to a later wave, which was defensible at 85 strings.
 * Spec 070 takes the catalog past 600, where "someone will notice in review"
 * stops being a plan.
 *
 * **Only translated catalogs are linted.** `en.json` is English and would
 * produce nothing but noise; the default locale is skipped by construction
 * rather than by name, so a project that changed its default locale would get
 * the right behaviour without editing this file.
 *
 * Exit codes: 0 clean, 1 findings, 2 could not run.
 */

import { readFileSync, existsSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MESSAGES_DIR = join(REPO_ROOT, "packages/skrebe-web/messages");
const TEXT_CORE = join(REPO_ROOT, "packages/text-core/dist/index.js");

/** Severities that fail the build. `warning` and `info` are reported only. */
const FAILING = new Set(["error"]);

function fail(message) {
  console.error(`lint-message-catalogs: ${message}`);
  process.exit(2);
}

if (!existsSync(TEXT_CORE)) {
  fail(
    `@papia/text-core is not built (${relative(REPO_ROOT, TEXT_CORE)} missing).\n` +
      `Run \`pnpm build:core\` first — the repo's postinstall normally does this.`
  );
}

const { ALUPECLinter, ALL_ALUPEC_RULES } = await import(
  pathToFileURL(TEXT_CORE).href
);

const linter = new ALUPECLinter().registerAll(ALL_ALUPEC_RULES);

/**
 * Proper nouns the orthography rules would otherwise flag.
 *
 * ADR-0025's `papia.vocabulary.txt` is the designated home for "words this
 * project uses", and it suppresses ALUPEC orthography findings — which is
 * exactly the need here. Without it the gate reports the same handful of
 * product names on every run; a gate with permanent known noise is a gate
 * people learn to skip.
 */
const VOCABULARY_FILE = join(MESSAGES_DIR, "papia.vocabulary.txt");
const userWords = existsSync(VOCABULARY_FILE)
  ? readFileSync(VOCABULARY_FILE, "utf8")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#"))
      .map((word, i) => ({
        id: `vocab-${i}`,
        word,
        createdAt: "1970-01-01T00:00:00.000Z",
        source: "user",
      }))
  : [];

/**
 * Every leaf string in the catalog, addressed by dotted path.
 *
 * Arrays are walked into rather than treated as leaves: unlike the parity
 * test, which cares that two catalogs agree on shape, this cares about the
 * prose, and `hero.headingLines` holds two real sentences.
 */
function* leaves(value, path = "") {
  if (typeof value === "string") {
    yield [path, value];
    return;
  }
  if (Array.isArray(value)) {
    for (const [i, v] of value.entries()) yield* leaves(v, `${path}[${i}]`);
    return;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      yield* leaves(v, path ? `${path}.${k}` : k);
    }
  }
}

/**
 * ICU message syntax removed, with the prose left in place.
 *
 * `{count, plural, one {# entrada} other {# entrada}}` is not a sentence. Its
 * argument names (`count`, `scope`) and category keywords (`plural`, `select`,
 * `one`, `other`, `=0`) are identifiers from the ICU grammar, not Kriolu
 * words, and linting them as prose produces findings on the literal string
 * "count" — one `ALUPEC_ORTHO_C_HARD` per pluralised message, on every catalog
 * that has one. Spec 070 T-10 converted six messages to ICU and waves 2b/2c
 * add more, so this is a growing permanent tail, and a gate with known
 * permanent noise is a gate people learn to skip (see the vocabulary note
 * above, which exists for the same reason).
 *
 * Only the syntax is blanked. **Branch bodies are kept**, because the prose
 * inside them is precisely what this gate exists to check — a misspelling in
 * a plural branch must still fail. Simple placeholders are removed first so
 * that a real word preceding one (`di {item}`) is not mistaken for an ICU
 * category selector in the pass that follows.
 */
function stripIcuSyntax(text) {
  const blank = (m) => " ".repeat(m.length);
  return (
    text
      // `{item}`, `{query}`, `{model}` — simple argument interpolation.
      .replace(/\{\s*\w+\s*\}/g, blank)
      // `{count, plural,` / `{scope, select,` — the argument declaration head.
      .replace(/\{\s*\w+\s*,\s*(?:plural|select|selectordinal)\s*,/g, blank)
      // What still precedes a `{` is a category selector by ICU grammar:
      // `one`, `other`, `=0`, or a `select` key such as `global`.
      .replace(/(?:=\d+|[A-Za-z_]\w*)\s*(?=\{)/g, blank)
      // Leftover braces and the plural `#` placeholder.
      .replace(/[{}#]/g, " ")
  );
}

// Read the locale list from the app's own routing config rather than globbing
// the directory, so a stray file in messages/ is not mistaken for a locale.
const routingSrc = readFileSync(
  join(REPO_ROOT, "packages/skrebe-web/src/i18n/routing.ts"),
  "utf8"
);
const localesMatch = routingSrc.match(/locales:\s*\[([^\]]+)\]/);
const defaultMatch = routingSrc.match(/defaultLocale:\s*"([^"]+)"/);
if (!localesMatch || !defaultMatch) {
  fail("could not read `locales` / `defaultLocale` from src/i18n/routing.ts");
}
const locales = [...localesMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const defaultLocale = defaultMatch[1];
const translated = locales.filter((l) => l !== defaultLocale);

if (translated.length === 0) {
  console.log("lint-message-catalogs: no translated catalogs to check");
  process.exit(0);
}

let failing = 0;
let advisory = 0;
let checked = 0;

for (const locale of translated) {
  const file = join(MESSAGES_DIR, `${locale}.json`);
  if (!existsSync(file)) fail(`missing catalog: ${relative(REPO_ROOT, file)}`);

  const catalog = JSON.parse(readFileSync(file, "utf8"));
  const rel = relative(REPO_ROOT, file);

  for (const [path, text] of leaves(catalog)) {
    checked++;
    let findings;
    try {
      findings = linter.lint(stripIcuSyntax(text), { userWords });
    } catch (error) {
      fail(`linter threw on ${rel} → ${path}: ${error.message}`);
    }

    for (const f of findings) {
      const severity = f.severity ?? "warning";
      // Name the file, the key, the rule, and the offending token. A count
      // tells you something is wrong; this tells you where to go and what to
      // change. `rule_id` is snake_case on the annotation, and `data.word`
      // carries the matched token, which beats echoing the whole string.
      const word = f.data?.word ?? f.data?.found;
      const at = word ? ` — ${JSON.stringify(word)}` : "";
      const line = `${rel} → ${path}  [${f.rule_id ?? "unknown"}]${at}\n          ${f.message ?? ""}`;
      if (FAILING.has(severity)) {
        failing++;
        console.error(`  error   ${line}`);
      } else {
        advisory++;
        console.log(`  ${severity.padEnd(7)} ${line}`);
      }
    }
  }
}

const scope = `${checked} strings across ${translated.length} catalog(s)`;

if (failing > 0) {
  console.error(
    `\nlint-message-catalogs: ${failing} error-severity finding(s) in ${scope}.\n` +
      `These are orthography errors in Skrebe's own interface text.`
  );
  process.exit(1);
}

console.log(
  `lint-message-catalogs: ${scope} clean` +
    (advisory > 0 ? ` (${advisory} advisory finding(s) above)` : "")
);
