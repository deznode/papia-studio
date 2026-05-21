import { describe, it, expect, vi, beforeEach } from "vitest";
import * as vscode from "vscode";
import type { Annotation } from "@papia/text-core";
import {
  AlupecCodeActionProvider,
  type CodeActionProviderDeps,
} from "../code-action-provider.js";
import type { AlupecDiagnostic } from "../diagnostic-adapter.js";

function makeAnnotation(overrides: Partial<Annotation> = {}): Annotation {
  return {
    id: overrides.id ?? "a1",
    type: "alupec",
    severity: "error",
    range: { side: "target", start: 0, end: 3 },
    message: "forbidden char",
    rule_id: "ALUPEC_CHAR_CEDILLA",
    data: { found: "ç", expected: "s" },
    createdAt: "2026-05-02T00:00:00.000Z",
    ...overrides,
  } as Annotation;
}

function makeDiagnostic(
  text: string,
  range: vscode.Range,
  annotation?: Annotation
): AlupecDiagnostic {
  const d = new vscode.Diagnostic(range, text) as AlupecDiagnostic;
  d.source = "alupec";
  d.code = annotation?.rule_id ?? "ALUPEC_RULE";
  if (annotation) d.alupecAnnotation = annotation;
  return d;
}

interface FakeDoc {
  uri: vscode.Uri;
  languageId: string;
  version: number;
  getText: (range?: vscode.Range) => string;
}

function makeDoc(
  text: string,
  opts: { path?: string; languageId?: string } = {}
): FakeDoc {
  return {
    uri: vscode.Uri.file(opts.path ?? "/tmp/doc.md"),
    languageId: opts.languageId ?? "markdown",
    version: 1,
    getText: (range?: vscode.Range): string => {
      if (!range) return text;
      const lines = text.split("\n");
      // Single-line range only — sufficient for tests.
      const line = lines[range.start.line] ?? "";
      return line.slice(range.start.character, range.end.character);
    },
  };
}

