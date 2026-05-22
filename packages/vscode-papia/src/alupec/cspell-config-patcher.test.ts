import { describe, expect, it, vi } from "vitest";
import * as vscode from "vscode";
import {
  applyCspellPatch,
  CSPELL_KEA_IMPORT,
  ensureCspellKeaImport,
  ensureProjectVocabularyDict,
  hasCspellKeaImport,
  hasProjectVocabularyDict,
  locateCspellConfig,
  PROJECT_VOCABULARY_DICT,
  parseCspellConfig,
  serializeCspellConfig,
} from "./cspell-config-patcher.js";

const encoder = new TextEncoder();

const folder: vscode.WorkspaceFolder = {
  uri: vscode.Uri.file("/work/papia"),
  name: "papia",
  index: 0,
};

function makeStat(
  allowed: string[]
): (uri: vscode.Uri) => Promise<{ size: number; type: number }> {
  return async (uri: vscode.Uri) => {
    const base = uri.fsPath.split("/").pop() ?? "";
    if (allowed.includes(base)) return { size: 0, type: 1 };
    throw new Error("ENOENT");
  };
}

describe("locateCspellConfig", () => {
  it("returns .cspell.json when present", async () => {
    const stat = vi.fn(makeStat([".cspell.json"]));
    const result = await locateCspellConfig(folder, { stat });
    expect(result?.uri.fsPath.endsWith(".cspell.json")).toBe(true);
    expect(result?.filename).toBe(".cspell.json");
  });

  it("prefers .cspell.json over cspell.json over cspell.config.json", async () => {
    const stat = vi.fn(
      makeStat([".cspell.json", "cspell.json", "cspell.config.json"])
    );
    const result = await locateCspellConfig(folder, { stat });
    expect(result?.filename).toBe(".cspell.json");
  });

  it("falls back to cspell.json when .cspell.json is missing", async () => {
    const stat = vi.fn(makeStat(["cspell.json"]));
    const result = await locateCspellConfig(folder, { stat });
    expect(result?.filename).toBe("cspell.json");
  });

  it("falls back to cspell.config.json when only that exists", async () => {
    const stat = vi.fn(makeStat(["cspell.config.json"]));
    const result = await locateCspellConfig(folder, { stat });
    expect(result?.filename).toBe("cspell.config.json");
  });

  it("returns null when no config file is present", async () => {
    const stat = vi.fn(makeStat([]));
    const result = await locateCspellConfig(folder, { stat });
    expect(result).toBeNull();
  });

  it("returns null for YAML/JS config files (out of scope)", async () => {
    const stat = vi.fn(makeStat(["cspell.yaml", "cspell.config.js"]));
    const result = await locateCspellConfig(folder, { stat });
    expect(result).toBeNull();
  });
});

describe("parseCspellConfig", () => {
  it("parses plain JSON", () => {
    const result = parseCspellConfig('{"version":"0.2","import":["foo"]}');
    expect(result.config.import).toEqual(["foo"]);
  });

  it("tolerates JSONC line comments", () => {
    const text = '{\n  // a comment\n  "version": "0.2"\n}';
    const result = parseCspellConfig(text);
    expect(result.config.version).toBe("0.2");
  });

  it("tolerates JSONC block comments", () => {
    const text = '{\n  /* block comment */\n  "version": "0.2"\n}';
    const result = parseCspellConfig(text);
    expect(result.config.version).toBe("0.2");
  });

  it("tolerates trailing commas", () => {
    const text = '{\n  "version": "0.2",\n  "import": ["foo",],\n}';
    const result = parseCspellConfig(text);
    expect(result.config.import).toEqual(["foo"]);
  });

  it("returns empty object for empty input", () => {
    const result = parseCspellConfig("");
    expect(result.config).toEqual({});
  });
});

describe("hasCspellKeaImport", () => {
  it("returns false when import array is absent", () => {
    expect(hasCspellKeaImport({})).toBe(false);
  });

  it("returns false when import array does not include cspell-kea", () => {
    expect(hasCspellKeaImport({ import: ["other"] })).toBe(false);
  });

  it("returns true when import array includes cspell-kea entry", () => {
    expect(hasCspellKeaImport({ import: [CSPELL_KEA_IMPORT] })).toBe(true);
  });

  it("accepts string import (single)", () => {
    expect(hasCspellKeaImport({ import: CSPELL_KEA_IMPORT })).toBe(true);
  });
});

describe("ensureCspellKeaImport", () => {
  it("appends import when absent", () => {
    const next = ensureCspellKeaImport({});
    expect(hasCspellKeaImport(next)).toBe(true);
  });

  it("is idempotent when already present", () => {
    const config = { import: [CSPELL_KEA_IMPORT] };
    const next = ensureCspellKeaImport(config);
    expect((next.import as string[]).length).toBe(1);
  });

  it("preserves other user keys", () => {
    const config = { version: "0.2", words: ["foo"], language: "en" };
    const next = ensureCspellKeaImport(config);
    expect(next.version).toBe("0.2");
    expect(next.words).toEqual(["foo"]);
    expect(next.language).toBe("en");
    expect(hasCspellKeaImport(next)).toBe(true);
  });

  it("preserves other import entries", () => {
    const config = { import: ["some-other-dict/cspell-ext.json"] };
    const next = ensureCspellKeaImport(config);
    expect(next.import).toContain("some-other-dict/cspell-ext.json");
    expect(next.import).toContain(CSPELL_KEA_IMPORT);
  });

  it("upgrades string import to array", () => {
    const config = { import: "other-dict" };
    const next = ensureCspellKeaImport(config);
    expect(Array.isArray(next.import)).toBe(true);
    expect(next.import).toContain("other-dict");
    expect(next.import).toContain(CSPELL_KEA_IMPORT);
  });
});

