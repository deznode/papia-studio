import { describe, it, expect } from "vitest";
import { migrateBundle } from "./migrate.js";
import { paragraphHash, paragraphId } from "../tokenizer/paragraph-hash.js";
import type { ReviewRecord } from "./types.js";

function v02Bundle(overrides?: Record<string, unknown>) {
  return {
    version: "0.2",
    meta: {
      id: "test-id",
      title: "Test",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      sourceLanguage: "en",
      targetLanguage: "kea",
    },
    source: { text: "Hello" },
    target: { text: "Ola" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  };
}

/** v0.3 bilingual bundle carrying segment-level approval status. */
function bilingualV03(overrides?: Record<string, unknown>) {
  return {
    version: "0.3",
    meta: {
      id: "bilingual-id",
      title: "Bilingual",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-06-01T00:00:00Z",
      sourceLanguage: "en",
      targetLanguage: "kea",
    },
    mode: "bilingual",
    source: { text: "Hello\n\nWorld\n\nMore" },
    target: {
      text: "Ola\n\nMundu\n\nMas",
      segments: [
        { id: "seg-1", text: "Ola", status: "approved" },
        { id: "seg-2", text: "Mundu", status: "edited" },
        { id: "seg-3", text: "Mas", status: "draft" },
      ],
    },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  };
}

/** v0.3 monolingual bundle carrying persisted proofread state. */
function monolingualV03(overrides?: Record<string, unknown>) {
  return {
    version: "0.3",
    meta: {
      id: "monolingual-id",
      title: "Monolingual",
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-06-01T00:00:00Z",
      targetLanguage: "kea",
    },
    mode: "monolingual",
    target: { text: "Es ta fla\n\nKes otu kuza" },
    proofread: {
      lastRunAt: "2026-06-02T12:00:00Z",
      proposals: [
        {
          paragraphId: "aaaa1111:0",
          before: "Es ta fla",
          after: "Es ta flâ",
          rationale: "orthography fix",
          categories: ["orthography"],
          ruleIds: ["rule-1"],
        },
      ],
      ignored: ["bbbb2222:11"],
    },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  };
}

describe("migrateBundle — v0.2 → v0.4 chain", () => {
  it("upgrades a v0.2 bundle through to v0.4", () => {
    const result = migrateBundle(v02Bundle()) as Record<string, unknown>;
    expect(result.version).toBe("0.4");
  });

  it("preserves all other fields when migrating v0.2 → v0.4", () => {
    const input = v02Bundle({
      reviewLog: [
        { id: "r1", type: "created", timestamp: "2026-01-01T00:00:00Z" },
      ],
      versions: [
        {
          id: "v1",
          timestamp: "2026-01-01T00:00:00Z",
          snapshot: { source: "Hello", target: "Ola" },
        },
      ],
    });
    const result = migrateBundle(input) as Record<string, unknown>;

    expect(result.version).toBe("0.4");
    expect(result.meta).toEqual(input.meta);
    expect(result.source).toEqual(input.source);
    expect(result.target).toEqual(input.target);
    expect(result.reviewLog).toEqual(input.reviewLog);
    expect(result.versions).toEqual(input.versions);
    expect(result.glossary).toEqual(input.glossary);
  });

  it("does not attach a review record when there is nothing to fold", () => {
    const result = migrateBundle(v02Bundle()) as Record<string, unknown>;
    expect(result.review).toBeUndefined();
  });

  it("returns a v0.4 bundle unchanged", () => {
    const input = { ...v02Bundle(), version: "0.4" };
    const result = migrateBundle(input);
    expect(result).toBe(input);
  });

  it("does not mutate the input bundle", () => {
    const input = v02Bundle();
    migrateBundle(input);
    expect(input.version).toBe("0.2");
  });
});

describe("migrateBundle — passthrough of non-bundles", () => {
  it("returns null unchanged (validation handles)", () => {
    expect(migrateBundle(null)).toBeNull();
  });

  it("returns undefined unchanged (validation handles)", () => {
    expect(migrateBundle(undefined)).toBeUndefined();
  });

  it("returns string input unchanged (validation handles)", () => {
    expect(migrateBundle("not an object")).toBe("not an object");
  });

  it("returns number input unchanged (validation handles)", () => {
    expect(migrateBundle(42)).toBe(42);
  });

  it("returns object without version field unchanged (validation handles)", () => {
    const input = { meta: { id: "x" } };
    const result = migrateBundle(input);
    expect(result).toBe(input);
  });
});

describe("migrateBundle — v0.3 → v0.4 bilingual fold", () => {
  it("folds segment status into review.units (approved → reviewed)", () => {
    const result = migrateBundle(bilingualV03()) as Record<string, unknown> & {
      review?: ReviewRecord;
    };
    expect(result.version).toBe("0.4");
    expect(result.review).toBeDefined();
    expect(result.review!.units["seg-1"]).toEqual({ status: "reviewed" });
    expect(result.review!.units["seg-2"]).toEqual({ status: "edited" });
    // draft is the default → no unit emitted (lossless: absence ≡ draft).
    expect(result.review!.units["seg-3"]).toBeUndefined();
  });

  it("leaves Segment.status in place (read-compat) and only moves the axis", () => {
    const result = migrateBundle(bilingualV03()) as Record<string, unknown> & {
      target: { segments: Array<{ id: string; status?: string }> };
    };
    expect(result.target.segments[0]!.status).toBe("approved");
    expect(result.review).toBeDefined();
  });

  it("has no pending proposals and no proofread key for a bilingual bundle", () => {
    const result = migrateBundle(bilingualV03()) as Record<string, unknown> & {
      review?: ReviewRecord;
    };
    expect(result.review!.pendingProposals).toEqual([]);
    expect("proofread" in result).toBe(false);
  });
});

describe("migrateBundle — v0.3 → v0.4 monolingual fold", () => {
  it("folds proofread proposals into review.pendingProposals with provenance", () => {
    const result = migrateBundle(monolingualV03()) as Record<
      string,
      unknown
    > & {
      review?: ReviewRecord;
    };
    expect(result.version).toBe("0.4");
    expect(result.review!.pendingProposals).toHaveLength(1);
    const p = result.review!.pendingProposals[0]!;
    expect(p).toMatchObject({
      paragraphId: "aaaa1111:0",
      before: "Es ta fla",
      after: "Es ta flâ",
      rationale: "orthography fix",
      categories: ["orthography"],
      ruleIds: ["rule-1"],
      provenance: "proofread",
    });
    expect(p.hunks).toEqual([]);
  });

  it("folds proofread.lastRunAt and ignored[] into the review record", () => {
    const result = migrateBundle(monolingualV03()) as Record<
      string,
      unknown
    > & {
      review?: ReviewRecord;
    };
    expect(result.review!.lastRunAt).toBe("2026-06-02T12:00:00Z");
    expect(result.review!.units["bbbb2222:11"]).toEqual({
      status: "draft",
      ignored: true,
    });
  });

  it("drops the deprecated proofread field after folding", () => {
    const result = migrateBundle(monolingualV03()) as Record<string, unknown>;
    expect("proofread" in result).toBe(false);
  });

  it("is lossless — the original proofread state is recoverable from review", () => {
    const input = monolingualV03();
    const result = migrateBundle(input) as Record<string, unknown> & {
      review: ReviewRecord;
    };
    const original = input.proofread as {
      lastRunAt: string;
      proposals: Array<{ paragraphId: string; before: string; after: string }>;
      ignored: string[];
    };
    expect(result.review.lastRunAt).toBe(original.lastRunAt);
    expect(result.review.pendingProposals.map((p) => p.paragraphId)).toEqual(
      original.proposals.map((p) => p.paragraphId)
    );
    for (const pid of original.ignored) {
      expect(result.review.units[pid]?.ignored).toBe(true);
    }
  });

  it("does not mutate the input bundle", () => {
    const input = monolingualV03();
    migrateBundle(input);
    expect(input.version).toBe("0.3");
    expect(input.proofread).toBeDefined();
  });
});

describe("paragraphId hash stability (spec 058 lead risk)", () => {
  // Review status is keyed by paragraphId (`hash:offset`). A whitespace-only
  // edit must keep the id (status survives) while a content edit must change it
  // (status re-derives to draft → effectively downgrades `reviewed`).
  it("keeps the id across whitespace-only edits and changes it on content edits", async () => {
    const base = "Es ta fla un kuza";
    const whitespaceOnly = "Es   ta\tfla un  kuza  ";
    const contentChange = "Es ta fla otu kuza";

    const idBase = paragraphId({
      hash: await paragraphHash(base),
      startOffset: 0,
    });
    const idWhitespace = paragraphId({
      hash: await paragraphHash(whitespaceOnly),
      startOffset: 0,
    });
    const idContent = paragraphId({
      hash: await paragraphHash(contentChange),
      startOffset: 0,
    });

    expect(idWhitespace).toBe(idBase);
    expect(idContent).not.toBe(idBase);
  });

  it("disambiguates identical text at different offsets", async () => {
    const text = "Mesmu testu";
    const hash = await paragraphHash(text);
    expect(paragraphId({ hash, startOffset: 0 })).not.toBe(
      paragraphId({ hash, startOffset: 20 })
    );
  });
});
