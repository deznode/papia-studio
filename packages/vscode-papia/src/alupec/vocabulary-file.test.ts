import { describe, expect, it, vi } from "vitest";
import * as vscode from "vscode";
import {
  applyVocabularyEdit,
  parseVocabulary,
  serializeVocabulary,
  sortedInsert,
  VOCABULARY_FILENAME,
  VOCABULARY_HEADER,
} from "./vocabulary-file.js";

const encoder = new TextEncoder();

describe("parseVocabulary", () => {
  it("returns empty state for empty input", () => {
    const parsed = parseVocabulary("");
    expect(parsed.header).toEqual([]);
    expect(parsed.words.size).toBe(0);
  });

  it("captures leading comment lines as header, until first non-comment", () => {
    const text =
      "# banner one\n# banner two\nfoo\n# trailing comment ignored\nbar\n";
    const parsed = parseVocabulary(text);
    expect(parsed.header).toEqual(["# banner one", "# banner two"]);
    expect([...parsed.words].sort()).toEqual(["bar", "foo"]);
  });

  it("ignores blank lines and trims trailing whitespace from words", () => {
    const text = "# header\n\nfoo  \n  bar\n\n";
    const parsed = parseVocabulary(text);
    expect([...parsed.words].sort()).toEqual(["bar", "foo"]);
  });

  it("deduplicates repeated words case-sensitively", () => {
    const text = "foo\nFoo\nfoo\n";
    const parsed = parseVocabulary(text);
    // Set preserves case-sensitive uniqueness; sortedInsert handles case-insensitive dedup.
    expect(parsed.words.size).toBe(2);
    expect(parsed.words.has("foo")).toBe(true);
    expect(parsed.words.has("Foo")).toBe(true);
  });
});

describe("sortedInsert", () => {
  it("inserts a new word and reports change", () => {
    const words = new Set(["banana", "apple"]);
    const result = sortedInsert("cherry", words);
    expect(result.changed).toBe(true);
    expect(result.sorted).toEqual(["apple", "banana", "cherry"]);
  });

  it("is idempotent — repeat insert is a no-op", () => {
    const words = new Set(["apple", "banana"]);
    const result = sortedInsert("banana", words);
    expect(result.changed).toBe(false);
    expect(result.sorted).toEqual(["apple", "banana"]);
  });

  it("is case-insensitive for dedup (does not insert if exists in any case)", () => {
    const words = new Set(["Banana"]);
    const result = sortedInsert("banana", words);
    expect(result.changed).toBe(false);
    expect(result.sorted).toEqual(["Banana"]);
  });

  it("uses locale-aware (pt) sort — accented letters sort near unaccented", () => {
    const words = new Set(["azul", "banana"]);
    const result = sortedInsert("árvore", words);
    expect(result.changed).toBe(true);
    // Á should sort with A, not at end of ASCII range
    expect(result.sorted.indexOf("árvore")).toBeLessThan(
      result.sorted.indexOf("banana")
    );
  });

  it("inserts an empty-set base correctly", () => {
    const words = new Set<string>();
    const result = sortedInsert("foo", words);
    expect(result.changed).toBe(true);
    expect(result.sorted).toEqual(["foo"]);
  });

  it("does not mutate the input set", () => {
    const words = new Set(["banana"]);
    sortedInsert("apple", words);
    expect([...words]).toEqual(["banana"]);
  });
});

describe("serializeVocabulary", () => {
  it("emits header + sorted words + trailing newline with LF line endings", () => {
    const out = serializeVocabulary(["# header line"], ["apple", "banana"]);
    expect(out).toBe("# header line\napple\nbanana\n");
  });

  it("omits header when empty, still uses LF + trailing newline", () => {
    const out = serializeVocabulary([], ["foo"]);
    expect(out).toBe("foo\n");
  });

  it("produces exactly one trailing newline even with empty word list", () => {
    const out = serializeVocabulary(["# header"], []);
    expect(out).toBe("# header\n");
  });
});

describe("applyVocabularyEdit (atomic write via WorkspaceEdit)", () => {
  it("creates file on first write with banner header when no prior file", async () => {
    const folder: vscode.WorkspaceFolder = {
      uri: vscode.Uri.file("/work/papia"),
      name: "papia",
      index: 0,
    };
    const readFile = vi.fn(async (): Promise<Uint8Array> => {
      throw new Error("ENOENT");
    });
    const applyEdit = vi.fn(async () => true);
    const result = await applyVocabularyEdit(folder, "foo", {
      readFile,
      applyEdit,
    });
    expect(result.changed).toBe(true);
    expect(applyEdit).toHaveBeenCalledOnce();
    const edit = applyEdit.mock.calls[0]?.[0] as vscode.WorkspaceEdit;
    const entries = edit.entries();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.newText.startsWith(VOCABULARY_HEADER)).toBe(true);
    expect(entries[0]?.newText.endsWith("foo\n")).toBe(true);
  });

  it("is idempotent — re-inserting existing word skips the edit", async () => {
    const folder: vscode.WorkspaceFolder = {
      uri: vscode.Uri.file("/work/papia"),
      name: "papia",
      index: 0,
    };
    const existing = "# banner\nfoo\n";
    const readFile = vi.fn(async () => encoder.encode(existing));
    const applyEdit = vi.fn(async () => true);
    const result = await applyVocabularyEdit(folder, "foo", {
      readFile,
      applyEdit,
    });
    expect(result.changed).toBe(false);
    expect(applyEdit).not.toHaveBeenCalled();
  });

  it("preserves prior header when appending a new word", async () => {
    const folder: vscode.WorkspaceFolder = {
      uri: vscode.Uri.file("/work/papia"),
      name: "papia",
      index: 0,
    };
    const existing = "# user-customized banner\nbanana\n";
    const readFile = vi.fn(async () => encoder.encode(existing));
    const applyEdit = vi.fn(async () => true);
    await applyVocabularyEdit(folder, "apple", { readFile, applyEdit });
    const edit = applyEdit.mock.calls[0]?.[0] as vscode.WorkspaceEdit;
    const newText = edit.entries()[0]?.newText ?? "";
    expect(newText.startsWith("# user-customized banner\n")).toBe(true);
    expect(newText).toBe("# user-customized banner\napple\nbanana\n");
  });

  it("returns changed:false (no rollback needed) if applyEdit returns false", async () => {
    const folder: vscode.WorkspaceFolder = {
      uri: vscode.Uri.file("/work/papia"),
      name: "papia",
      index: 0,
    };
    const readFile = vi.fn(async () => encoder.encode("foo\n"));
    const applyEdit = vi.fn(async () => false);
    const result = await applyVocabularyEdit(folder, "bar", {
      readFile,
      applyEdit,
    });
    expect(result.changed).toBe(false);
    expect(result.failed).toBe(true);
  });
});

describe("VOCABULARY_FILENAME", () => {
  it("exposes the canonical filename constant", () => {
    expect(VOCABULARY_FILENAME).toBe("papia.vocabulary.txt");
  });
});