describe("hasProjectVocabularyDict / ensureProjectVocabularyDict", () => {
  it("detects absence when dictionaryDefinitions is undefined", () => {
    expect(hasProjectVocabularyDict({})).toBe(false);
  });

  it("detects presence when papia-project is registered", () => {
    const config = {
      dictionaryDefinitions: [PROJECT_VOCABULARY_DICT],
      dictionaries: ["papia-project"],
    };
    expect(hasProjectVocabularyDict(config)).toBe(true);
  });

  it("adds dictionaryDefinitions + dictionaries entries when absent", () => {
    const next = ensureProjectVocabularyDict({});
    expect(hasProjectVocabularyDict(next)).toBe(true);
    expect((next.dictionaries as string[]).includes("papia-project")).toBe(
      true
    );
  });

  it("preserves other dictionary definitions", () => {
    const config = {
      dictionaryDefinitions: [{ name: "other", path: "./other.txt" }],
      dictionaries: ["other"],
    };
    const next = ensureProjectVocabularyDict(config);
    expect(
      (next.dictionaryDefinitions as Array<{ name: string }>).map((d) => d.name)
    ).toEqual(["other", "papia-project"]);
    expect(next.dictionaries).toContain("other");
    expect(next.dictionaries).toContain("papia-project");
  });

  it("is idempotent", () => {
    const config = ensureProjectVocabularyDict({});
    const next = ensureProjectVocabularyDict(config);
    expect((next.dictionaryDefinitions as unknown[]).length).toBe(1);
    expect((next.dictionaries as string[]).length).toBe(1);
  });
});

describe("serializeCspellConfig", () => {
  it("writes 2-space indent + trailing newline", () => {
    const text = serializeCspellConfig({ version: "0.2" });
    expect(text).toBe('{\n  "version": "0.2"\n}\n');
  });
});

describe("applyCspellPatch (atomic write via WorkspaceEdit)", () => {
  it("creates .cspell.json from scratch with import + dict when no config exists", async () => {
    const stat = vi.fn(makeStat([]));
    const readFile = vi.fn(async (): Promise<Uint8Array> => {
      throw new Error("ENOENT");
    });
    const applyEdit = vi.fn(async () => true);

    const result = await applyCspellPatch(folder, {
      ensureImport: true,
      ensureVocabularyDict: true,
      deps: { stat, readFile, applyEdit },
    });
    expect(result.changed).toBe(true);
    expect(applyEdit).toHaveBeenCalledOnce();
    const edit = applyEdit.mock.calls[0]?.[0] as vscode.WorkspaceEdit;
    const newText = edit.entries()[0]?.newText ?? "";
    expect(newText).toContain(CSPELL_KEA_IMPORT);
    expect(newText).toContain("papia.vocabulary.txt");
  });

  it("patches existing .cspell.json idempotently — re-run is a no-op", async () => {
    const initial = {
      version: "0.2",
      import: [CSPELL_KEA_IMPORT],
      dictionaryDefinitions: [PROJECT_VOCABULARY_DICT],
      dictionaries: ["kea", "papia-project"],
    };
    const stat = vi.fn(makeStat([".cspell.json"]));
    const readFile = vi.fn(async () => encoder.encode(JSON.stringify(initial)));
    const applyEdit = vi.fn(async () => true);

    const result = await applyCspellPatch(folder, {
      ensureImport: true,
      ensureVocabularyDict: true,
      deps: { stat, readFile, applyEdit },
    });
    expect(result.changed).toBe(false);
    expect(applyEdit).not.toHaveBeenCalled();
  });

  it("preserves user keys when patching", async () => {
    const initial = {
      version: "0.2",
      words: ["userword"],
      language: "en",
    };
    const stat = vi.fn(makeStat([".cspell.json"]));
    const readFile = vi.fn(async () => encoder.encode(JSON.stringify(initial)));
    const applyEdit = vi.fn(async () => true);

    await applyCspellPatch(folder, {
      ensureImport: true,
      ensureVocabularyDict: false,
      deps: { stat, readFile, applyEdit },
    });
    const edit = applyEdit.mock.calls[0]?.[0] as vscode.WorkspaceEdit;
    const newText = edit.entries()[0]?.newText ?? "";
    const parsed = JSON.parse(newText) as Record<string, unknown>;
    expect(parsed.version).toBe("0.2");
    expect(parsed.words).toEqual(["userword"]);
    expect(parsed.language).toBe("en");
    expect(parsed.import).toBeDefined();
  });

  it("tolerates JSONC input (comments + trailing commas)", async () => {
    const jsonc = `{
      // user comment
      "version": "0.2",
      "words": ["foo",],
    }`;
    const stat = vi.fn(makeStat([".cspell.json"]));
    const readFile = vi.fn(async () => encoder.encode(jsonc));
    const applyEdit = vi.fn(async () => true);

    const result = await applyCspellPatch(folder, {
      ensureImport: true,
      ensureVocabularyDict: false,
      deps: { stat, readFile, applyEdit },
    });
    expect(result.changed).toBe(true);
  });
});
