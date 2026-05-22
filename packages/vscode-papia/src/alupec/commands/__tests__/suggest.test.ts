import { describe, it, expect, vi, beforeEach } from "vitest";
import * as vscode from "vscode";
import type { SuggestionResult } from "@papia/llm-core";
import {
  runSuggest,
  type SuggestRunDeps,
  type SuggestRunArgs,
} from "../suggest.js";

const SAMPLE_API_KEY = "AIzaSy-fake-key";

function makeArgs(overrides: Partial<SuggestRunArgs> = {}): SuggestRunArgs {
  return {
    uri: vscode.Uri.file("/tmp/doc.md"),
    range: new vscode.Range(0, 0, 0, 3),
    word: "mas",
    ruleId: "ALUPEC_CALQUE_MAS",
    message: "mas → ma calque",
    expected: undefined,
    ...overrides,
  };
}

function makeDeps(
  overrides: Partial<SuggestRunDeps> = {},
  context: { word?: string } = {}
): SuggestRunDeps {
  const log: string[] = [];
  return {
    resolveConfig: vi.fn(async () => ({
      apiKey: SAMPLE_API_KEY,
      dialect: "general" as const,
      model: "gemini-2.5-flash",
    })),
    callSuggest: vi.fn(
      async (): Promise<SuggestionResult[]> => [
        { text: "ma", rationale: "preferred Kriolu form" },
      ]
    ),
    showQuickPick: vi.fn(
      async <T>(items: T[]): Promise<T | undefined> => items[0]
    ),
    showError: vi.fn((msg: string) => {
      log.push(msg);
    }),
    showInfo: vi.fn((msg: string) => {
      log.push(msg);
    }),
    applyEdit: vi.fn(async () => true),
    // Default: no drift — return whatever word the test expects so the apply path runs.
    getCurrentText: vi.fn(async () => context.word ?? "mas"),
    withProgress: async <R>(
      _options: vscode.ProgressOptions,
      task: (
        progress: vscode.Progress<{ message?: string; increment?: number }>,
        token: vscode.CancellationToken
      ) => Promise<R>
    ): Promise<R> => {
      const tokenSource = new vscode.CancellationTokenSource();
      const progress = { report: vi.fn() } as unknown as vscode.Progress<{
        message?: string;
        increment?: number;
      }>;
      try {
        return await task(progress, tokenSource.token);
      } finally {
        tokenSource.dispose();
      }
    },
    log: vi.fn((msg: string) => {
      log.push(msg);
    }),
    ...overrides,
  };
}

