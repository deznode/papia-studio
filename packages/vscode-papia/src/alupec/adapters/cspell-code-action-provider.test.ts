import { describe, expect, it } from "vitest";
import * as vscode from "vscode";
import { CspellCodeActionProvider } from "./cspell-code-action-provider.js";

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
    uri: vscode.Uri.file(opts.path ?? "/tmp/lesson.kea.md"),
    languageId: opts.languageId ?? "markdown",
    version: 1,
    getText: (range?: vscode.Range): string => {
      if (!range) return text;
      const lines = text.split("\n");
      const line = lines[range.start.line] ?? "";
      return line.slice(range.start.character, range.end.character);
    },
  };
}

function makeCspellDiag(range: vscode.Range, word: string): vscode.Diagnostic {
  const d = new vscode.Diagnostic(range, `Unknown word: ${word}`);
  d.source = "cSpell";
  return d;
}

describe("CspellCodeActionProvider", () => {
  it("returns empty when no diagnostics in context", () => {
    const provider = new CspellCodeActionProvider({
      isKriolu: () => true,
      isIgnoreCommandAvailable: () => true,
    });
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

  it("skips diagnostics from non-cSpell sources", () => {
    const provider = new CspellCodeActionProvider({
      isKriolu: () => true,
      isIgnoreCommandAvailable: () => true,
    });
    const doc = makeDoc("hello world");
    const range = new vscode.Range(0, 0, 0, 5);
    const diag = new vscode.Diagnostic(range, "eslint thing");
    diag.source = "eslint";
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [diag],
      } as unknown as vscode.CodeActionContext
    );
    expect(actions).toEqual([]);
  });

  it("returns empty array when document is not Kriolu-detected", () => {
    const provider = new CspellCodeActionProvider({
      isKriolu: () => false,
      isIgnoreCommandAvailable: () => true,
    });
    const text = "Sintaxi é diretu";
    const doc = makeDoc(text);
    const start = text.indexOf("Sintaxi");
    const range = new vscode.Range(0, start, 0, start + "Sintaxi".length);
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [makeCspellDiag(range, "Sintaxi")],
      } as unknown as vscode.CodeActionContext
    );
    expect(actions).toEqual([]);
  });

  it("emits 3 actions for a cSpell diagnostic on a Kriolu file when Ignore command is available", () => {
    const provider = new CspellCodeActionProvider({
      isKriolu: () => true,
      isIgnoreCommandAvailable: () => true,
    });
    const text = "Sintaxi é diretu";
    const doc = makeDoc(text);
    const start = text.indexOf("Sintaxi");
    const range = new vscode.Range(0, start, 0, start + "Sintaxi".length);
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [makeCspellDiag(range, "Sintaxi")],
      } as unknown as vscode.CodeActionContext
    );
    expect(actions).toHaveLength(3);
    expect(actions[0]?.title).toMatch(/Add.*vocabulary/i);
    expect(actions[1]?.title).toMatch(/Suggest.*Kriolu/i);
    expect(actions[2]?.title).toMatch(/Ignore here/i);
  });

  it("emits 2 actions (excludes Ignore) when cSpell ignore command is unavailable", () => {
    const provider = new CspellCodeActionProvider({
      isKriolu: () => true,
      isIgnoreCommandAvailable: () => false,
    });
    const text = "Sintaxi é diretu";
    const doc = makeDoc(text);
    const start = text.indexOf("Sintaxi");
    const range = new vscode.Range(0, start, 0, start + "Sintaxi".length);
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [makeCspellDiag(range, "Sintaxi")],
      } as unknown as vscode.CodeActionContext
    );
    expect(actions).toHaveLength(2);
    expect(actions.find((a) => /Ignore here/i.test(a.title))).toBeUndefined();
  });

  it("marks the first action (Add to vocabulary) as isPreferred", () => {
    const provider = new CspellCodeActionProvider({
      isKriolu: () => true,
      isIgnoreCommandAvailable: () => true,
    });
    const text = "Sintaxi é diretu";
    const doc = makeDoc(text);
    const start = text.indexOf("Sintaxi");
    const range = new vscode.Range(0, start, 0, start + "Sintaxi".length);
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [makeCspellDiag(range, "Sintaxi")],
      } as unknown as vscode.CodeActionContext
    );
    expect(actions[0]?.isPreferred).toBe(true);
    expect(actions[1]?.isPreferred).toBeFalsy();
  });

  it("wires each action to the matching papia.* command with [uri, word, line] args", () => {
    const provider = new CspellCodeActionProvider({
      isKriolu: () => true,
      isIgnoreCommandAvailable: () => true,
    });
    const text = "Sintaxi é diretu";
    const doc = makeDoc(text);
    const start = text.indexOf("Sintaxi");
    const range = new vscode.Range(0, start, 0, start + "Sintaxi".length);
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [makeCspellDiag(range, "Sintaxi")],
      } as unknown as vscode.CodeActionContext
    );

    const [addAction, suggestAction, ignoreAction] = actions;
    expect(addAction?.command?.command).toBe("papia.addToVocabulary");
    expect(addAction?.command?.arguments?.[0]).toEqual(doc.uri);
    expect(addAction?.command?.arguments?.[1]).toBe("Sintaxi");

    expect(suggestAction?.command?.command).toBe("papia.suggestUpstream");
    expect(suggestAction?.command?.arguments?.[1]).toBe("Sintaxi");
    expect(suggestAction?.command?.arguments?.[2]).toBe(range.start.line);

    expect(ignoreAction?.command?.command).toBe("papia.ignoreCspellHere");
    expect(ignoreAction?.command?.arguments?.[1]).toBe("Sintaxi");
  });

  it("uses CodeActionKind.QuickFix for all emitted actions", () => {
    const provider = new CspellCodeActionProvider({
      isKriolu: () => true,
      isIgnoreCommandAvailable: () => true,
    });
    const text = "Sintaxi";
    const doc = makeDoc(text);
    const range = new vscode.Range(0, 0, 0, "Sintaxi".length);
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [makeCspellDiag(range, "Sintaxi")],
      } as unknown as vscode.CodeActionContext
    );
    for (const action of actions) {
      expect(action.kind).toBe(vscode.CodeActionKind.QuickFix);
    }
  });

  it("attaches diagnostics to each emitted CodeAction", () => {
    const provider = new CspellCodeActionProvider({
      isKriolu: () => true,
      isIgnoreCommandAvailable: () => true,
    });
    const text = "Sintaxi";
    const doc = makeDoc(text);
    const range = new vscode.Range(0, 0, 0, "Sintaxi".length);
    const diag = makeCspellDiag(range, "Sintaxi");
    const actions = provider.provideCodeActions(
      doc as unknown as vscode.TextDocument,
      range,
      {
        diagnostics: [diag],
      } as unknown as vscode.CodeActionContext
    );
    for (const action of actions) {
      expect(action.diagnostics).toContain(diag);
    }
  });
});
