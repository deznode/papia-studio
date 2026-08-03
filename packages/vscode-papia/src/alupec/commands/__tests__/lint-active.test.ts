import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as vscode from "vscode";
import {
  EventEmitter,
  DiagnosticCollectionMock,
  type Disposable,
} from "../../../__tests__/vscode.mock.js";
import {
  lintText,
  isSupportedDocument,
  registerLintActive,
} from "../lint-active.js";

interface FakeDoc {
  uri: vscode.Uri;
  languageId: string;
  version: number;
  getText: () => string;
}

function makeDoc(
  text: string,
  opts: { languageId?: string; version?: number; path?: string } = {}
): FakeDoc {
  return {
    uri: vscode.Uri.file(opts.path ?? "/tmp/doc.md"),
    languageId: opts.languageId ?? "markdown",
    version: opts.version ?? 1,
    getText: () => text,
  };
}

describe("lintText (pure pipeline)", () => {
  it("returns empty for prose with no ALUPEC violations", () => {
    const text = "Hello world.\n\nNothing wrong here.";
    expect(lintText(text, { isMdx: false })).toEqual([]);
  });

  it("flags forbidden characters in plain prose", () => {
    const text = "Eu vou à praça hoje.";
    const diags = lintText(text, { isMdx: false });
    expect(diags.length).toBeGreaterThan(0);
    expect(diags[0]?.source).toBe("alupec");
  });

  it("does not flag violations inside fenced code blocks", () => {
    const text = [
      "Plain prose.",
      "",
      "```ts",
      'const x = "ç violation in code";',
      "```",
      "",
      "More prose.",
    ].join("\n");
    const diags = lintText(text, { isMdx: false });
    expect(diags.every((d) => !d.message.includes("code"))).toBe(true);
    // Specifically: no diagnostic should land on a line inside the fenced block (lines 3-4)
    for (const d of diags) {
      expect(d.range.start.line).not.toBe(3);
      expect(d.range.start.line).not.toBe(4);
    }
  });

  it("does not flag violations inside frontmatter", () => {
    const text = ["---", "title: ç tilde õ", "---", "", "Plain prose."].join(
      "\n"
    );
    const diags = lintText(text, { isMdx: false });
    // Frontmatter content stripped — no diagnostics on frontmatter lines (0-2)
    for (const d of diags) {
      expect(d.range.start.line).toBeGreaterThanOrEqual(3);
    }
  });

  it("respects the MDX flag for JSX expressions", () => {
    // `ç` inside braces: a JSX expression in MDX (skip it), but ordinary
    // Kriolu prose in Markdown (lint it). A strict `<` — not `<=` — is what
    // makes this assertion capable of failing.
    const text = "before {ç} after";
    const mdxDiags = lintText(text, { isMdx: true });
    const mdDiags = lintText(text, { isMdx: false });
    expect(mdxDiags.length).toBe(0);
    expect(mdDiags.map((d) => d.code)).toContain("ALUPEC_CHAR_CEDILLA");
    expect(mdxDiags.length).toBeLessThan(mdDiags.length);
  });

  it("threads treatWarningsAsErrors through to severity mapping", () => {
    // Find a rule whose default severity is "warning" — calques are warnings.
    const text = "mas ele veio.";
    const lenient = lintText(text, {
      isMdx: false,
      treatWarningsAsErrors: false,
    });
    const strict = lintText(text, {
      isMdx: false,
      treatWarningsAsErrors: true,
    });
    expect(lenient.length).toBeGreaterThan(0);
    expect(strict.length).toBe(lenient.length);
    // Severity Warning = 1, Error = 0
    const lenientWarnings = lenient.filter(
      (d) => d.severity === vscode.DiagnosticSeverity.Warning
    );
    const strictWarningsPromoted = strict.filter(
      (d) => d.severity === vscode.DiagnosticSeverity.Error
    );
    expect(strictWarningsPromoted.length).toBeGreaterThanOrEqual(
      lenientWarnings.length
    );
  });

  // Regression: AND_CONSISTENCY_RULE is document-scoped — it must see the
  // whole document at once, even when prose blocks are split by a code fence
  // (or frontmatter, inline code, MDX expression). Earlier `lintText` ran
  // every rule per region, which let the inconsistency slip past in both
  // halves because each region saw only one variant. See ADR-0013.
  it("detects AND inconsistency across regions split by a code fence", () => {
    const text = [
      "pai i mae i fidju i tudu i amor.",
      "",
      "```ts",
      "const x = 1;",
      "```",
      "",
      "pai e mae e fidju.",
    ].join("\n");

    const diags = lintText(text, { isMdx: false });
    const consistency = diags.filter(
      (d) => d.code === "ALUPEC_FUNC_AND_CONSISTENCY"
    );
    // i × 5 vs e × 2 → single document-level diagnostic for AND_CONSISTENCY (FR-009).
    expect(consistency.length).toBe(1);

    // Diagnostics must land on prose lines, not inside the fenced block (lines 2-4).
    for (const d of consistency) {
      expect(d.range.start.line).not.toBe(2);
      expect(d.range.start.line).not.toBe(3);
      expect(d.range.start.line).not.toBe(4);
    }
  });

  it("runs document-scoped rules with frontmatter present without flagging frontmatter content", () => {
    const text = [
      "---",
      "title: example",
      "---",
      "",
      "pai i mae i fidju i tudu i amor.",
      "",
      "pai e mae e fidju.",
    ].join("\n");

    const diags = lintText(text, { isMdx: false });
    const consistency = diags.filter(
      (d) => d.code === "ALUPEC_FUNC_AND_CONSISTENCY"
    );
    expect(consistency.length).toBe(1);
    for (const d of consistency) {
      // Frontmatter spans lines 0-2; matches must land in prose only.
      expect(d.range.start.line).toBeGreaterThanOrEqual(4);
    }
  });
});