describe("runSuggest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows info hint and bails when invoked from the Command Palette (args undefined)", async () => {
    const deps = makeDeps();
    await runSuggest(undefined as unknown as SuggestRunArgs, deps);
    expect(deps.showInfo).toHaveBeenCalledWith(
      expect.stringMatching(/code action/i)
    );
    expect(deps.resolveConfig).not.toHaveBeenCalled();
    expect(deps.callSuggest).not.toHaveBeenCalled();
    expect(deps.applyEdit).not.toHaveBeenCalled();
  });

  it("shows info hint and bails when args.word is empty", async () => {
    const deps = makeDeps();
    await runSuggest(makeArgs({ word: "" }), deps);
    expect(deps.showInfo).toHaveBeenCalledWith(
      expect.stringMatching(/code action/i)
    );
    expect(deps.callSuggest).not.toHaveBeenCalled();
  });

  it("happy path: applies the chosen suggestion as a WorkspaceEdit", async () => {
    const deps = makeDeps();
    const args = makeArgs();
    await runSuggest(args, deps);

    expect(deps.callSuggest).toHaveBeenCalledTimes(1);
    expect(deps.applyEdit).toHaveBeenCalledTimes(1);
    const edit = (deps.applyEdit as ReturnType<typeof vi.fn>).mock
      .calls[0]![0] as vscode.WorkspaceEdit;
    expect(edit.size).toBe(1);
    const entries = (
      edit as unknown as { entries(): { newText: string }[] }
    ).entries();
    expect(entries[0]!.newText).toBe("ma");
  });

  it("shows error toast and bails when no apiKey is resolved", async () => {
    const deps = makeDeps({
      resolveConfig: vi.fn(async () => ({
        apiKey: undefined,
        dialect: "general" as const,
        model: undefined,
      })),
    });
    await runSuggest(makeArgs(), deps);
    expect(deps.showError).toHaveBeenCalledTimes(1);
    expect(
      (deps.showError as ReturnType<typeof vi.fn>).mock.calls[0]![0]
    ).toMatch(/api key/i);
    expect(deps.callSuggest).not.toHaveBeenCalled();
    expect(deps.applyEdit).not.toHaveBeenCalled();
  });

  it("shows info toast when llm-core returns no suggestions", async () => {
    const deps = makeDeps({
      callSuggest: vi.fn(async () => []),
    });
    await runSuggest(makeArgs(), deps);
    expect(deps.showInfo).toHaveBeenCalledWith(
      expect.stringMatching(/no suggestions/i)
    );
    expect(deps.applyEdit).not.toHaveBeenCalled();
  });

  it("does nothing when user cancels the QuickPick", async () => {
    const deps = makeDeps({
      showQuickPick: vi.fn(async () => undefined),
    });
    await runSuggest(makeArgs(), deps);
    expect(deps.callSuggest).toHaveBeenCalledTimes(1);
    expect(deps.applyEdit).not.toHaveBeenCalled();
  });

  it("passes AbortSignal from withProgress token to callSuggest", async () => {
    const deps = makeDeps();
    await runSuggest(makeArgs(), deps);
    const callArg = (deps.callSuggest as ReturnType<typeof vi.fn>).mock
      .calls[0]![0];
    expect(callArg.signal).toBeDefined();
    expect(callArg.signal).toBeInstanceOf(AbortSignal);
  });

  it("cancellation: aborts the in-flight call when the progress token is cancelled", async () => {
    const callRecord: { signal?: AbortSignal } = {};
    const deps = makeDeps({
      callSuggest: vi.fn(async ({ signal }: { signal?: AbortSignal }) => {
        callRecord.signal = signal;
        return new Promise<SuggestionResult[]>((_resolve, reject) => {
          signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError"))
          );
        });
      }),
      withProgress: async <R>(
        _options: vscode.ProgressOptions,
        task: (
          progress: vscode.Progress<{ message?: string; increment?: number }>,
          token: vscode.CancellationToken
        ) => Promise<R>
      ): Promise<R> => {
        const tokenSource = new vscode.CancellationTokenSource();
        const progress = { report: vi.fn() } as unknown as vscode.Progress<{
          message?: string;
          increment?: number;
        }>;
        // Cancel after the next tick.
        setTimeout(() => tokenSource.cancel(), 0);
        try {
          return await task(progress, tokenSource.token);
        } finally {
          tokenSource.dispose();
        }
      },
    });

    await runSuggest(makeArgs(), deps);
    expect(callRecord.signal?.aborted).toBe(true);
    expect(deps.applyEdit).not.toHaveBeenCalled();
    // Cancellation is treated as a non-error UX path; no error toast.
    expect(deps.showError).not.toHaveBeenCalled();
  });

  it("shows an error toast when callSuggest rejects (non-abort)", async () => {
    const deps = makeDeps({
      callSuggest: vi.fn(async () => {
        throw new Error("network down");
      }),
    });
    await runSuggest(makeArgs(), deps);
    expect(deps.showError).toHaveBeenCalledWith(
      expect.stringContaining("Suggestion failed")
    );
    expect(deps.applyEdit).not.toHaveBeenCalled();
  });

  it("never echoes the API key in any user-facing message or log", async () => {
    const log: string[] = [];
    const deps = makeDeps({
      callSuggest: vi.fn(async () => {
        throw new Error(`request failed with key=${SAMPLE_API_KEY}`); // simulating leaky upstream error
      }),
      showError: vi.fn((msg: string) => log.push(`[error] ${msg}`)),
      showInfo: vi.fn((msg: string) => log.push(`[info] ${msg}`)),
      log: vi.fn((msg: string) => log.push(`[log] ${msg}`)),
    });
    await runSuggest(makeArgs(), deps);
    for (const line of log) {
      expect(line).not.toContain(SAMPLE_API_KEY);
    }
  });

  it("scrubs the API key when it leaks via err.cause (nested SDK error)", async () => {
    const log: string[] = [];
    const deps = makeDeps({
      callSuggest: vi.fn(async () => {
        // Simulate @google/generative-ai wrapping a low-level fetch error
        // whose .message embeds the apiKey via the request URL query string.
        const inner = new Error(
          `fetch https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${SAMPLE_API_KEY} failed`
        );
        throw new Error("[400 Bad Request]", { cause: inner });
      }),
      showError: vi.fn((msg: string) => log.push(`[error] ${msg}`)),
      showInfo: vi.fn((msg: string) => log.push(`[info] ${msg}`)),
      log: vi.fn((msg: string) => log.push(`[log] ${msg}`)),
    });
    await runSuggest(makeArgs(), deps);
    expect(log.length).toBeGreaterThan(0); // ensure we asserted on at least one captured line
    for (const line of log) {
      expect(line).not.toContain(SAMPLE_API_KEY);
    }
  });

  it("drift guard: skips the edit and shows an info hint when the document text at args.range no longer matches args.word", async () => {
    // Simulates: lightbulb built when text was "mas" → user clicked Suggest →
    // LLM call ran → during the wait, another quick-fix changed the document
    // (or the user typed) so the range now contains different text.
    const deps = makeDeps({
      getCurrentText: vi.fn(async () => "frasão"), // anything ≠ args.word
    });
    await runSuggest(makeArgs(), deps);

    expect(deps.callSuggest).toHaveBeenCalledTimes(1);
    expect(deps.showQuickPick).toHaveBeenCalledTimes(1);
    expect(deps.applyEdit).not.toHaveBeenCalled();
    expect(deps.showInfo).toHaveBeenCalledWith(
      expect.stringMatching(/document changed/i)
    );
  });

  it("drift guard: skips the edit when getCurrentText returns undefined (document unreadable)", async () => {
    const deps = makeDeps({
      getCurrentText: vi.fn(async () => undefined),
    });
    await runSuggest(makeArgs(), deps);

    expect(deps.applyEdit).not.toHaveBeenCalled();
    expect(deps.showInfo).toHaveBeenCalledWith(
      expect.stringMatching(/document changed/i)
    );
  });

  it("passes word + variant + glossary to callSuggest", async () => {
    const deps = makeDeps({
      resolveConfig: vi.fn(async () => ({
        apiKey: SAMPLE_API_KEY,
        dialect: "sotavento" as const,
        model: "gemini-2.5-flash",
      })),
    });
    await runSuggest(makeArgs({ word: "porque" }), deps);
    const arg = (deps.callSuggest as ReturnType<typeof vi.fn>).mock
      .calls[0]![0];
    expect(arg).toMatchObject({
      text: "porque",
      sourceLanguage: "en",
      targetLanguage: "kv",
      variant: "sotavento",
      apiKey: SAMPLE_API_KEY,
      model: "gemini-2.5-flash",
    });
    expect(arg.glossary).toEqual([]);
  });
});
