import type { DocumentBundle } from "@papia/text-core";

const ISO = "2026-01-01T00:00:00.000Z";

/**
 * A minimal, valid v0.3 bundle (same factory shape the package unit tests use).
 *
 * The target text deliberately contains forbidden ALUPEC diacritics (`ç`, `ã`)
 * so the linter is guaranteed to flag at least one issue — that gives the
 * Playwright gate a deterministic "lint actually runs through the real
 * `@papia/text-core` linter in a real browser" assertion, which jsdom unit
 * tests cannot prove.
 */
export function makeBundle(over: Partial<DocumentBundle> = {}): DocumentBundle {
  return {
    version: "0.3",
    meta: {
      id: "harness-bundle",
      title: "Harness Doc",
      createdAt: ISO,
      updatedAt: ISO,
    },
    source: { text: "My heart was aching and I could not sleep." },
    target: { text: "Nha coração staba ta dói, ã N ka pôde durmi." },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...over,
  };
}
