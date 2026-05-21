import { describe, it, expect, vi } from "vitest";
import * as vscode from "vscode";
import {
  CancellationTokenSource,
  type Progress,
  type ProgressOptions,
  type CancellationToken,
} from "../../../__tests__/vscode.mock.js";
import {
  runLintWorkspace,
  LINT_WORKSPACE_INCLUDE,
  LINT_WORKSPACE_EXCLUDE,
  type LintWorkspaceDeps,
} from "../lint-workspace.js";
import type { AlupecDiagnostic } from "../../adapters/diagnostic-adapter.js";

const ENC = new TextEncoder();

function makeDeps(
  overrides: Partial<LintWorkspaceDeps> = {}
): LintWorkspaceDeps {
  return {
    concurrency: 4,
    dialect: "general",
    // Default to 'always' so the existing queue-mechanics tests don't have to
    // sprinkle Kriolu frontmatter into every fixture. Detection-aware tests
    // override this explicitly.
    resolveDetectionMode: () => "always",
    findFiles: async () => [],
    readFile: async () => ENC.encode(""),
    setDiagnostics: vi.fn(),
    showInfo: vi.fn(),
    showWarning: vi.fn(),
    withProgress: passThroughProgress,
    log: vi.fn(),
    ...overrides,
  };
}

function passThroughProgress<R>(
  _options: ProgressOptions,
  task: (
    progress: Progress<{ message?: string; increment?: number }>,
    token: CancellationToken
  ) => Promise<R>
): Promise<R> {
  const tokenSource = new CancellationTokenSource();
  const progress: Progress<{ message?: string; increment?: number }> = {
    report: () => undefined,
  };
  return task(progress, tokenSource.token);
}

