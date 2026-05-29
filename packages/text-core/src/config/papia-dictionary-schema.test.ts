import { describe, it, expect } from "vitest";
import {
  parsePapiaDictionary,
  toUserWordEntries,
  PAPIA_DICTIONARY_VERSION,
} from "./papia-dictionary-schema.js";
import { createLinter } from "../alupec/linter.js";
import { C_ELISION_RULES } from "../alupec/rules/c-elimination.js";

describe("parsePapiaDictionary", () => {
  it("accepts a minimal dictionary with bare-string words", () => {
    const r = parsePapiaDictionary({
      version: PAPIA_DICTIONARY_VERSION,
      words: ["code", "command", "microsoft"],
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.words).toHaveLength(3);
  });

  it("accepts object-form words with metadata", () => {
    const r = parsePapiaDictionary({
      version: 1,
      words: [{ word: "vscode", english: "VS Code", notes: "brand" }],
    });
    expect(r.ok).toBe(true);
  });

  it("rejects a wrong version", () => {
    const r = parsePapiaDictionary({ version: 2, words: [] });
    expect(r.ok).toBe(false);
  });

  it("rejects unknown top-level keys (strict)", () => {
    const r = parsePapiaDictionary({ version: 1, words: [], extra: true });
    expect(r.ok).toBe(false);
  });

  it("rejects empty word strings", () => {
    const r = parsePapiaDictionary({ version: 1, words: [""] });
    expect(r.ok).toBe(false);
  });

  it("accepts curator-emitted fields (name, pos, dialect, example) per spec 048", () => {
    const r = parsePapiaDictionary({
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
      ],
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.name).toBe("Fogo fieldwork");
      const w = r.value.words[0];
      expect(
        typeof w === "object" && w !== null && "pos" in w ? w.pos : null
      ).toBe("noun");
    }
  });
});

describe("toUserWordEntries", () => {
  it("fills synthetic fields and preserves metadata", () => {
    const entries = toUserWordEntries({
      version: 1,
      words: ["code", { word: "vscode", english: "VS Code", notes: "brand" }],
    });
    expect(entries).toHaveLength(2);
    expect(entries[0]!.word).toBe("code");
    expect(entries[0]!.source).toBe("user");
    expect(entries[0]!.id).toBeTruthy();
    expect(entries[0]!.createdAt).toBeTruthy();
    expect(entries[1]!.word).toBe("vscode");
    expect(entries[1]!.english).toBe("VS Code");
    expect(entries[1]!.notes).toBe("brand");
  });
});

describe("dictionary suppresses ALUPEC ortho diagnostics", () => {
  const cHard = (
    text: string,
    userWords?: ReturnType<typeof toUserWordEntries>
  ) =>
    createLinter()
      .registerAll(C_ELISION_RULES)
      .lint(text, userWords ? { userWords } : undefined)
      .filter((a) => a.rule_id === "ALUPEC_ORTHO_C_HARD");

  it("flags hard c without a dictionary", () => {
    expect(cHard("casa").length).toBeGreaterThan(0);
  });

  it("suppresses the hard-c flag when the full word is in the dictionary", () => {
    const userWords = toUserWordEntries({ version: 1, words: ["casa"] });
    expect(cHard("casa", userWords)).toHaveLength(0);
  });

  it("is case-insensitive (Casa suppressed by `casa`)", () => {
    const userWords = toUserWordEntries({ version: 1, words: ["casa"] });
    expect(cHard("Casa", userWords)).toHaveLength(0);
  });
});
