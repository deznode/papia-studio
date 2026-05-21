import { describe, it, expect, vi, beforeEach } from "vitest";
import * as vscode from "vscode";
import {
  runOpenConfig,
  DEFAULT_CONFIG_TEMPLATE,
  type OpenConfigDeps,
} from "../open-config.js";
import { parsePapiaConfig } from "@papia/text-core";

function makeWorkspaceFolder(fsPath = "/tmp/proj"): vscode.WorkspaceFolder {
  return {
    uri: vscode.Uri.file(fsPath),
    name: "proj",
    index: 0,
  };
}

function makeDeps(overrides: Partial<OpenConfigDeps> = {}): OpenConfigDeps {
  return {
    getWorkspaceFolder: () => makeWorkspaceFolder(),
    fileExists: vi.fn(async () => false),
    writeFile: vi.fn(async () => undefined),
    openTextDocument: vi.fn(async (uri) => ({ uri })),
    showTextDocument: vi.fn(async () => undefined),
    showInfo: vi.fn(),
    showWarning: vi.fn(),
    showError: vi.fn(),
    confirm: vi.fn(async () => true),
    log: vi.fn(),
    ...overrides,
  };
}

describe("runOpenConfig", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows error and bails when no workspace folder is open", async () => {
    const deps = makeDeps({ getWorkspaceFolder: () => undefined });
    await runOpenConfig(deps);
    expect(deps.showError).toHaveBeenCalledWith(
      expect.stringMatching(/workspace/i)
    );
    expect(deps.openTextDocument).not.toHaveBeenCalled();
    expect(deps.writeFile).not.toHaveBeenCalled();
  });

  it("opens existing papia.config.json without prompting or writing", async () => {
    const deps = makeDeps({
      fileExists: vi.fn(async () => true),
    });
    await runOpenConfig(deps);
    expect(deps.confirm).not.toHaveBeenCalled();
    expect(deps.writeFile).not.toHaveBeenCalled();
    expect(deps.openTextDocument).toHaveBeenCalledTimes(1);
    expect(deps.showTextDocument).toHaveBeenCalledTimes(1);
    const openedUri = (deps.openTextDocument as ReturnType<typeof vi.fn>).mock
      .calls[0]![0] as vscode.Uri;
    expect(openedUri.fsPath).toMatch(/papia\.config\.json$/);
  });

  it("prompts for confirmation when no config exists", async () => {
    const deps = makeDeps({
      confirm: vi.fn(async () => false),
    });
    await runOpenConfig(deps);
    expect(deps.confirm).toHaveBeenCalledTimes(1);
    expect(deps.writeFile).not.toHaveBeenCalled();
    expect(deps.openTextDocument).not.toHaveBeenCalled();
  });

  it("scaffolds and opens a fresh config when user confirms", async () => {
    const deps = makeDeps({
      confirm: vi.fn(async () => true),
    });
    await runOpenConfig(deps);
    expect(deps.writeFile).toHaveBeenCalledTimes(1);
    const writeArgs = (deps.writeFile as ReturnType<typeof vi.fn>).mock
      .calls[0]!;
    const writtenUri = writeArgs[0] as vscode.Uri;
    const writtenContent = writeArgs[1] as Uint8Array;
    expect(writtenUri.fsPath).toMatch(/papia\.config\.json$/);
    const decoded = new TextDecoder("utf-8").decode(writtenContent);
    expect(JSON.parse(decoded)).toEqual(DEFAULT_CONFIG_TEMPLATE);
    expect(deps.openTextDocument).toHaveBeenCalledTimes(1);
    expect(deps.showTextDocument).toHaveBeenCalledTimes(1);
  });

  it("default template parses cleanly via @papia/text-core papiaConfigSchema", () => {
    const result = parsePapiaConfig(DEFAULT_CONFIG_TEMPLATE);
    expect(result.ok).toBe(true);
  });

  it("default template specifies the env var fallback for the API key", () => {
    expect(DEFAULT_CONFIG_TEMPLATE.apiKey).toEqual({
      envVar: "GOOGLE_GENERATIVE_AI_API_KEY",
    });
  });
});
