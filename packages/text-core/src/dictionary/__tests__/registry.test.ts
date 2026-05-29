import { describe, it, expect } from "vitest";
import { DictionaryRegistry, createDefaultRegistry } from "../registry.js";
import type { DictionaryProvider, DictEntry, DictMeta } from "../types.js";

/** Minimal mock provider for testing */
function createMockProvider(
  id: string,
  entries: { headword: string; gloss: string }[]
): DictionaryProvider {
  const dictEntries: DictEntry[] = entries.map((e) => ({
    uid: `${id}:${e.headword}`,
    headword: e.headword,
    definitions: [{ gloss: e.gloss, targetLang: "en" }],
    dialects: ["common"],
    sourceId: id,
  }));

  return {
    meta: {
      id,
      name: `Mock ${id}`,
      shortName: id.toUpperCase().slice(0, 2),
      entryCount: dictEntries.length,
      license: "test",
    } as DictMeta,
    lookup(headword) {
      return dictEntries.find(
        (e) => e.headword.toLowerCase() === headword.toLowerCase()
      );
    },
    search(prefix) {
      return dictEntries.filter((e) =>
        e.headword.toLowerCase().startsWith(prefix.toLowerCase())
      );
    },
    listEntries(offset = 0, limit = 50) {
      return dictEntries.slice(offset, offset + limit);
    },
  };
}

describe("DictionaryRegistry", () => {
  describe("register() and listProviders()", () => {
    it("registers a provider and lists its metadata", () => {
      const registry = new DictionaryRegistry();
      const mock = createMockProvider("test", [
        { headword: "ola", gloss: "hello" },
      ]);
      registry.register(mock);

      const providers = registry.listProviders();
      expect(providers).toHaveLength(1);
      expect(providers[0]!.id).toBe("test");
    });

    it("supports multiple providers", () => {
      const registry = new DictionaryRegistry();
      registry.register(createMockProvider("a", []));
      registry.register(createMockProvider("b", []));

      expect(registry.listProviders()).toHaveLength(2);
    });
  });

  describe("lookup()", () => {
    it("returns results from all providers that have the word", () => {
      const registry = new DictionaryRegistry();
      registry.register(
        createMockProvider("src1", [{ headword: "abandona", gloss: "water" }])
      );
      registry.register(
        createMockProvider("src2", [{ headword: "abandona", gloss: "eau" }])
      );

      const results = registry.lookup("abandona");
      expect(results).toHaveLength(2);
      expect(results[0]!.sourceId).toBe("src1");
      expect(results[1]!.sourceId).toBe("src2");
    });

    it("returns empty array when no provider has the word", () => {
      const registry = new DictionaryRegistry();
      registry.register(
        createMockProvider("src1", [{ headword: "abandona", gloss: "water" }])
      );

      expect(registry.lookup("nonexistent")).toEqual([]);
    });
  });

  describe("search()", () => {
    it("merges results from multiple providers", () => {
      const registry = new DictionaryRegistry();
      registry.register(
        createMockProvider("src1", [
          { headword: "abandona", gloss: "water" },
          { headword: "ami", gloss: "me" },
        ])
      );
      registry.register(
        createMockProvider("src2", [
          { headword: "abandona", gloss: "eau" },
          { headword: "azul", gloss: "blue" },
        ])
      );

      const results = registry.search("a");
      expect(results.length).toBe(4); // agu(src1), ami(src1), agu(src2), azul(src2)
    });
  });

  describe("getProvider()", () => {
    it("returns provider by id", () => {
      const registry = new DictionaryRegistry();
      const mock = createMockProvider("test", []);
      registry.register(mock);

      expect(registry.getProvider("test")).toBe(mock);
    });

    it("returns undefined for unknown id", () => {
      const registry = new DictionaryRegistry();
      expect(registry.getProvider("unknown")).toBeUndefined();
    });
  });

  describe("createDefaultRegistry()", () => {
    it("returns a registry with PeaceCorpsProvider", () => {
      const registry = createDefaultRegistry();
      const providers = registry.listProviders();
      expect(providers.length).toBeGreaterThanOrEqual(1);
      expect(providers.find((p) => p.id === "peace-corps")).toBeDefined();
    });

    it("can look up a known word", () => {
      const registry = createDefaultRegistry();
      const results = registry.lookup("abandona");
      expect(results.length).toBeGreaterThan(0);
    });
  });
});
