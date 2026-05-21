import { describe, it, expect, vi } from "vitest";
import * as vscode from "vscode";
import {
  countAlupecDiagnostics,
  refreshStatusBar,
  renderStatusBar,
  type StatusBarDeps,
  type StatusBarItemLike,
} from "../status-bar.js";

function makeStatusBarItem(): StatusBarItemLike & { _shown: boolean } {
  const state = { shown: false };
  const item = {
    text: "",
    tooltip: undefined as string | undefined,
    command: undefined as string | undefined,
    show: vi.fn(() => {
      state.shown = true;
    }),
    hide: vi.fn(() => {
      state.shown = false;
    }),
    dispose: vi.fn(),
    get _shown(): boolean {
      return state.shown;
    },
  } satisfies StatusBarItemLike & { _shown: boolean };
  return item;
}

function makeDiagnostic(
  severity: vscode.DiagnosticSeverity,
  source = "alupec"
): vscode.Diagnostic {
  const d = new vscode.Diagnostic(
    new vscode.Range(0, 0, 0, 1),
    "msg",
    severity
  );
  d.source = source;
  return d;
}

describe("renderStatusBar", () => {
  it("shows a compact check icon when there are no errors or warnings", () => {
    const r = renderStatusBar({
      errorCount: 0,
      warningCount: 0,
      dialect: "general",
      configSource: "config-file",
      visible: true,
    });
    expect(r.text).toBe("Papia $(check)");
    expect(r.tooltip).toContain("general");
    expect(r.tooltip).toContain("papia.config.json");
  });

  it("shows error and warning icons with counts when both > 0", () => {
    const r = renderStatusBar({
      errorCount: 3,
      warningCount: 1,
      dialect: "sotavento",
      configSource: "override-path",
      visible: true,
    });
    expect(r.text).toBe("Papia $(error) 3 $(warning) 1");
    expect(r.tooltip).toContain("3 errors, 1 warning");
    expect(r.tooltip).toContain("sotavento");
    expect(r.tooltip).toContain("custom path");
  });

  it("omits the error chip when only warnings exist", () => {
    const r = renderStatusBar({
      errorCount: 0,
      warningCount: 2,
      dialect: "barlavento",
      configSource: "settings-default",
      visible: true,
    });
    expect(r.text).toBe("Papia $(warning) 2");
    expect(r.tooltip).toContain("0 errors, 2 warnings");
  });

  it("singularizes counts of 1 in the tooltip", () => {
    const r = renderStatusBar({
      errorCount: 1,
      warningCount: 1,
      dialect: "general",
      configSource: "config-file",
      visible: true,
    });
    expect(r.text).toBe("Papia $(error) 1 $(warning) 1");
    expect(r.tooltip).toContain("1 error, 1 warning");
  });

  it("produces a tooltip with the click hint and config source", () => {
    const r = renderStatusBar({
      errorCount: 0,
      warningCount: 0,
      dialect: "general",
      configSource: "settings-default",
      visible: true,
    });
    expect(r.tooltip).toContain("Click to open Problems panel");
    expect(r.tooltip).toContain("default settings");
  });
});

describe("countAlupecDiagnostics", () => {
  it("counts errors and warnings only when source is alupec", () => {
    const list = [
      makeDiagnostic(vscode.DiagnosticSeverity.Error, "alupec"),
      makeDiagnostic(vscode.DiagnosticSeverity.Warning, "alupec"),
      makeDiagnostic(vscode.DiagnosticSeverity.Error, "eslint"),
      makeDiagnostic(vscode.DiagnosticSeverity.Information, "alupec"),
    ];
    expect(countAlupecDiagnostics(list)).toEqual({
      errorCount: 1,
      warningCount: 1,
    });
  });

  it("returns zero counts for an empty list", () => {
    expect(countAlupecDiagnostics([])).toEqual({
      errorCount: 0,
      warningCount: 0,
    });
  });
});

describe("refreshStatusBar", () => {
  function baseDeps(overrides: Partial<StatusBarDeps> = {}): StatusBarDeps & {
    item: StatusBarItemLike & { _shown: boolean };
  } {
    const item = makeStatusBarItem();
    return {
      item,
      getActiveEditor: () => undefined,
      getDiagnostics: () => [],
      getSnapshotState: () => ({
        dialect: "general",
        configSource: "settings-default",
      }),
      ...overrides,
    };
  }

  it("hides the item when no editor is active", () => {
    const deps = baseDeps();
    const result = refreshStatusBar(deps);
    expect(result.visible).toBe(false);
    expect(deps.item.hide as ReturnType<typeof vi.fn>).toHaveBeenCalled();
    expect(deps.item._shown).toBe(false);
  });

  it("hides the item when the active editor is not markdown/mdx", () => {
    const deps = baseDeps({
      getActiveEditor: () => ({
        document: {
          languageId: "plaintext",
          uri: vscode.Uri.file("/notes.txt"),
        },
      }),
    });
    const result = refreshStatusBar(deps);
    expect(result.visible).toBe(false);
  });

  it("shows the item with compact text for markdown editors", () => {
    const uri = vscode.Uri.file("/doc.md");
    const diag = makeDiagnostic(vscode.DiagnosticSeverity.Error, "alupec");
    const deps = baseDeps({
      getActiveEditor: () => ({ document: { languageId: "markdown", uri } }),
      getDiagnostics: (u) => (u.toString() === uri.toString() ? [diag] : []),
      getSnapshotState: () => ({
        dialect: "sotavento",
        configSource: "config-file",
      }),
    });
    const result = refreshStatusBar(deps);
    expect(result.visible).toBe(true);
    expect(result.errorCount).toBe(1);
    expect(result.warningCount).toBe(0);
    expect(deps.item.text).toBe("Papia $(error) 1");
    expect(deps.item.tooltip).toContain("sotavento");
    expect(deps.item.tooltip).toContain("papia.config.json");
    expect(deps.item._shown).toBe(true);
  });

  it("handles mdx editors as supported", () => {
    const uri = vscode.Uri.file("/post.mdx");
    const deps = baseDeps({
      getActiveEditor: () => ({ document: { languageId: "mdx", uri } }),
      getDiagnostics: () => [],
      getSnapshotState: () => ({
        dialect: "general",
        configSource: "config-file",
      }),
    });
    const result = refreshStatusBar(deps);
    expect(result.visible).toBe(true);
    expect(deps.item.text).toBe("Papia $(check)");
  });

  it("ignores diagnostics from other sources when computing counts", () => {
    const uri = vscode.Uri.file("/doc.md");
    const deps = baseDeps({
      getActiveEditor: () => ({ document: { languageId: "markdown", uri } }),
      getDiagnostics: () => [
        makeDiagnostic(vscode.DiagnosticSeverity.Error, "eslint"),
        makeDiagnostic(vscode.DiagnosticSeverity.Warning, "eslint"),
      ],
    });
    const result = refreshStatusBar(deps);
    expect(result.errorCount).toBe(0);
    expect(result.warningCount).toBe(0);
    expect(deps.item.text).toBe("Papia $(check)");
  });
});
