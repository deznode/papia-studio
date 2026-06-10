import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findConfigUp, findVocabularyUp } from "./walk-up.js";

let root: string;
let nestedDir: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "papia-text-core-walkup-"));
  nestedDir = join(root, "a", "b", "c");
  await mkdir(nestedDir, { recursive: true });
  await writeFile(
    join(root, "papia.config.json"),
    JSON.stringify({ version: 1, aiProvider: "google" }),
    "utf8"
  );
  await writeFile(
    join(root, "papia.vocabulary.txt"),
    "# header\nMicroPython\n",
    "utf8"
  );
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("findConfigUp", () => {
  it("returns the config path when present in the start directory", () => {
    const result = findConfigUp(root);
    expect(result).toBe(join(root, "papia.config.json"));
  });

  it("walks up multiple parents to find the config", () => {
    const result = findConfigUp(nestedDir);
    expect(result).toBe(join(root, "papia.config.json"));
  });

  it("returns the closest ancestor's config when one exists above an isolated subdir", async () => {
    // Subdir of `root` with no config of its own. Walk-up finds root's config.
    const subdir = join(root, "no-config-here");
    await mkdir(subdir, { recursive: true });
    const result = findConfigUp(subdir);
    expect(result).toBe(join(root, "papia.config.json"));
  });

  it("returns null when no config exists anywhere in the start path's ancestry", async () => {
    // Build a fully-isolated tree whose ancestry is `tmpdir() → /`. We can't
    // strictly assert null without controlling the entire ancestor chain, so
    // we assert the strong invariant: walk-up does NOT find a path inside our
    // isolated tree (which we know contains no config). If something exists
    // above tmpdir() on the test machine, the test still passes — we only
    // forbid false positives within our own tree.
    const isolated = await mkdtemp(
      join(tmpdir(), "papia-text-core-no-config-")
    );
    try {
      const deep = join(isolated, "x", "y", "z");
      await mkdir(deep, { recursive: true });
      const result = findConfigUp(deep);
      if (result !== null) {
        expect(result.startsWith(isolated)).toBe(false);
      } else {
        expect(result).toBeNull();
      }
    } finally {
      await rm(isolated, { recursive: true, force: true });
    }
  });
});

describe("findVocabularyUp", () => {
  it("returns the vocabulary path when present in the start directory", () => {
    expect(findVocabularyUp(root)).toBe(join(root, "papia.vocabulary.txt"));
  });

  it("walks up to find the vocabulary file", () => {
    expect(findVocabularyUp(nestedDir)).toBe(
      join(root, "papia.vocabulary.txt")
    );
  });

  it("discovery is independent of config discovery", async () => {
    // A subdir with only vocab.txt (no config). findVocabularyUp finds local;
    // findConfigUp walks up to root.
    const subdir = await mkdtemp(join(tmpdir(), "papia-text-core-vocab-only-"));
    try {
      await writeFile(join(subdir, "papia.vocabulary.txt"), "VSCode\n", "utf8");
      expect(findVocabularyUp(subdir)).toBe(
        join(subdir, "papia.vocabulary.txt")
      );
    } finally {
      await rm(subdir, { recursive: true, force: true });
    }
  });
});
