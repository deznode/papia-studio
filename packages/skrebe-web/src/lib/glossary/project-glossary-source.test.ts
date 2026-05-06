import { describe, expect, it } from "vitest";
import type { GlossaryEntry, ProjectGlossary } from "@papia/text-core";
import { resolveEffectiveGlossary } from "./project-glossary-source";

const idbEntry: GlossaryEntry = {
  id: "idb-1",
  source: "world",
  targets: ["mundu"],
  policy: "must",
};

const projectGlossary: ProjectGlossary = {
  version: "1.0",
  entries: [
    {
      id: "proj-1",
      source: "world",
      targets: ["mundu"],
      policy: "must",
    },
    {
      id: "proj-2",
      source: "house",
      targets: ["kasa"],
      policy: "should",
    },
  ],
};

describe("resolveEffectiveGlossary", () => {
  it("FS mode + project glossary returns project entries (file is canonical)", () => {
    const out = resolveEffectiveGlossary({
      mode: "fs",
      projectGlossary,
      idbEntries: [idbEntry],
    });
    expect(out).toEqual(projectGlossary.entries);
  });

  it("FS mode without project glossary falls back to IDB entries", () => {
    const out = resolveEffectiveGlossary({
      mode: "fs",
      projectGlossary: null,
      idbEntries: [idbEntry],
    });
    expect(out).toEqual([idbEntry]);
  });

  it("IDB mode always returns IDB entries", () => {
    const out = resolveEffectiveGlossary({
      mode: "idb",
      projectGlossary,
      idbEntries: [idbEntry],
    });
    expect(out).toEqual([idbEntry]);
  });

  it("IDB mode returns empty array when no IDB entries", () => {
    const out = resolveEffectiveGlossary({
      mode: "idb",
      projectGlossary: null,
      idbEntries: [],
    });
    expect(out).toEqual([]);
  });

  it("FS mode with empty project glossary entries returns empty (still canonical)", () => {
    const empty: ProjectGlossary = { version: "1.0", entries: [] };
    const out = resolveEffectiveGlossary({
      mode: "fs",
      projectGlossary: empty,
      idbEntries: [idbEntry],
    });
    expect(out).toEqual([]);
  });
});
