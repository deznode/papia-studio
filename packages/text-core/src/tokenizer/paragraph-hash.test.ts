import { describe, expect, it } from "vitest";

import {
  normalizeForHash,
  paragraphHash,
  paragraphId,
  paragraphIdShort,
} from "./paragraph-hash.js";

describe("normalizeForHash", () => {
  it("collapses internal whitespace", () => {
    expect(normalizeForHash("foo   bar")).toBe("foo bar");
  });

  it("treats tabs and newlines as whitespace", () => {
    expect(normalizeForHash("foo\t\nbar")).toBe("foo bar");
  });

  it("trims surrounding whitespace", () => {
    expect(normalizeForHash("  hello  ")).toBe("hello");
  });

  it("lowercases for case-insensitive matching", () => {
    expect(normalizeForHash("Bon Dia")).toBe("bon dia");
  });
});

describe("paragraphHash", () => {
  it("produces a 40-char SHA-1 hex digest", async () => {
    const hash = await paragraphHash("Nu sa li.");
    expect(hash).toMatch(/^[0-9a-f]{40}$/);
  });

  it("is deterministic across calls", async () => {
    const a = await paragraphHash("Bon dia, mundu.");
    const b = await paragraphHash("Bon dia, mundu.");
    expect(a).toBe(b);
  });

  it("normalizes whitespace + case before hashing", async () => {
    const a = await paragraphHash("Bon Dia");
    const b = await paragraphHash("  bon   dia  ");
    expect(a).toBe(b);
  });

  it("produces different hashes for different content", async () => {
    const a = await paragraphHash("Bon dia.");
    const b = await paragraphHash("Bon tardi.");
    expect(a).not.toBe(b);
  });
});

describe("paragraphIdShort", () => {
  it("returns the first 8 chars of the hash", () => {
    expect(paragraphIdShort("a3f9c1d2effe1234abcd")).toBe("a3f9c1d2");
  });
});

describe("paragraphId", () => {
  it("formats as <prefix>:<offset>", () => {
    const id = paragraphId({ hash: "a3f9c1d2effe1234abcd", startOffset: 142 });
    expect(id).toBe("a3f9c1d2:142");
  });

  it("treats same text at different offsets as distinct IDs", async () => {
    const hash = await paragraphHash("Repeated paragraph.");
    expect(paragraphId({ hash, startOffset: 0 })).not.toBe(
      paragraphId({ hash, startOffset: 100 })
    );
  });

  it("handles already-short hash inputs", () => {
    const id = paragraphId({ hash: "cafebabe", startOffset: 0 });
    expect(id).toBe("cafebabe:0");
  });
});
