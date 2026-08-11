#!/usr/bin/env node
// Lint frontmatter on Skrebe MDX docs (spec 052 FR-006).
// Validates required keys/types and verifies frontmatter.route resolves
// against the live Next.js route table.
//
// Usage:
//   node scripts/lint-doc-frontmatter.mjs               # lint real content
//   node scripts/lint-doc-frontmatter.mjs --fixtures    # lint synthetic test fixtures
//
// Exit code: 0 = clean, 1 = violations, 2 = setup error.

import { existsSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const QUADRANTS = ["tutorial", "how-to", "reference", "explanation"];
const DESCRIPTION_MAX = 160;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const FIXTURE_MODE = process.argv.includes("--fixtures");

const CONTENT_ROOT = FIXTURE_MODE
  ? path.join(ROOT, "scripts", "__fixtures__", "docs-lint")
  : path.join(ROOT, "packages", "skrebe-web", "content", "docs");

const APP_ROOT = path.join(ROOT, "packages", "skrebe-web", "src", "app");

async function walkMdx(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      out.push(...(await walkMdx(full)));
    } else if (e.isFile() && e.name.endsWith(".mdx")) {
      out.push(full);
    }
  }
  return out;
}

async function walkPageRoutes(dir) {
  if (!existsSync(dir)) return [];
  const out = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      out.push(...(await walkPageRoutes(full)));
    } else if (e.isFile() && e.name === "page.tsx") {
      out.push(full);
    }
  }
  return out;
}

/**
 * The i18n segment is dropped, not wildcarded (ADR-0033).
 *
 * `localePrefix: "as-needed"` means the default locale is served with **no**
 * prefix, so the canonical URL of a page — which is what a doc's
 * `frontmatter.route` names — has no locale in it. Treating `[locale]` as an
 * ordinary dynamic segment yields `/*​/editor/*` and fails every route.
 */
const LOCALE_SEGMENT = "[locale]";

function pageFileToRoute(filePath) {
  const rel = path.relative(APP_ROOT, filePath);
  const noPage = rel.replace(/\/page\.tsx$/, "").replace(/\\/g, "/");
  const segments = noPage
    .split("/")
    .filter((s) => s.length > 0 && !/^\(.+\)$/.test(s) && s !== LOCALE_SEGMENT);
  const normalized = segments.map((s) => (/^\[.+\]$/.test(s) ? "*" : s));
  const route = "/" + normalized.join("/");
  return route === "/" ? "/" : route.replace(/\/+$/, "");
}

function normalizeRouteValue(route) {
  const cleaned = route
    .replace(/\\/g, "/")
    .replace(/\?.*$/, "")
    .replace(/#.*$/, "");
  const segments = cleaned.split("/").filter((s) => s.length > 0);
  const normalized = segments.map((s) => (/^\[.+\]$/.test(s) ? "*" : s));
  return "/" + normalized.join("/");
}

function findFrontmatterLine(raw, key) {
  const lines = raw.split(/\r?\n/);
  const re = new RegExp(`^\\s*${key}\\s*:`);
  for (let i = 0; i < lines.length; i++) {
    if (re.test(lines[i])) return i + 1;
  }
  return 1;
}

function validateFrontmatter(filePath, raw, fm) {
  const errors = [];
  const push = (key, msg) =>
    errors.push(`${filePath}:${findFrontmatterLine(raw, key)}: ${msg}`);

  if (!QUADRANTS.includes(fm.quadrant)) {
    push(
      "quadrant",
      `frontmatter.quadrant must be one of ${QUADRANTS.join(", ")} (got ${JSON.stringify(fm.quadrant)})`
    );
  } else {
    const dirQuadrant = path.basename(path.dirname(filePath));
    if (fm.quadrant !== dirQuadrant) {
      push(
        "quadrant",
        `frontmatter.quadrant (${fm.quadrant}) does not match directory (${dirQuadrant})`
      );
    }
  }
  if (typeof fm.title !== "string" || !fm.title.trim()) {
    push("title", "frontmatter.title is required (non-empty string)");
  }
  if (typeof fm.description !== "string" || !fm.description.trim()) {
    push("description", "frontmatter.description is required");
  } else if (fm.description.length > DESCRIPTION_MAX) {
    push(
      "description",
      `frontmatter.description must be ≤ ${DESCRIPTION_MAX} chars (got ${fm.description.length})`
    );
  }
  if (typeof fm.order !== "number" || !Number.isInteger(fm.order)) {
    push("order", "frontmatter.order must be an integer");
  }
  const updatedString =
    fm.updated instanceof Date
      ? fm.updated.toISOString().slice(0, 10)
      : fm.updated;
  if (typeof updatedString !== "string" || !ISO_DATE.test(updatedString)) {
    push("updated", "frontmatter.updated must be an ISO date YYYY-MM-DD");
  }
  if (fm.route !== undefined && typeof fm.route !== "string") {
    push("route", "frontmatter.route must be a string when present");
  }
  return errors;
}

async function main() {
  const mdxFiles = await walkMdx(CONTENT_ROOT);
  const pageFiles = await walkPageRoutes(APP_ROOT);
  const liveRoutes = new Set(pageFiles.map(pageFileToRoute));

  if (FIXTURE_MODE) {
    // Add synthetic real routes so fixture lint can verify route checks.
    liveRoutes.add("/settings");
    liveRoutes.add("/editor/*");
    liveRoutes.add("/");
  }

  const errors = [];
  let checked = 0;

  for (const filePath of mdxFiles) {
    const relPath = path.relative(ROOT, filePath);
    const raw = await readFile(filePath, "utf8");
    let parsed;
    try {
      parsed = matter(raw);
    } catch (err) {
      errors.push(`${relPath}:1: failed to parse frontmatter: ${err.message}`);
      continue;
    }
    const fm = parsed.data ?? {};
    const fmErrors = validateFrontmatter(relPath, raw, fm);
    errors.push(...fmErrors);

    if (typeof fm.route === "string") {
      const normalized = normalizeRouteValue(fm.route);
      if (!liveRoutes.has(normalized)) {
        errors.push(
          `${relPath}:${findFrontmatterLine(raw, "route")}: frontmatter.route (${fm.route}) does not resolve to any Next.js page.tsx (normalized: ${normalized})`
        );
      }
    }
    checked += 1;
  }

  if (errors.length > 0) {
    for (const e of errors) {
      console.error(e);
    }
    console.error(
      `\nlint-doc-frontmatter: ${errors.length} violation(s) across ${checked} file(s)`
    );
    process.exit(1);
  }

  console.log(
    `lint-doc-frontmatter: ${checked} file(s) clean${FIXTURE_MODE ? " (fixture mode)" : ""}`
  );
}

main().catch((err) => {
  console.error(`lint-doc-frontmatter: setup error: ${err.message}`);
  process.exit(2);
});