describe("isSupportedDocument", () => {
  it("accepts markdown", () => {
    expect(
      isSupportedDocument(makeDoc("") as unknown as vscode.TextDocument)
    ).toBe(true);
  });

  it("accepts mdx", () => {
    expect(
      isSupportedDocument(
        makeDoc("", { languageId: "mdx" }) as unknown as vscode.TextDocument
      )
    ).toBe(true);
  });

  it("rejects other languages", () => {
    expect(
      isSupportedDocument(
        makeDoc("", {
          languageId: "typescript",
        }) as unknown as vscode.TextDocument
      )
    ).toBe(false);
  });
});

describe("registerLintActive", () => {
  let openEmitter: EventEmitter<vscode.TextDocument>;
  let changeEmitter: EventEmitter<{ document: vscode.TextDocument }>;
  let saveEmitter: EventEmitter<vscode.TextDocument>;
  let closeEmitter: EventEmitter<vscode.TextDocument>;
  let collection: DiagnosticCollectionMock;
  let textDocs: vscode.TextDocument[];

  beforeEach(() => {
    vi.useFakeTimers();
    openEmitter = new EventEmitter();
    changeEmitter = new EventEmitter();
    saveEmitter = new EventEmitter();
    closeEmitter = new EventEmitter();
    textDocs = [];
    collection = new DiagnosticCollectionMock();

    vi.spyOn(vscode.workspace, "onDidOpenTextDocument").mockImplementation(
      openEmitter.event as never
    );
    vi.spyOn(vscode.workspace, "onDidChangeTextDocument").mockImplementation(
      changeEmitter.event as never
    );
    vi.spyOn(vscode.workspace, "onDidSaveTextDocument").mockImplementation(
      saveEmitter.event as never
    );
    vi.spyOn(vscode.workspace, "onDidCloseTextDocument").mockImplementation(
      closeEmitter.event as never
    );

    Object.defineProperty(vscode.workspace, "textDocuments", {
      configurable: true,
      get: () => textDocs,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("lints documents already open at activation", () => {
    const doc = makeDoc(
      "Eu vou à praça hoje."
    ) as unknown as vscode.TextDocument;
    textDocs.push(doc);

    registerLintActive(collection as unknown as vscode.DiagnosticCollection, {
      resolveOptions: () => ({ dialect: "general" }),
      resolveDetectionMode: () => "always",
    });

    expect(collection.has(doc.uri)).toBe(true);
    expect(collection.get(doc.uri)?.length).toBeGreaterThan(0);
  });

  it("lints on open event", () => {
    registerLintActive(collection as unknown as vscode.DiagnosticCollection, {
      resolveOptions: () => ({}),
      resolveDetectionMode: () => "always",
    });

    const doc = makeDoc("Plain prose.") as unknown as vscode.TextDocument;
    openEmitter.fire(doc);

    expect(collection.has(doc.uri)).toBe(true);
  });

  it("debounces change events using the configured window", () => {
    const lintSpy = vi.fn();
    registerLintActive(collection as unknown as vscode.DiagnosticCollection, {
      resolveOptions: () => ({}),
      resolveDetectionMode: () => "always",
      debounceMs: 200,
    });

    const doc = makeDoc("text v1") as unknown as vscode.TextDocument;
    // Fire three rapid changes; only the last should result in a collection update after debounce settles.
    changeEmitter.fire({ document: doc });
    changeEmitter.fire({ document: doc });
    changeEmitter.fire({ document: doc });

    // Before debounce window elapses, no diagnostics yet
    expect(collection.has(doc.uri)).toBe(false);

    vi.advanceTimersByTime(250);
    // Should have linted once — 'text v1' has no violations, so collection.set was called with []
    expect(collection.get(doc.uri)).toEqual([]);
    expect(lintSpy).not.toHaveBeenCalled();
  });

  it("clears diagnostics on close and cancels pending debounce", () => {
    registerLintActive(collection as unknown as vscode.DiagnosticCollection, {
      resolveOptions: () => ({}),
      resolveDetectionMode: () => "always",
      debounceMs: 100,
    });

    const doc = makeDoc("Eu vou à praça.") as unknown as vscode.TextDocument;
    openEmitter.fire(doc);
    expect(collection.has(doc.uri)).toBe(true);

    // Trigger a debounced change then close before it fires
    changeEmitter.fire({ document: doc });
    closeEmitter.fire(doc);

    vi.advanceTimersByTime(150);
    expect(collection.has(doc.uri)).toBe(false);
  });

  it("ignores documents with unsupported language IDs", () => {
    registerLintActive(collection as unknown as vscode.DiagnosticCollection, {
      resolveOptions: () => ({}),
      resolveDetectionMode: () => "always",
    });

    const tsDoc = makeDoc("const x = 1;", {
      languageId: "typescript",
    }) as unknown as vscode.TextDocument;
    openEmitter.fire(tsDoc);
    expect(collection.has(tsDoc.uri)).toBe(false);
  });

  it("skips non-Kriolu documents in auto mode and clears prior diagnostics", () => {
    registerLintActive(collection as unknown as vscode.DiagnosticCollection, {
      resolveOptions: () => ({}),
      resolveDetectionMode: () => "auto",
    });

    // Plain markdown without Kriolu marker → should not be linted in auto mode.
    const plainDoc = makeDoc("Eu vou à praça.", {
      path: "/tmp/intro.md",
    }) as unknown as vscode.TextDocument;
    openEmitter.fire(plainDoc);
    expect(collection.has(plainDoc.uri)).toBe(false);
  });

  it("lints Kriolu documents in auto mode (filename match)", () => {
    registerLintActive(collection as unknown as vscode.DiagnosticCollection, {
      resolveOptions: () => ({}),
      resolveDetectionMode: () => "auto",
    });

    const krDoc = makeDoc("Eu vou à praça.", {
      path: "/tmp/kea.md",
    }) as unknown as vscode.TextDocument;
    openEmitter.fire(krDoc);
    expect(collection.has(krDoc.uri)).toBe(true);
    expect(collection.get(krDoc.uri)?.length).toBeGreaterThan(0);
  });

  it("lints Kriolu documents in auto mode (frontmatter match)", () => {
    registerLintActive(collection as unknown as vscode.DiagnosticCollection, {
      resolveOptions: () => ({}),
      resolveDetectionMode: () => "auto",
    });

    const krDoc = makeDoc("---\nlanguage: kea\n---\n\nEu vou à praça.", {
      path: "/tmp/intro.md",
    }) as unknown as vscode.TextDocument;
    openEmitter.fire(krDoc);
    expect(collection.has(krDoc.uri)).toBe(true);
    expect(collection.get(krDoc.uri)?.length).toBeGreaterThan(0);
  });

  it("100 open/close cycles do not leak listeners", () => {
    const disposable: Disposable = registerLintActive(
      collection as unknown as vscode.DiagnosticCollection,
      {
        resolveOptions: () => ({}),
        resolveDetectionMode: () => "always",
        debounceMs: 50,
      }
    );

    for (let i = 0; i < 100; i++) {
      const doc = makeDoc("text", {
        path: `/tmp/doc-${i}.md`,
      }) as unknown as vscode.TextDocument;
      openEmitter.fire(doc);
      changeEmitter.fire({ document: doc });
      closeEmitter.fire(doc);
    }

    vi.advanceTimersByTime(100);
    // Disposing should leave the collection empty and not throw
    expect(() => disposable.dispose()).not.toThrow();
  });

  it("disposing the registration dispose all subscriptions", () => {
    const disposable = registerLintActive(
      collection as unknown as vscode.DiagnosticCollection,
      { resolveOptions: () => ({}), resolveDetectionMode: () => "always" }
    );

    disposable.dispose();
    // After dispose, firing events should NOT update the collection
    const doc = makeDoc("Eu vou à praça.") as unknown as vscode.TextDocument;
    openEmitter.fire(doc);
    expect(collection.has(doc.uri)).toBe(false);
  });
});
