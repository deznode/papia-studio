import { stat } from "node:fs/promises";
import esbuild from "esbuild";

const isWatch = process.argv.includes("--watch");
const isProd = process.env.NODE_ENV === "production";

/** @type {import('esbuild').BuildOptions} */
const buildOptions = {
  entryPoints: ["src/extension.ts"],
  outfile: "dist/extension.js",
  bundle: true,
  platform: "node",
  target: "node20",
  format: "cjs",
  external: ["vscode"],
  mainFields: ["module", "main"],
  minify: isProd,
  sourcemap: !isProd,
  logLevel: "info",
};

const SOFT_LIMIT_KB = 500;
const HARD_LIMIT_KB = 2048;

async function logBundleSize() {
  const { size } = await stat("dist/extension.js");
  const kb = size / 1024;
  const formatted = kb >= 100 ? kb.toFixed(0) : kb.toFixed(1);
  console.log(`Bundle size: ${formatted} KB`);
  if (kb > HARD_LIMIT_KB) {
    console.error(
      `ERROR: Bundle exceeds hard limit ${HARD_LIMIT_KB} KB (${formatted} KB)`
    );
    process.exitCode = 1;
  } else if (kb > SOFT_LIMIT_KB) {
    console.warn(
      `Note: Bundle (${formatted} KB) over ${SOFT_LIMIT_KB} KB soft target — dominated by alupec-wordlist.json (~650 KB) and zod locales (~250 KB). VSIX compression handles the wire size.`
    );
  }
}

if (isWatch) {
  const ctx = await esbuild.context(buildOptions);
  await ctx.watch();
  console.log("esbuild watching src/extension.ts...");
} else {
  await esbuild.build(buildOptions);
  await logBundleSize();
}
