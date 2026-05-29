/**
 * Spec 048 / T-27 — CLI invariance for workbench collection exports.
 *
 * The dictionary workbench (skrebe-web spec 048) serializes a Collection
 * as `{ version: 1, name?, words: [...] }` via `formatCollectionJSON` in
 * `@papia/skrebe-web/src/lib/dictionary/dictionary-io.ts`. The CLI's
 * `parsePapiaDictionary` is the single source of truth for the schema —
 * if the workbench's output ever drifts, this test fails loud.
 *
 * The fixture is the workbench's canonical output (pinned literal). If
 * `formatCollectionJSON` changes shape, regenerate this fixture and the
 * round-trip test in `dictionary-io-roundtrip.test.ts` in the same PR.
 */
import { describe, expect, it } from "vitest";
import { parsePapiaDictionary, toUserWordEntries } from "@papia/text-core";

/**
 * Canonical workbench export — pinned. Matches what
 * `formatCollectionJSON({ name: "Fogo fieldwork", entries: [...] })`
 * emits for a fixture with bare, partial, and full word objects. Use
 * `pnpm -C packages/skrebe-web test -- dictionary-io-roundtrip` to
 * regenerate if drift is intentional.
 */
const WORKBENCH_JSON = JSON.stringify({
  version: 1,
  name: "Fogo fieldwork",
  words: [
    {
      word: "kumida",
      english: "food",
      pos: "noun",
      dialect: "common",
      example: "N gosta di kumida.",
    },
    {
      word: "papia",
      english: "to speak",
      pos: "verb",
      dialect: "badiu",
      notes: "high frequency",
    },
    {
      word: "krioulu",
      english: "Cape Verdean Creole",
    },
    {
      word: "tradução",
      english: "translation",
      pos: "noun",
      notes: "multi-byte",
    },
  ],
});

describe("CLI compatibility — workbench collection JSON parses without errors", () => {
  it("parsePapiaDictionary returns ok for the canonical workbench export", () => {
    const parsed = JSON.parse(WORKBENCH_JSON);
    const result = parsePapiaDictionary(parsed);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.name).toBe("Fogo fieldwork");
      expect(result.value.words).toHaveLength(4);
    }
  });

  it("toUserWordEntries maps the workbench export into the linter's runtime shape", () => {
    const parsed = JSON.parse(WORKBENCH_JSON);
    const result = parsePapiaDictionary(parsed);
    if (!result.ok) throw new Error("parsePapiaDictionary failed unexpectedly");
    const entries = toUserWordEntries(result.value);
    expect(entries).toHaveLength(4);
    const kumida = entries.find((e) => e.word === "kumida");
    expect(kumida?.english).toBe("food");
    expect(kumida?.source).toBe("user");
    // The CLI consumer mapper IGNORES curator-only fields (pos, dialect,
    // example). That's deliberate — the linter's suppression path only
    // needs the word + optional english/notes. Document it explicitly.
    expect("pos" in (kumida ?? {})).toBe(false);
    expect("dialect" in (kumida ?? {})).toBe(false);
    expect("example" in (kumida ?? {})).toBe(false);
  });

  it("multi-byte characters survive the CLI parse path intact", () => {
    const parsed = JSON.parse(WORKBENCH_JSON);
    const result = parsePapiaDictionary(parsed);
    if (!result.ok) throw new Error("parsePapiaDictionary failed unexpectedly");
    const entries = toUserWordEntries(result.value);
    const trad = entries.find((e) => e.word === "tradução");
    expect(trad).toBeDefined();
    expect(trad?.notes).toBe("multi-byte");
  });
});
