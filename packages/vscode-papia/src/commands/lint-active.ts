import * as vscode from 'vscode';
import {
  ALL_ALUPEC_RULES,
  createLinter,
  type DialectPreference,
  type GlossaryEntry,
} from '@papia/text-core';
import { extractLintableRegions } from '../adapters/markdown-parser.js';
import {
  toDiagnosticsForRegion,
  type AlupecDiagnostic,
} from '../adapters/diagnostic-adapter.js';
import { debounce } from '../utils/debounce.js';
import { isKrioluTextDocument, type DetectionMode } from '../utils/kriolu-detection.js';

export interface LintTextOptions {
  isMdx: boolean;
  dialect?: DialectPreference;
  treatWarningsAsErrors?: boolean;
  /**
   * Project glossary entries (spec 036 W5). When provided together with
   * `source`, the linter folds `GlossaryCheck` annotations into its return.
   */
  glossary?: GlossaryEntry[];
  /**
   * Source-side text. The vscode extension only sees the active document
   * itself (no separate English source), so callers typically pass the same
   * text they're linting — the `avoid` policy still works against target,
   * while `must`/`should` only fire when the source term coincidentally
   * appears in the document.
   */
  source?: string;
  /**
   * Opt in to the spec-strict `AND_SPEC_RULE` (info-level nudges toward `ku`
   * for NP coordination + hard flag on `e`-as-"and"). Per spec 038-alupec-and-rule.
   */
  strictSpec?: boolean;
}

/**
 * Pure linting pipeline. Consumes raw document text + flags and produces
 * `AlupecDiagnostic[]` with absolute document positions. Used by
 * `registerLintActive()` for live editor linting and (in Wave 4) by
 * `lint-workspace`.
 */
export function lintText(text: string, options: LintTextOptions): AlupecDiagnostic[] {
  const linter = createLinter({ strictSpec: options.strictSpec ?? false }).registerAll(
    ALL_ALUPEC_RULES,
  );
  const regions = extractLintableRegions(text, { mdx: options.isMdx });

  const all: AlupecDiagnostic[] = [];
  for (const region of regions) {
    const annotations = linter.lint(region.text, {
      dialect: options.dialect,
      ...(options.glossary !== undefined && options.source !== undefined
        ? { glossary: options.glossary, source: options.source }
        : {}),
    });
    if (annotations.length === 0) continue;
    all.push(
      ...toDiagnosticsForRegion(annotations, text, region, {
        treatWarningsAsErrors: options.treatWarningsAsErrors,
      }),
    );
  }
  return all;
}

const SUPPORTED_LANGUAGES = new Set(['markdown', 'mdx']);

export function isSupportedDocument(doc: vscode.TextDocument): boolean {
  return SUPPORTED_LANGUAGES.has(doc.languageId);
}

export interface LintActiveDeps {
  /**
   * Resolves the active dialect + warnings policy + glossary fold inputs.
   * Re-evaluated per lint cycle so settings or glossary changes take effect
   * without re-registering the listener.
   */
  resolveOptions: (
    doc: vscode.TextDocument,
  ) => Pick<
    LintTextOptions,
    'dialect' | 'treatWarningsAsErrors' | 'glossary' | 'source' | 'strictSpec'
  >;
  /** Resolves the Kriolu detection mode. Re-evaluated per lint cycle so the `alupec.detectKriolu` setting takes effect immediately. */
  resolveDetectionMode: () => DetectionMode;
  /** Debounce window in ms (default: 300). */
  debounceMs?: number;
}

export interface LintActiveHandle extends vscode.Disposable {
  /** Re-lint every open `markdown`/`mdx` document. Used after dialect changes. */
  relintAll(): void;
}

/**
 * Wire the live-linting pipeline into the editor: open, change (debounced),
 * save, and close events. Returns a handle bundling every registered
 * subscription (push it onto `context.subscriptions`) plus a `relintAll()`
 * method consumers can call to force a re-lint sweep.
 */
export function registerLintActive(
  collection: vscode.DiagnosticCollection,
  deps: LintActiveDeps,
): LintActiveHandle {
  const debounceMs = deps.debounceMs ?? 300;

  const lintAndSet = (doc: vscode.TextDocument): void => {
    if (!isSupportedDocument(doc)) return;
    if (!isKrioluTextDocument(doc, deps.resolveDetectionMode())) {
      collection.delete(doc.uri);
      return;
    }
    const options = deps.resolveOptions(doc);
    const isMdx = doc.languageId === 'mdx';
    const diagnostics = lintText(doc.getText(), { isMdx, ...options });
    collection.set(doc.uri, diagnostics);
  };

  // Per-document debounce so simultaneous edits in different files don't drop each other's results.
  const perDocDebouncers = new Map<string, ReturnType<typeof debounce<[vscode.TextDocument]>>>();
  const debouncedLint = (doc: vscode.TextDocument): void => {
    const key = doc.uri.toString();
    let fn = perDocDebouncers.get(key);
    if (!fn) {
      fn = debounce<[vscode.TextDocument]>(lintAndSet, debounceMs);
      perDocDebouncers.set(key, fn);
    }
    fn(doc);
  };

  const subscriptions: vscode.Disposable[] = [];

  subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((doc) => lintAndSet(doc)),
    vscode.workspace.onDidChangeTextDocument((event) => debouncedLint(event.document)),
    vscode.workspace.onDidSaveTextDocument((doc) => lintAndSet(doc)),
    vscode.workspace.onDidCloseTextDocument((doc) => {
      collection.delete(doc.uri);
      const key = doc.uri.toString();
      perDocDebouncers.get(key)?.cancel();
      perDocDebouncers.delete(key);
    }),
  );

  // Lint anything already open on activation.
  for (const doc of vscode.workspace.textDocuments ?? []) {
    lintAndSet(doc);
  }

  return {
    dispose: () => {
      for (const sub of subscriptions) sub.dispose();
      for (const fn of perDocDebouncers.values()) fn.cancel();
      perDocDebouncers.clear();
    },
    relintAll: (): void => {
      for (const doc of vscode.workspace.textDocuments ?? []) {
        if (isSupportedDocument(doc)) lintAndSet(doc);
      }
    },
  };
}