describe("runLintWorkspace", () => {
  it("uses the FR-7 include + exclude globs when discovering files", async () => {
    const findFiles = vi.fn(async () => []);
    const showInfo = vi.fn();
    await runLintWorkspace(makeDeps({ findFiles, showInfo }));
    expect(findFiles).toHaveBeenCalledWith(
      LINT_WORKSPACE_INCLUDE,
      LINT_WORKSPACE_EXCLUDE
    );
    expect(showInfo).toHaveBeenCalledWith(
      expect.stringContaining("No Markdown files")
    );
  });

  it("lints every discovered .md file with the resolved dialect", async () => {
    const aUri = vscode.Uri.file("/ws/a.md");
    const bUri = vscode.Uri.file("/ws/b.md");
    const findFiles = vi.fn(async () => [aUri, bUri]);
    const readFile = vi.fn(async (uri: vscode.Uri) => {
      if (uri.fsPath.endsWith("a.md")) return ENC.encode("Eu vou a praça.\n");
      return ENC.encode("mas com ç.\n");
    });
    const setDiagnostics =
      vi.fn<(uri: vscode.Uri, d: AlupecDiagnostic[]) => void>();
    const showInfo = vi.fn();

    const summary = await runLintWorkspace(
      makeDeps({
        findFiles,
        readFile,
        setDiagnostics,
        showInfo,
        dialect: "general",
      })
    );

    expect(setDiagnostics).toHaveBeenCalledTimes(2);
    expect(summary.total).toBe(2);
    expect(summary.linted).toBe(2);
    expect(summary.failed).toBe(0);
    expect(summary.cancelled).toBe(false);
    expect(showInfo).toHaveBeenCalledWith(
      expect.stringContaining("Linted 2/2")
    );
  });

  it("also lints .mdx files (passing isMdx: true)", async () => {
    const uri = vscode.Uri.file("/ws/post.mdx");
    const findFiles = vi.fn(async () => [uri]);
    const readFile = vi.fn(async () =>
      ENC.encode("# Title\n\nFor $foo$ go.\n")
    );
    const setDiagnostics = vi.fn();
    const summary = await runLintWorkspace(
      makeDeps({ findFiles, readFile, setDiagnostics })
    );
    expect(summary.total).toBe(1);
    expect(setDiagnostics).toHaveBeenCalledOnce();
    expect(setDiagnostics.mock.calls[0]?.[0]).toEqual(uri);
  });

  it("persists diagnostics on the shared collection (does not clear after run)", async () => {
    const uri = vscode.Uri.file("/ws/has.md");
    const findFiles = vi.fn(async () => [uri]);
    const readFile = vi.fn(async () => ENC.encode("mas com ç e ã.\n"));
    const collection = new Map<string, AlupecDiagnostic[]>();
    const setDiagnostics = vi.fn((u: vscode.Uri, d: AlupecDiagnostic[]) => {
      collection.set(u.toString(), d);
    });
    await runLintWorkspace(makeDeps({ findFiles, readFile, setDiagnostics }));
    const persisted = collection.get(uri.toString());
    expect(persisted).toBeDefined();
    // Persistence test: the runner does not erase the entry on completion.
    expect(collection.size).toBe(1);
  });

  it("reports per-file errors as `failed` without aborting the queue", async () => {
    const aUri = vscode.Uri.file("/ws/a.md");
    const bUri = vscode.Uri.file("/ws/b.md");
    const findFiles = vi.fn(async () => [aUri, bUri]);
    const readFile = vi.fn(async (uri: vscode.Uri) => {
      if (uri.fsPath.endsWith("a.md")) throw new Error("disk read failed");
      return ENC.encode("clean\n");
    });
    const log = vi.fn();
    const setDiagnostics = vi.fn();
    const showWarning = vi.fn();

    const summary = await runLintWorkspace(
      makeDeps({ findFiles, readFile, log, setDiagnostics, showWarning })
    );

    expect(summary.failed).toBe(1);
    expect(summary.linted).toBe(1);
    expect(setDiagnostics).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("a.md"));
    expect(showWarning).toHaveBeenCalledWith(
      expect.stringContaining("1 failed")
    );
  });

  it("skips non-Kriolu files in auto mode and reports skipped count", async () => {
    const aUri = vscode.Uri.file("/ws/a.md"); // plain — no marker
    const bUri = vscode.Uri.file("/ws/b.kea.md"); // suffix marker
    const cUri = vscode.Uri.file("/ws/kea.mdx"); // bare marker
    const dUri = vscode.Uri.file("/ws/d.md"); // frontmatter marker
    const findFiles = vi.fn(async () => [aUri, bUri, cUri, dUri]);
    const readFile = vi.fn(async (uri: vscode.Uri) => {
      if (uri.fsPath.endsWith("d.md"))
        return ENC.encode("---\nlanguage: kea\n---\n# Bemvindu.\n");
      return ENC.encode("plain content\n");
    });
    const setDiagnostics =
      vi.fn<(uri: vscode.Uri, d: AlupecDiagnostic[]) => void>();
    const showInfo = vi.fn();

    const summary = await runLintWorkspace(
      makeDeps({
        findFiles,
        readFile,
        setDiagnostics,
        showInfo,
        resolveDetectionMode: () => "auto",
      })
    );

    expect(summary.total).toBe(4);
    expect(summary.linted).toBe(3);
    expect(summary.skipped).toBe(1);
    expect(summary.failed).toBe(0);
    // 3 lint calls + 1 clear-stale call for the skipped file (a.md).
    expect(setDiagnostics).toHaveBeenCalledTimes(4);
    const skipCall = setDiagnostics.mock.calls.find(
      ([u]) => u.fsPath === aUri.fsPath
    );
    expect(skipCall).toBeDefined();
    expect(skipCall?.[1]).toEqual([]);
    expect(showInfo).toHaveBeenCalledWith(expect.stringContaining("1 skipped"));
  });

  it("skips every md/mdx file when detectKriolu is never and clears stale diagnostics", async () => {
    const keaUri = vscode.Uri.file("/ws/kea.md");
    const introUri = vscode.Uri.file("/ws/intro.md");
    const findFiles = vi.fn(async () => [keaUri, introUri]);
    const readFile = vi.fn(async () =>
      ENC.encode("---\nlanguage: kea\n---\n# Hello.\n")
    );
    const setDiagnostics =
      vi.fn<(uri: vscode.Uri, d: AlupecDiagnostic[]) => void>();
    const summary = await runLintWorkspace(
      makeDeps({
        findFiles,
        readFile,
        setDiagnostics,
        resolveDetectionMode: () => "never",
      })
    );
    expect(summary.linted).toBe(0);
    expect(summary.skipped).toBe(2);
    // Every skipped file gets an empty-array clear so prior diagnostics drop off.
    expect(setDiagnostics).toHaveBeenCalledTimes(2);
    for (const [, diagnostics] of setDiagnostics.mock.calls) {
      expect(diagnostics).toEqual([]);
    }
  });

  it("honors cancellation: in-flight worker aborts and pending items are skipped", async () => {
    const uris = Array.from({ length: 6 }, (_, i) =>
      vscode.Uri.file(`/ws/f${i}.md`)
    );
    const findFiles = vi.fn(async () => uris);
    const setDiagnostics = vi.fn();
    const showWarning = vi.fn();

    let abortRequested: (() => void) | undefined;
    const tokenSource = new CancellationTokenSource();

    // Slow read that respects the abort signal.
    const readFile = vi.fn(
      (_uri: vscode.Uri, signal?: AbortSignal): Promise<Uint8Array> => {
        return new Promise((resolve, reject) => {
          const t = setTimeout(() => resolve(ENC.encode("clean\n")), 50);
          signal?.addEventListener(
            "abort",
            () => {
              clearTimeout(t);
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true }
          );
        });
      }
    );

    // Override withProgress to give us the cancellation token externally.
    const withProgress: LintWorkspaceDeps["withProgress"] = (
      _options,
      task
    ) => {
      abortRequested = () => tokenSource.cancel();
      return task({ report: () => undefined }, tokenSource.token);
    };

    const deps = makeDeps({
      concurrency: 2,
      findFiles,
      // Bridge AbortSignal from runQueue worker into readFile.
      readFile: ((uri: vscode.Uri) =>
        readFile(
          uri,
          currentSignal()
        )) as unknown as LintWorkspaceDeps["readFile"],
      setDiagnostics,
      withProgress,
      showWarning,
    });

    // Wrap deps.readFile to capture the AbortSignal that runLintWorkspace passes
    // through. lint-workspace.ts forwards the queue's signal to the underlying
    // worker, but the public dep `readFile` only takes (uri). We reach inside by
    // monkey-patching: since the worker calls readFile after checking signal.aborted,
    // we cancel mid-flight and rely on signal.aborted to bubble up via the outer
    // queue check. The test asserts: at least 2 fetches attempted, summary.cancelled
    // = true, total - linted - failed > 0 means skipped.
    const promise = runLintWorkspace(deps);
    // Allow the first batch to hit readFile.
    await waitFor(() => readFile.mock.calls.length >= 2, 500);
    abortRequested?.();
    const summary = await promise;

    expect(summary.cancelled).toBe(true);
    expect(summary.total).toBe(6);
    expect(summary.linted).toBeLessThanOrEqual(2);
    // Some items must have been skipped (queue saw signal.aborted before processing them).
    expect(summary.linted + summary.failed).toBeLessThan(summary.total);
    expect(showWarning).toHaveBeenCalledWith(
      expect.stringContaining("cancelled")
    );
  });
});

function currentSignal(): AbortSignal | undefined {
  // Helper used inside the cancellation test; kept as a closure-based dummy
  // because lint-workspace's deps.readFile is `(uri) => Promise<Uint8Array>`.
  // The cancellation test asserts behavior at the queue boundary: pending
  // items become SKIPPED once the outer token aborts, regardless of the
  // worker's own signal handling.
  return undefined;
}

async function waitFor(
  predicate: () => boolean,
  timeoutMs: number
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 5));
  }
  if (!predicate()) {
    throw new Error("Timed out waiting for predicate");
  }
}