describe("AlupecCodeActionProvider", () => {
  let deps: CodeActionProviderDeps;

  beforeEach(() => {
    deps = {
      isLLMSuggestEnabled: () => true,
    };
  });

  it("returns empty when no diagnostics in context", () => {
    const provider = new AlupecCodeActionProvider(deps);
    const doc = makeDoc("hello world");
    const range = new vscode.Range(0, 0, 0, 5);
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [],
      } as unknown as vscode.CodeActionContext
    );
    expect(actions).toEqual([]);
  });

  it("skips diagnostics from other sources (no alupec source)", () => {
    const provider = new AlupecCodeActionProvider(deps);
    const doc = makeDoc("hello world");
    const range = new vscode.Range(0, 0, 0, 5);
    const otherDiag = new vscode.Diagnostic(range, "eslint thing");
    otherDiag.source = "eslint";
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [otherDiag],
      } as unknown as vscode.CodeActionContext
    );
    expect(actions).toEqual([]);
  });

  it("emits an engine-fix CodeAction when annotation has data.expected", () => {
    const provider = new AlupecCodeActionProvider(deps);
    const text = "Eu vou à praça.";
    const doc = makeDoc(text);
    const cedillaIdx = text.indexOf("ç");
    const annotation = makeAnnotation({
      range: { side: "target", start: cedillaIdx, end: cedillaIdx + 1 },
      data: { found: "ç", expected: "c" },
    });
    const range = new vscode.Range(0, cedillaIdx, 0, cedillaIdx + 1);
    const diag = makeDiagnostic("forbidden ç", range, annotation);

    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [diag],
      } as unknown as vscode.CodeActionContext
    );

    const fixActions = actions.filter((a) => a.title.startsWith("Fix"));
    expect(fixActions).toHaveLength(1);
    const fix = fixActions[0]!;
    expect(fix.kind).toBe(vscode.CodeActionKind.QuickFix);
    expect(fix.isPreferred).toBe(true);
    expect(fix.diagnostics).toEqual([diag]);
    expect(fix.edit).toBeDefined();
    expect(fix.edit!.size).toBe(1);
    const entries = (
      fix.edit as unknown as {
        entries(): { uri: vscode.Uri; range: vscode.Range; newText: string }[];
      }
    ).entries();
    expect(entries[0]!.newText).toBe("c");
    expect(entries[0]!.uri.toString()).toBe(doc.uri.toString());
  });

  it("does NOT emit engine fix when annotation lacks data.expected", () => {
    const provider = new AlupecCodeActionProvider(deps);
    const doc = makeDoc("something something");
    const annotation = makeAnnotation({ data: { found: "foo" } });
    const range = new vscode.Range(0, 0, 0, 3);
    const diag = makeDiagnostic("rule msg", range, annotation);

    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [diag],
      } as unknown as vscode.CodeActionContext
    );

    expect(actions.filter((a) => a.title.startsWith("Fix"))).toHaveLength(0);
  });

  it("does NOT emit engine fix when current text does not match data.found (drift)", () => {
    const provider = new AlupecCodeActionProvider(deps);
    const doc = makeDoc("Eu vou a praca."); // already fixed — no ç
    const annotation = makeAnnotation({
      range: { side: "target", start: 7, end: 8 },
      data: { found: "ç", expected: "c" },
    });
    const range = new vscode.Range(0, 7, 0, 8);
    const diag = makeDiagnostic("stale diag", range, annotation);

    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [diag],
      } as unknown as vscode.CodeActionContext
    );

    expect(actions.filter((a) => a.title.startsWith("Fix"))).toHaveLength(0);
  });

  it("emits a Suggest CodeAction with the papia.suggest command when LLM suggest enabled", () => {
    const provider = new AlupecCodeActionProvider(deps);
    const text = "mas que coisa";
    const doc = makeDoc(text);
    const annotation = makeAnnotation({
      severity: "warning",
      rule_id: "ALUPEC_CALQUE_MAS",
      message: "mas → ma calque",
      range: { side: "target", start: 0, end: 3 },
      data: { found: "mas" },
    });
    const range = new vscode.Range(0, 0, 0, 3);
    const diag = makeDiagnostic("mas → ma calque", range, annotation);

    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [diag],
      } as unknown as vscode.CodeActionContext
    );

    const suggestActions = actions.filter((a) => a.title.startsWith("Suggest"));
    expect(suggestActions).toHaveLength(1);
    const suggest = suggestActions[0]!;
    expect(suggest.kind).toBe(vscode.CodeActionKind.QuickFix);
    expect(suggest.command?.command).toBe("papia.suggest");
    expect(suggest.command?.arguments?.[0]).toMatchObject({
      ruleId: "ALUPEC_CALQUE_MAS",
      word: "mas",
    });
    expect(suggest.diagnostics).toEqual([diag]);
    expect(suggest.isPreferred).not.toBe(true);
  });

  it("hides the Suggest action when LLM suggest is disabled (engine fix still shown)", () => {
    deps.isLLMSuggestEnabled = () => false;
    const provider = new AlupecCodeActionProvider(deps);
    const text = "Eu vou à praça.";
    const doc = makeDoc(text);
    const cedillaIdx = text.indexOf("ç");
    const annotation = makeAnnotation({
      range: { side: "target", start: cedillaIdx, end: cedillaIdx + 1 },
      data: { found: "ç", expected: "c" },
    });
    const range = new vscode.Range(0, cedillaIdx, 0, cedillaIdx + 1);
    const diag = makeDiagnostic("forbidden ç", range, annotation);

    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [diag],
      } as unknown as vscode.CodeActionContext
    );

    expect(actions.filter((a) => a.title.startsWith("Fix"))).toHaveLength(1);
    expect(actions.filter((a) => a.title.startsWith("Suggest"))).toHaveLength(
      0
    );
  });

  it("emits actions for multiple diagnostics in context independently", () => {
    const provider = new AlupecCodeActionProvider(deps);
    const text = "mas com ç.";
    const doc = makeDoc(text);

    const calqueAnn = makeAnnotation({
      severity: "warning",
      rule_id: "ALUPEC_CALQUE_MAS",
      range: { side: "target", start: 0, end: 3 },
      data: { found: "mas" },
    });
    const calqueDiag = makeDiagnostic(
      "calque",
      new vscode.Range(0, 0, 0, 3),
      calqueAnn
    );

    const cedillaIdx = text.indexOf("ç");
    const charAnn = makeAnnotation({
      range: { side: "target", start: cedillaIdx, end: cedillaIdx + 1 },
      data: { found: "ç", expected: "c" },
    });
    const charDiag = makeDiagnostic(
      "forbidden",
      new vscode.Range(0, cedillaIdx, 0, cedillaIdx + 1),
      charAnn
    );

    const range = new vscode.Range(0, 0, 0, text.length);
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [calqueDiag, charDiag],
      } as unknown as vscode.CodeActionContext
    );

    expect(actions.filter((a) => a.title.startsWith("Fix"))).toHaveLength(1);
    expect(actions.filter((a) => a.title.startsWith("Suggest"))).toHaveLength(
      2
    );
  });

  it("skips diagnostics without an alupecAnnotation stash", () => {
    const provider = new AlupecCodeActionProvider(deps);
    const doc = makeDoc("hello");
    const range = new vscode.Range(0, 0, 0, 5);
    const naked = new vscode.Diagnostic(range, "something") as AlupecDiagnostic;
    naked.source = "alupec";

    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [naked],
      } as unknown as vscode.CodeActionContext
    );

    expect(actions).toEqual([]);
  });

  it("uses fresh isLLMSuggestEnabled value each call (no caching)", () => {
    let enabled = true;
    deps.isLLMSuggestEnabled = vi.fn(() => enabled);
    const provider = new AlupecCodeActionProvider(deps);
    const text = "mas";
    const doc = makeDoc(text);
    const annotation = makeAnnotation({
      severity: "warning",
      rule_id: "ALUPEC_CALQUE_MAS",
      range: { side: "target", start: 0, end: 3 },
      data: { found: "mas" },
    });
    const range = new vscode.Range(0, 0, 0, 3);
    const diag = makeDiagnostic("calque", range, annotation);

    const ctx = { diagnostics: [diag] } as unknown as vscode.CodeActionContext;
    const first = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      ctx
    );
    expect(first.filter((a) => a.title.startsWith("Suggest"))).toHaveLength(1);

    enabled = false;
    const second = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      ctx
    );
    expect(second.filter((a) => a.title.startsWith("Suggest"))).toHaveLength(0);

    expect(
      (deps.isLLMSuggestEnabled as ReturnType<typeof vi.fn>).mock.calls.length
    ).toBeGreaterThanOrEqual(2);
  });
});
