#!/usr/bin/env node
// Self-test for lint-doc-frontmatter.mjs.
// Runs the lint script in --fixtures mode and asserts it correctly catches
// every error branch exercised by scripts/__fixtures__/docs-lint/.

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCRIPT = path.join(__dirname, "lint-doc-frontmatter.mjs");

const REQUIRED_MATCHES = [
  /frontmatter\.quadrant.*does not match directory/,
  /frontmatter\.title is required/,
  /frontmatter\.description must be ≤ 160 chars/,
  /frontmatter\.order must be an integer/,
  /frontmatter\.updated must be an ISO date/,
  /frontmatter\.route .* does not resolve/,
];

const result = spawnSync(process.execPath, [SCRIPT, "--fixtures"], {
  encoding: "utf8",
});

const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;

if (result.status !== 1) {
  console.error(
    `test-lint-doc-frontmatter: expected exit 1 (violations found), got ${result.status}`
  );
  console.error(output);
  process.exit(1);
}

const missing = REQUIRED_MATCHES.filter((re) => !re.test(output));
if (missing.length > 0) {
  console.error(
    `test-lint-doc-frontmatter: ${missing.length} error branch(es) not exercised by fixture:`
  );
  for (const re of missing) console.error(`  missing: ${re}`);
  console.error("\nfull lint output:\n" + output);
  process.exit(1);
}

console.log(
  `test-lint-doc-frontmatter: ${REQUIRED_MATCHES.length}/${REQUIRED_MATCHES.length} error branches caught`
);
