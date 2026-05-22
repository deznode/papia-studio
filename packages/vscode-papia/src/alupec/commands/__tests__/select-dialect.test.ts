import { describe, it, expect, vi, beforeEach } from "vitest";
import * as vscode from "vscode";
import { runSelectDialect, type SelectDialectDeps } from "../select-dialect.js";

interface PickRecord {
  items: readonly vscode.QuickPickItem[];
  options?: vscode.QuickPickOptions;
}

function makeDeps(
  overrides: Partial<SelectDialectDeps> = {}
): SelectDialectDeps {
  const picks: PickRecord[] = [];
  const updates: Array<{
    key: string;
    value: unknown;
    target: vscode.ConfigurationTarget | boolean | undefined;
  }> = [];
  const deps: SelectDialectDeps = {
    showQuickPick: vi.fn(
      async <T extends vscode.QuickPickItem>(
        items: T[],
        options?: vscode.QuickPickOptions
      ): Promise<T | undefined> => {
        picks.push({ items, options });
        return items[0];
      }
    ),
    updateConfig: vi.fn(async (key, value, target) => {
      updates.push({ key, value, target });
    }),
    hasWorkspaceFolder: () => true,
    relintOpenDocuments: vi.fn(),
    showInfo: vi.fn(),
    log: vi.fn(),
    ...overrides,
  };
  (deps as unknown as { _picks: PickRecord[] })._picks = picks;
  (deps as unknown as { _updates: typeof updates })._updates = updates;
  return deps;
}

describe("runSelectDialect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("persists the dialect to Workspace scope and triggers relint", async () => {
    const deps = makeDeps({
      showQuickPick: vi
        .fn()
        // First pick: dialect (general)
        .mockImplementationOnce(
          async (items: vscode.QuickPickItem[]) => items[0]
        )
        // Second pick: scope (Workspace by default first)
        .mockImplementationOnce(
          async (items: vscode.QuickPickItem[]) => items[0]
        ),
    });
    await runSelectDialect(deps);
    expect(deps.updateConfig).toHaveBeenCalledTimes(1);
    const [key, value, target] = (deps.updateConfig as ReturnType<typeof vi.fn>)
      .mock.calls[0]!;
    expect(key).toBe("alupec.dialect");
    expect(value).toBe("general");
    expect(target).toBe(vscode.ConfigurationTarget.Workspace);
    expect(deps.relintOpenDocuments).toHaveBeenCalledTimes(1);
  });

  it("persists to User scope when chosen", async () => {
    const deps = makeDeps({
      showQuickPick: vi
        .fn()
        .mockImplementationOnce(
          async (items: vscode.QuickPickItem[]) => items[1]
        ) // sotavento
        .mockImplementationOnce(
          async (items: vscode.QuickPickItem[]) => items[1]
        ), // User
    });
    await runSelectDialect(deps);
    const [key, value, target] = (deps.updateConfig as ReturnType<typeof vi.fn>)
      .mock.calls[0]!;
    expect(key).toBe("alupec.dialect");
    expect(value).toBe("sotavento");
    expect(target).toBe(vscode.ConfigurationTarget.Global);
  });

  it("skips Workspace option when no workspace folder is open", async () => {
    const deps = makeDeps({
      hasWorkspaceFolder: () => false,
      showQuickPick: vi
        .fn()
        .mockImplementationOnce(
          async (items: vscode.QuickPickItem[]) => items[0]
        ) // general
        .mockImplementationOnce(
          async (items: vscode.QuickPickItem[]) => items[0]
        ), // only User offered
    });
    await runSelectDialect(deps);
    // Inspect the second pick's items — should only have one entry (User).
    const scopePick = (deps.showQuickPick as ReturnType<typeof vi.fn>).mock
      .calls[1]![0] as vscode.QuickPickItem[];
    expect(scopePick).toHaveLength(1);
    expect(scopePick[0]!.label).toMatch(/user/i);
    const target = (deps.updateConfig as ReturnType<typeof vi.fn>).mock
      .calls[0]![2];
    expect(target).toBe(vscode.ConfigurationTarget.Global);
  });

  it("aborts when user cancels the dialect pick", async () => {
    const deps = makeDeps({
      showQuickPick: vi.fn(async () => undefined),
    });
    await runSelectDialect(deps);
    expect(deps.updateConfig).not.toHaveBeenCalled();
    expect(deps.relintOpenDocuments).not.toHaveBeenCalled();
  });

  it("aborts when user cancels the scope pick (after picking dialect)", async () => {
    const deps = makeDeps({
      showQuickPick: vi
        .fn()
        .mockImplementationOnce(
          async (items: vscode.QuickPickItem[]) => items[0]
        )
        .mockImplementationOnce(async () => undefined),
    });
    await runSelectDialect(deps);
    expect(deps.updateConfig).not.toHaveBeenCalled();
    expect(deps.relintOpenDocuments).not.toHaveBeenCalled();
  });

  it("offers exactly the three valid dialect options", async () => {
    const deps = makeDeps({ showQuickPick: vi.fn(async () => undefined) });
    await runSelectDialect(deps);
    const dialectItems = (deps.showQuickPick as ReturnType<typeof vi.fn>).mock
      .calls[0]![0] as vscode.QuickPickItem[];
    expect(dialectItems.map((i) => i.label).sort()).toEqual([
      "barlavento",
      "general",
      "sotavento",
    ]);
  });
});
