import { describe, expect, it } from "vitest";
import {
  PAPIA_GLOSSARY_VERSION,
  parsePapiaGlossary,
} from "./papia-glossary-schema.js";

describe("parsePapiaGlossary", () => {
  it("accepts a minimal glossary with no entries", () => {
    const result = parsePapiaGlossary({
      version: PAPIA_GLOSSARY_VERSION,
      entries: [],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.version).toBe(PAPIA_GLOSSARY_VERSION);
      expect(result.value.entries).toEqual([]);
    }
  });

  it("accepts a glossary with must / should / avoid entries", () => {
    const result = parsePapiaGlossary({
      version: PAPIA_GLOSSARY_VERSION,
      entries: [
        {
          id: "school",
          source: "school",
          targets: ["skola"],
          policy: "must",
        },
        {
          id: "teacher",
          source: "teacher",
          targets: ["profesor", "mestri"],
          policy: "should",
          context: "education",
        },
        {
          id: "no-portuguese",
          source: "lesson",
          targets: ["lição"],
          policy: "avoid",
          notes: "ALUPEC orthography only — Portuguese ç forbidden",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.entries).toHaveLength(3);
      expect(result.value.entries[0]?.policy).toBe("must");
      expect(result.value.entries[1]?.targets).toEqual(["profesor", "mestri"]);
      expect(result.value.entries[2]?.notes).toContain("ALUPEC");
    }
  });

  it("accepts a prefer entry (Kriolu→Kriolu, spec 056) under version 1.0", () => {
    const result = parsePapiaGlossary({
      version: PAPIA_GLOSSARY_VERSION,
      entries: [
        {
          id: "and-conj",
          source: "y",
          targets: ["ku"],
          policy: "prefer",
          notes: "Prefer ku over y for NP-coordination",
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.version).toBe(PAPIA_GLOSSARY_VERSION);
      expect(result.value.entries[0]?.policy).toBe("prefer");
    }
  });

  it("accepts the optional $schema field", () => {
    const result = parsePapiaGlossary({
      $schema: "https://papia-studio.dev/schemas/glossary-v1.json",
      version: PAPIA_GLOSSARY_VERSION,
      entries: [],
    });

    expect(result.ok).toBe(true);
  });

  it("rejects a missing version field", () => {
    const result = parsePapiaGlossary({ entries: [] });
    expect(result.ok).toBe(false);
  });

  it("rejects a wrong version literal", () => {
    const result = parsePapiaGlossary({ version: "2.0", entries: [] });
    expect(result.ok).toBe(false);
  });

  it("rejects a numeric version (must be string)", () => {
    const result = parsePapiaGlossary({ version: 1, entries: [] });
    expect(result.ok).toBe(false);
  });

  it("rejects an unknown policy value", () => {
    const result = parsePapiaGlossary({
      version: PAPIA_GLOSSARY_VERSION,
      entries: [
        {
          id: "x",
          source: "x",
          targets: ["x"],
          policy: "preferred",
        },
      ],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects an entry with empty targets array", () => {
    const result = parsePapiaGlossary({
      version: PAPIA_GLOSSARY_VERSION,
      entries: [
        {
          id: "x",
          source: "x",
          targets: [],
          policy: "must",
        },
      ],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects an entry with empty source string", () => {
    const result = parsePapiaGlossary({
      version: PAPIA_GLOSSARY_VERSION,
      entries: [{ id: "x", source: "", targets: ["x"], policy: "must" }],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects an entry with missing id", () => {
    const result = parsePapiaGlossary({
      version: PAPIA_GLOSSARY_VERSION,
      entries: [{ source: "x", targets: ["x"], policy: "must" }],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects unknown top-level fields (.strict)", () => {
    const result = parsePapiaGlossary({
      version: PAPIA_GLOSSARY_VERSION,
      entries: [],
      banana: true,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects unknown entry fields (.strict)", () => {
    const result = parsePapiaGlossary({
      version: PAPIA_GLOSSARY_VERSION,
      entries: [
        {
          id: "x",
          source: "x",
          targets: ["x"],
          policy: "must",
          banana: true,
        },
      ],
    });
    expect(result.ok).toBe(false);
  });

  it("returns Zod issues on failure", () => {
    const result = parsePapiaGlossary({ version: "wrong" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toBeInstanceOf(Array);
      expect(result.issues.length).toBeGreaterThan(0);
    }
  });
});
