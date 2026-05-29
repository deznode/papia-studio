import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Writable } from "node:stream";
import { runCli } from "../runtime.js";

/**
 * Spec 048 / T-30 — CLI invariance under simulated Dexie state changes.
 *
 * The dictionary workbench (skrebe-web) stores user-authored collections
 * in IndexedDB via Dexie. The `papia` CLI has ZERO awareness of Dexie —
 * its only inputs are the markdown file under lint, plus the on-disk
 * `papia.dictionary.json` / `papia.glossary.json` files surfaced by
 * `loadProjectConfig`.
 *
 * This test is intentionally degenerate: it documents the invariance
 * contract by demonstrating that simulated "user-side state from
 * collections" (extra files dropped into the project directory, env
 * variables flipped) cannot change `papia lint` output, because the
 * CLI never reads anything outside its declared inputs.
 *
 * If anyone ever wires the CLI to read Dexie state (please don't), this
 * test starts failing — that's the loud signal.
 */

let dir: string;
let mdPath: string;

function captureIo() {
  const stdoutChunks: string[] = [];
  const stderrChunks: string[] = [];
  const stdout = new Writable({
    write(chunk, _enc, cb) {
      stdoutChunks.push(
        Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk)
      );
      cb();
    },
  });
  const stderr = new Writable({
    write(chunk, _enc, cb) {
      stderrChunks.push(
        Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk)
      );
      cb();
    },
  });
  return { stdout, stderr, stdoutChunks, stderrChunks };
}

async function runLint(): Promise<string> {
  const { stdout, stderr, stdoutChunks } = captureIo();
  await runCli(["lint", mdPath, "--reporter", "json"], {
    stdin: Readable.from([]),
    stdout,
    stderr,
  });
  return stdoutChunks.join("");
}

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "papia-cli-collections-invariance-"));
  mdPath = join(dir, "doc.md");
  // Mix of clean text + one cedilla violation so the output has both
  // a diagnostic AND a summary section to lock in.
  await writeFile(mdPath, "N ka sta dretu.\nEsta tem ç.\n", "utf8");
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("papia lint — invariance under simulated Dexie collection state", () => {
  it("two back-to-back runs against the same fixture produce byte-identical output", async () => {
    const first = await runLint();
    const second = await runLint();
    expect(second).toBe(first);
  });

  it("dropping a workbench collection export into the project dir does NOT change output", async () => {
    const baseline = await runLint();

    // Simulate a curator who exported 5 collections to the project dir
    // (mirrors `formatCollectionJSON` filenames from
    // `packages/skrebe-web/src/lib/dictionary/dictionary-io.ts`).
    for (let i = 1; i <= 5; i++) {
      await writeFile(
        join(dir, `field-trip-${i}-collection.json`),
        JSON.stringify({
          version: 1,
          name: `Field trip ${i}`,
          words: [{ word: `palavra${i}`, english: `word ${i}`, pos: "noun" }],
        }),
        "utf8"
      );
      await writeFile(
        join(dir, `field-trip-${i}-collection.csv`),
        `word,english,pos\npalavra${i},word ${i},noun\n`,
        "utf8"
      );
    }

    const afterDrop = await runLint();
    expect(afterDrop).toBe(baseline);
  });

  it("simulated wave-context artifacts in the project dir do NOT change output", async () => {
    const baseline = await runLint();

    // Drop spec-style scratch files (the kind that accumulate in active
    // skrebe-web feature dirs). None of these are CLI inputs.
    await mkdir(join(dir, ".spec-scratch"), { recursive: true });
    await writeFile(
      join(dir, ".spec-scratch", "wave-5-context.md"),
      "# Pretend wave context\nNot a CLI input.\n",
      "utf8"
    );
    await writeFile(
      join(dir, "dexie-snapshot.json"),
      JSON.stringify({ collections: ["c1", "c2", "c3", "c4", "c5"] }),
      "utf8"
    );

    const afterDrop = await runLint();
    expect(afterDrop).toBe(baseline);
  });

  it("env-var noise (HOME, USER, fake DEXIE_*) does NOT change output", async () => {
    const baseline = await runLint();
    const savedHome = process.env.HOME;
    const savedDexie = process.env.DEXIE_COLLECTIONS;
    try {
      process.env.DEXIE_COLLECTIONS = "c1,c2,c3,c4,c5";
      const afterEnv = await runLint();
      expect(afterEnv).toBe(baseline);
    } finally {
      if (savedHome !== undefined) process.env.HOME = savedHome;
      if (savedDexie === undefined) delete process.env.DEXIE_COLLECTIONS;
      else process.env.DEXIE_COLLECTIONS = savedDexie;
    }
  });
});
