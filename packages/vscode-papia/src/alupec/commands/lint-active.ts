import * as vscode from "vscode";
import {
  ALL_ALUPEC_RULES,
  createLinter,
  DEFAULT_LINT_POLICY,
  type DialectPreference,
  type GlossaryEntry,
  type LintPolicy,
  type UserWordEntry,
} from "@papia/text-core";
import {
  extractLintableRegions,
  type Region,
} from "../adapters/markdown-parser.js";
import {
  toDiagnosticsAbsolute,
  toDiagnosticsForRegion,
  type AlupecDiagnostic,
} from "../adapters/diagnostic-adapter.js";
import { debounce } from "../../shared/utils/debounce.js";
import {
  isKrioluTextDocument,
  type DetectionMode,
} from "../../shared/utils/kriolu-detection.js";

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
  /** Opt-in lint policy flags (e.g. `strictSpec`). Defaults to `DEFAULT_LINT_POLICY`. */
  policy?: LintPolicy;
  /**
   * Project word allowlist loaded from `papia.vocabulary.txt` (ADR-0025).
   * Suppresses ALUPEC diagnostics whose full word matches an entry
   * (case-insensitive). Passed verbatim into `linter.lint({ userWords })` on
   * both the document-scope and per-region passes so suppression is uniform.
   */
  userWords?: UserWordEntry[];
}

/**
 * Pure linting pipeline. Consumes raw document text + flags and produces
 * `AlupecDiagnostic[]` with absolute document positions. Used by
 * `registerLintActive()` for live editor linting and (in Wave 4) by
 * `lint-workspace`.
 *
 * Rules are partitioned by `scope`:
 *   - Region-scoped rules (default) run on each pre-stripped region — keeping
 *     code fences, frontmatter, inline code, and MDX expressions out of view.
 *   - Document-scoped rules (e.g. `AND_CONSISTENCY_RULE`) run once over the
 *     full document so they can compare facts across regions, and their
 *     matches are filtered down to spans that fall inside an included region.
 *     Without this, a file that uses `i` in one prose block and `e` in
 *     another (split by a code fence) would slip past the consistency check.
 */
export function lintText(
  text: string,
  options: LintTextOptions
): AlupecDiagnostic[] {
  const linter = createLinter({
    policy: options.policy ?? DEFAULT_LINT_POLICY,
  }).registerAll(ALL_ALUPEC_RULES);
  const regions = extractLintableRegions(text, { mdx: options.isMdx });

  const all: AlupecDiagnostic[] = [];

  // Document-scoped rules — one pass over the whole text. Matches that fall
  // inside an excluded span (code fence, frontmatter, ...) are dropped; the
  // remaining matches are emitted with absolute document positions.
  if (regions.length > 0) {
    const docAnnotations = linter.lint(text, {
      dialect: options.dialect,
      scope: "document",
      mdx: options.isMdx,
      ...(options.userWords !== undefined && {
        userWords: options.userWords,
      }),
    });
    if (docAnnotations.length > 0) {
      const inIncludedRegion = (start: number, end: number): boolean =>
        regions.some(
          (r: Region) => start >= r.startOffset && end <= r.endOffset
        );
      const filtered = docAnnotations.filter((ann) =>
        inIncludedRegion(ann.range.start, ann.range.end)
      );
      all.push(
        ...toDiagnosticsAbsolute(filtered, text, {
          treatWarningsAsErrors: options.treatWarningsAsErrors,
        })
      );
    }
  }

  // Region-scoped rules — per-region pass. Glossary fold (when source +
  // glossary are provided) runs here, preserving prior behavior.
  for (const region of regions) {
    const annotations = linter.lint(region.text, {
      dialect: options.dialect,
      scope: "region",
      mdx: options.isMdx,
      ...(options.glossary !== undefined && options.source !== undefined
        ? { glossary: options.glossary, source: options.source }
        : {}),
      ...(options.userWords !== undefined && {
        userWords: options.userWords,
      }),
    });
    if (annotations.length === 0) continue;
    all.push(
      ...toDiagnosticsForRegion(annotations, text, region, {
        treatWarningsAsErrors: options.treatWarningsAsErrors,
      })
    );
  }
  return all;
}

const SUPPORTED_LANGUAGES = new Set(["markdown", "mdx"]);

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
    doc: vscode.TextDocument
  ) => Pick<
    LintTextOptions,
    "dialect" | "treatWarningsAsErrors" | "glossary" | "source" | "policy"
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
  deps: LintActiveDeps
): LintActiveHandle {
  const debounceMs = deps.debounceMs ?? 300;

  const lintAndSet = (doc: vscode.TextDocument): void => {
    if (!isSupportedDocument(doc)) return;
    if (!isKrioluTextDocument(doc, deps.resolveDetectionMode())) {
      collection.delete(doc.uri);
      return;
    }
    const options = deps.resolveOptions(doc);
    const isMdx = doc.languageId === "mdx";
    const diagnostics = lintText(doc.getText(), { isMdx, ...options });
    collection.set(doc.uri, diagnostics);
  };

  // Per-document debounce so simultaneous edits in different files don't drop each other's results.
  const perDocDebouncers = new Map<
    string,
    ReturnType<typeof debounce<[vscode.TextDocument]>>
  >();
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
    vscode.workspace.onDidChangeTextDocument((event) =>
      debouncedLint(event.document)
    ),
    vscode.workspace.onDidSaveTextDocument((doc) => lintAndSet(doc)),
    vscode.workspace.onDidCloseTextDocument((doc) => {
      collection.delete(doc.uri);
      const key = doc.uri.toString();
      perDocDebouncers.get(key)?.cancel();
      perDocDebouncers.delete(key);
    })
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
