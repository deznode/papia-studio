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
  dictionaries: [],
};

await writeFile(
  resolve(distDir, "cspell-ext.json"),
  JSON.stringify(bundledConfig, null, 2) + "\n"
);

console.log(
  `bundle-cspell-kea: copied kea.txt + wrote cspell-ext.json (cspell-kea v${version})`
);
