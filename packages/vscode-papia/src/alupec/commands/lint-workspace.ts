import * as vscode from "vscode";
import {
  DEFAULT_LINT_POLICY,
  type DialectPreference,
  type GlossaryEntry,
  type LintPolicy,
  type UserWordEntry,
} from "@papia/text-core";
import { lintText, type LintTextOptions } from "./lint-active.js";
import { runQueue } from "../../shared/utils/concurrency.js";
import type { AlupecDiagnostic } from "../adapters/diagnostic-adapter.js";
import {
  isKrioluDocument,
  type DetectionMode,
} from "../../shared/utils/kriolu-detection.js";

/** Glob patterns surfaced for the search. Inline-listed in package metadata too (FR-7). */
export const LINT_WORKSPACE_INCLUDE = "**/*.{md,mdx}";
export const LINT_WORKSPACE_EXCLUDE =
  "**/{node_modules,.git,dist,build,.next}/**";

export interface LintWorkspaceDeps {
  /** Concurrency cap; production reads `alupec.lintWorkspaceConcurrency` (1–16). */
  concurrency: number;
  /** Active dialect (resolved by `extension.ts`). */
  dialect: DialectPreference;
  /** Promote warnings to errors. */
  treatWarningsAsErrors?: boolean;
  /** Opt-in lint policy flags (e.g. `strictSpec`) applied to the entire workspace sweep. */
  policy?: LintPolicy;
  /**
   * Project glossary entries (spec 036 W5). Optional — when present, every
   * file in the sweep is linted with a glossary fold using the file's own
   * text as `source` (vscode-papia has no notion of paired source/target).
   */
  glossary?: GlossaryEntry[];
  /**
   * Project word allowlist from `papia.vocabulary.txt` (ADR-0025). Optional —
   * when present, every file in the sweep suppresses ALUPEC diagnostics on
   * listed brand / technical / foreign tokens.
   */
  userWords?: UserWordEntry[];
  /** Resolves the Kriolu detection mode. Files that are not Kriolu in `auto` mode are counted as `skipped`. */
  resolveDetectionMode: () => DetectionMode;
  /** File discovery — production wires `vscode.workspace.findFiles`. */
  findFiles: (include: string, exclude: string) => Promise<vscode.Uri[]>;
  /** File read — production wires `vscode.workspace.fs.readFile`. */
  readFile: (uri: vscode.Uri) => Promise<Uint8Array>;
  /** Diagnostic sink — production wires the shared `alupec` collection. */
  setDiagnostics: (uri: vscode.Uri, diagnostics: AlupecDiagnostic[]) => void;
  /** `vscode.window.withProgress` — DI'd so tests can fake the cancellation token. */
  withProgress: <R>(
    options: vscode.ProgressOptions,
    task: (
      progress: vscode.Progress<{ message?: string; increment?: number }>,
      token: vscode.CancellationToken
    ) => Promise<R>
  ) => Promise<R>;
  /** Toast sinks. */
  showInfo: (message: string) => void;
  showWarning?: (message: string) => void;
  /** Optional log channel. */
  log?: (message: string) => void;
}

export interface LintWorkspaceSummary {
  total: number;
  linted: number;
  /** Files skipped because they were not detected as Kriolu (auto mode). */
  skipped: number;
  failed: number;
  cancelled: boolean;
  durationMs: number;
}

/** Decide which language id matches a uri. Strict: only `.md` and `.mdx` are linted. */
function inferLanguage(uri: vscode.Uri): "markdown" | "mdx" | undefined {
  const path = uri.fsPath;
  if (path.endsWith(".mdx")) return "mdx";
  if (path.endsWith(".md")) return "markdown";
  return undefined;
}

const TEXT_DECODER = new TextDecoder("utf-8", { fatal: false });

/**
 * Lint every `.md`/`.mdx` file in the workspace. Diagnostics persist on the
 * shared collection (per FR-7) — they only clear on a subsequent edit, save,
 * or close of the file. Cancellation aborts pending workers and short-circuits
 * the queue; in-flight workers receive the AbortSignal and bail at their next
 * I/O await.
 */
