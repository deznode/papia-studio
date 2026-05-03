import * as vscode from 'vscode';
import type { DialectPreference } from '@papia/text-core';
import { lintText, type LintTextOptions } from './lint-active.js';
import { runQueue } from '../utils/concurrency.js';
import type { AlupecDiagnostic } from '../adapters/diagnostic-adapter.js';

/** Glob patterns surfaced for the search. Inline-listed in package metadata too (FR-7). */
export const LINT_WORKSPACE_INCLUDE = '**/*.{md,mdx}';
export const LINT_WORKSPACE_EXCLUDE = '**/{node_modules,.git,dist,build,.next}/**';

export interface LintWorkspaceDeps {
  /** Concurrency cap; production reads `alupec.lintWorkspaceConcurrency` (1–16). */
  concurrency: number;
  /** Active dialect (resolved by `extension.ts`). */
  dialect: DialectPreference;
  /** Promote warnings to errors. */
  treatWarningsAsErrors?: boolean;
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
      token: vscode.CancellationToken,
    ) => Promise<R>,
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
  failed: number;
  cancelled: boolean;
  durationMs: number;
}

/** Decide which language id matches a uri. Strict: only `.md` and `.mdx` are linted. */
function inferLanguage(uri: vscode.Uri): 'markdown' | 'mdx' | undefined {
  const path = uri.fsPath;
  if (path.endsWith('.mdx')) return 'mdx';
  if (path.endsWith('.md')) return 'markdown';
  return undefined;
}

const TEXT_DECODER = new TextDecoder('utf-8', { fatal: false });

/**
 * Lint every `.md`/`.mdx` file in the workspace. Diagnostics persist on the
 * shared collection (per FR-7) — they only clear on a subsequent edit, save,
 * or close of the file. Cancellation aborts pending workers and short-circuits
 * the queue; in-flight workers receive the AbortSignal and bail at their next
 * I/O await.
 */
export async function runLintWorkspace(deps: LintWorkspaceDeps): Promise<LintWorkspaceSummary> {
  const start = Date.now();
  const uris = await deps.findFiles(LINT_WORKSPACE_INCLUDE, LINT_WORKSPACE_EXCLUDE);

  if (uris.length === 0) {
    deps.showInfo('ALUPEC: No Markdown files found in workspace.');
    return { total: 0, linted: 0, failed: 0, cancelled: false, durationMs: Date.now() - start };
  }

  const summary = await deps.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: `ALUPEC: Linting ${uris.length} Markdown file${uris.length === 1 ? '' : 's'}…`,
      cancellable: true,
    },
    async (progress, token) => {
      const ac = new AbortController();
      const cancelSub = token.onCancellationRequested(() => ac.abort());
      const total = uris.length;
      let linted = 0;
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
            if (!language) return;

            const bytes = await deps.readFile(uri);
            if (signal.aborted) throw newAbortError();
            const text = TEXT_DECODER.decode(bytes);
            const options: LintTextOptions = {
              isMdx: language === 'mdx',
              dialect: deps.dialect,
              treatWarningsAsErrors: deps.treatWarningsAsErrors,
            };
            const diagnostics = lintText(text, options);
            if (signal.aborted) throw newAbortError();
            deps.setDiagnostics(uri, diagnostics);
          },
          onProgress: ({ index, result, doneCount }) => {
            if (result.status === 'fulfilled') linted++;
            else if (result.status === 'rejected') {
              if (!isAbortError(result.reason)) {
                failed++;
                deps.log?.(
                  `ALUPEC: Failed to lint ${uris[index]?.fsPath ?? '<unknown>'}: ${describeError(result.reason)}`,
                );
              }
            }
            const percent = Math.floor((doneCount / total) * 100);
            const increment = percent - lastReportedPercent;
            lastReportedPercent = percent;
            progress.report({
              message: `${doneCount}/${total} · ${linted} linted${failed > 0 ? `, ${failed} failed` : ''}`,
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
        failed,
        cancelled: token.isCancellationRequested,
        durationMs: Date.now() - start,
      } satisfies LintWorkspaceSummary;
    },
  );

  if (summary.cancelled) {
    deps.showWarning?.(
      `ALUPEC: Lint workspace cancelled. ${summary.linted}/${summary.total} files linted.`,
    );
  } else if (summary.failed > 0) {
    deps.showWarning?.(
      `ALUPEC: Linted ${summary.linted}/${summary.total} files (${summary.failed} failed — see ALUPEC output channel).`,
    );
  } else {
    deps.showInfo(`ALUPEC: Linted ${summary.linted}/${summary.total} Markdown files.`);
  }
  return summary;
}

function newAbortError(): DOMException {
  // DOMException is available in Node 18+ extension host runtime.
  return new DOMException('Aborted', 'AbortError');
}

function isAbortError(reason: unknown): boolean {
  if (reason instanceof Error && reason.name === 'AbortError') return true;
  if (typeof reason === 'object' && reason !== null && 'name' in reason) {
    return (reason as { name?: string }).name === 'AbortError';
  }
  return false;
}

function describeError(reason: unknown): string {
  if (reason instanceof Error) return reason.message;
  if (typeof reason === 'string') return reason;
  return 'unknown error';
}
