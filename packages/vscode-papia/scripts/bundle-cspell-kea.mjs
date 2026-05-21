#!/usr/bin/env node
import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const vscodePapiaRoot = resolve(here, "..");
const cspellKeaRoot = resolve(vscodePapiaRoot, "..", "cspell-kea");
const distDir = resolve(vscodePapiaRoot, "dist");

const pkgRaw = await readFile(resolve(cspellKeaRoot, "package.json"), "utf8");
const { version } = JSON.parse(pkgRaw);

await mkdir(distDir, { recursive: true });
await copyFile(resolve(cspellKeaRoot, "kea.txt"), resolve(distDir, "kea.txt"));

const bundledConfig = {
  id: "papia-cspell-kea-bundled",
  name: "@papia/cspell-kea",
  description: `Cape Verdean Kriolu (cspell-kea v${version}, bundled with vscode-papia)`,
  version: "0.2",
  dictionaryDefinitions: [
    {
      name: "kea",
      description: "Kriolu (Kabuverdianu) words from the ALUPEC wordlist.",
      path: "./kea.txt",
      addWords: true,
    },
  ],
  // Enable for ALL languageIds via languageSettings (not top-level `dictionaries`).
  // Matches the pattern used by code-spell-checker-russian and other official
  // companion language extensions when registered via the extension API:
  // top-level `dictionaries` doesn't reliably auto-enable a registered config's
  // dictionary, but `languageSettings` with languageId "*" does. No `locale`
  // gate — Kriolu has no standard locale code and users in writing workspaces
  // don't configure cSpell locales; we want kea active everywhere.
  languageSettings: [
    {
      languageId: "*",
      dictionaries: ["kea"],
    },
  ],
};

await writeFile(
  resolve(distDir, "cspell-ext.json"),
  JSON.stringify(bundledConfig, null, 2) + "\n"
);

console.log(
  `bundle-cspell-kea: copied kea.txt + wrote cspell-ext.json (cspell-kea v${version})`
);
