#!/usr/bin/env node
// Self-test for lint-message-catalogs.mjs.
//
// The gate strips ICU syntax before linting, so that argument names and
// category keywords (`count`, `plural`, `one`, `other`) are not linted as
// Kriolu prose. Everything that is NOT syntax is prose, and must still reach
// the linter — a misspelling inside a plural branch has to fail the build.
//
// These cases are the contract. Each one is a string next-intl renders under
// `kea`, so "no current catalog string looks like this" is not a defence.

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { stripIcuSyntax } from "./lib/icu.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(__dirname, "lint-message-catalogs.mjs");

const failures = [];
function check(name, condition, detail) {
  if (condition) return;
  failures.push(`${name}\n      ${detail}`);
}

/** Prose the linter must still see, and syntax it must not. */
const CASES = [
  {
    name: "plural: one-word branch body is prose, not a placeholder",
    input: "{count, plural, =0 {chuva} other {# eventu}}",
    keeps: ["chuva", "eventu"],
    drops: ["count", "plural", "other"],
  },
  {
    name: "select: branch bodies kept, selector keys dropped",
    input: "{kind, select, chat {txat} other {mensajen}}",
    keeps: ["txat", "mensajen"],
    drops: ["kind", "select", "chat", "other"],
  },
  {
    name: "typed argument: the word before it is prose",
    input: "Gardadu na chave {d, date, short}",
    keeps: ["Gardadu", "chave"],
    drops: ["date", "short"],
  },
  {
    name: "number argument: name and type are not prose",
    input: "Ka ten nada pa {count, number} kuza",
    keeps: ["Ka", "ten", "nada", "kuza"],
    drops: ["count", "number"],
  },
  {
    name: "date argument whose name equals its type",
    input: "Publikadu na {date, date, short}",
    keeps: ["Publikadu"],
    drops: ["date", "short"],
  },
  {
    name: "simple placeholder leaves surrounding prose intact",
    input: "Skolhe {item} li",
    keeps: ["Skolhe", "li"],
    drops: ["item"],
  },
  {
    name: "non-ASCII prose is not truncated at the argument boundary",
    input: "Bu ta lê {n, number} pájina",
    keeps: ["lê", "pájina"],
    drops: ["number"],
  },
];

for (const { name, input, keeps, drops } of CASES) {
  const out = stripIcuSyntax(input);
  for (const word of keeps) {
    check(
      `${name} — keeps ${JSON.stringify(word)}`,
      new RegExp(`(?<![\\p{L}\\p{N}_])${word}(?![\\p{L}\\p{N}_])`, "u").test(
        out
      ),
      `input:  ${input}\n      output: ${JSON.stringify(out)}`
    );
  }
  for (const word of drops) {
    check(
      `${name} — drops ${JSON.stringify(word)}`,
      !new RegExp(`(?<![\\p{L}\\p{N}_])${word}(?![\\p{L}\\p{N}_])`, "u").test(
        out
      ),
      `input:  ${input}\n      output: ${JSON.stringify(out)}`
    );
  }
}

// Branches are alternatives, never one sentence. Glued together, a `ka` in one
// branch licenses a bare NPI in another and the error-severity concord finding
// is suppressed — on the exact branch a `kea` reader sees, since kea is
// other-only.
{
  const input =
    "{count, plural, one {Ka ten nada} other {Nada di es dokumentu}}";
  const out = stripIcuSyntax(input);
  check(
    "plural: branches are separated by a sentence boundary",
    /Ka ten nada\s*[.!?]/u.test(out),
    `input:  ${input}\n      output: ${JSON.stringify(out)}`
  );
}

// The real catalog, end to end: the rewrite must not change today's verdict.
{
  const result = spawnSync(process.execPath, [SCRIPT], { encoding: "utf8" });
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  const mas = [...output.matchAll(/ALUPEC_CALQUE_MAS/g)].length;
  check(
    "real catalog still exits 0",
    result.status === 0,
    `exit ${result.status}\n${output}`
  );
  check(
    "real catalog still reports exactly 3 advisories",
    mas === 3 && /3 advisory finding\(s\)/.test(output),
    `saw ${mas} ALUPEC_CALQUE_MAS finding(s)\n${output}`
  );
}

if (failures.length > 0) {
  console.error(`test-lint-message-catalogs: ${failures.length} failure(s)\n`);
  for (const f of failures) console.error(`  FAIL  ${f}\n`);
  process.exit(1);
}

console.log("test-lint-message-catalogs: all ICU-stripping cases pass");