export async function runLintWorkspace(
  deps: LintWorkspaceDeps
): Promise<LintWorkspaceSummary> {
  const start = Date.now();
  const uris = await deps.findFiles(
    LINT_WORKSPACE_INCLUDE,
    LINT_WORKSPACE_EXCLUDE
  );

  if (uris.length === 0) {
    deps.showInfo("Papia: No Markdown files found in workspace.");
    return {
      total: 0,
      linted: 0,
      skipped: 0,
      failed: 0,
      cancelled: false,
      durationMs: Date.now() - start,
    };
  }

  const summary = await deps.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: `Papia: Linting ${uris.length} Markdown file${uris.length === 1 ? "" : "s"}…`,
      cancellable: true,
    },
    async (progress, token) => {
      const ac = new AbortController();
      const cancelSub = token.onCancellationRequested(() => ac.abort());
      const total = uris.length;
      let linted = 0;
      let skipped = 0;
      let failed = 0;
      let lastReportedPercent = 0;

      try {
        await runQueue({
          items: uris,
          concurrency: deps.concurrency,
          signal: ac.signal,
          worker: async (uri, signal) => {
            if (signal.aborted) throw newAbortError();
            const language = inferLanguage(uri);
            if (!language) return { skipped: false };

            const bytes = await deps.readFile(uri);
            if (signal.aborted) throw newAbortError();
            const text = TEXT_DECODER.decode(bytes);
            if (
              !isKrioluDocument({
                fsPath: uri.fsPath,
                getText: () => text,
                mode: deps.resolveDetectionMode(),
              })
            ) {
              // Clear any stale diagnostics from a prior run when this file was
              // in scope (e.g. v0.1.0, or before `detectKriolu` flipped to
              // `auto`/`never`). Without this, outdated ALUPEC problems would
              // linger on files that are now out of scope.
              deps.setDiagnostics(uri, []);
              return { skipped: true };
            }
            const options: LintTextOptions = {
              isMdx: language === "mdx",
              dialect: deps.dialect,
              treatWarningsAsErrors: deps.treatWarningsAsErrors,
              policy: deps.policy ?? DEFAULT_LINT_POLICY,
              ...(deps.glossary !== undefined && {
                glossary: deps.glossary,
                source: text,
              }),
              ...(deps.userWords !== undefined && {
                userWords: deps.userWords,
              }),
            };
            const diagnostics = lintText(text, options);
            if (signal.aborted) throw newAbortError();
            deps.setDiagnostics(uri, diagnostics);
            return { skipped: false };
          },
          onProgress: ({ index, result, doneCount }) => {
            if (result.status === "fulfilled") {
              if (result.value?.skipped) skipped++;
              else linted++;
            } else if (result.status === "rejected") {
              if (!isAbortError(result.reason)) {
                failed++;
                deps.log?.(
                  `Papia: Failed to lint ${uris[index]?.fsPath ?? "<unknown>"}: ${describeError(result.reason)}`
                );
              }
            }
            const percent = Math.floor((doneCount / total) * 100);
            const increment = percent - lastReportedPercent;
            lastReportedPercent = percent;
            const parts = [`${linted} linted`];
            if (skipped > 0) parts.push(`${skipped} skipped`);
            if (failed > 0) parts.push(`${failed} failed`);
            progress.report({
              message: `${doneCount}/${total} · ${parts.join(", ")}`,
              increment,
            });
          },
        });
      } finally {
        cancelSub.dispose();
      }

      return {
        total,
        linted,
        skipped,
        failed,
        cancelled: token.isCancellationRequested,
        durationMs: Date.now() - start,
      } satisfies LintWorkspaceSummary;
    }
  );

  const skipNote =
    summary.skipped > 0 ? `, ${summary.skipped} skipped non-Kriolu` : "";
  if (summary.cancelled) {
    deps.showWarning?.(
      `Papia: Lint workspace cancelled. ${summary.linted}/${summary.total} files linted${skipNote}.`
    );
  } else if (summary.failed > 0) {
    deps.showWarning?.(
      `Papia: Linted ${summary.linted}/${summary.total} files (${summary.failed} failed${skipNote} — see Papia Studio output channel).`
    );
  } else {
    deps.showInfo(
      `Papia: Linted ${summary.linted}/${summary.total} Kriolu files${skipNote}.`
    );
  }
  return summary;
}

function newAbortError(): DOMException {
  // DOMException is available in Node 18+ extension host runtime.
  return new DOMException("Aborted", "AbortError");
}

function isAbortError(reason: unknown): boolean {
  if (reason instanceof Error && reason.name === "AbortError") return true;
  if (typeof reason === "object" && reason !== null && "name" in reason) {
    return (reason as { name?: string }).name === "AbortError";
  }
  return false;
}

function describeError(reason: unknown): string {
  if (reason instanceof Error) return reason.message;
  if (typeof reason === "string") return reason;
  return "unknown error";
}
