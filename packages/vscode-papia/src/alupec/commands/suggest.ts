import * as vscode from "vscode";
import type {
  GlossaryContext,
  SuggestOptions,
  SuggestionResult,
  UserWordContext,
} from "@papia/llm-core";
import type { DialectPreference } from "@papia/text-core";

/**
 * Argument shape passed to the `alupec.suggest` command. Mirrors the
 * `SuggestCommandArgs` produced by the code-action provider — kept independent
 * here to avoid a circular import.
 */
export interface SuggestRunArgs {
  uri: vscode.Uri;
  range: vscode.Range;
  /** The exact word/phrase the linter flagged. */
  word: string;
  /** Linter rule that fired. */
  ruleId: string;
  /** Original violation message — additional context for the LLM. */
  message: string;
  /** Engine-side suggested replacement when available. */
  expected?: string;
}

/** Resolved configuration slice the suggest command needs. */
export interface ResolvedSuggestConfig {
  apiKey: string | undefined;
  dialect: DialectPreference;
  model: string | undefined;
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
}

export interface SuggestRunDeps {
  resolveConfig: () => Promise<ResolvedSuggestConfig>;
  callSuggest: (opts: SuggestOptions) => Promise<SuggestionResult[]>;
  showQuickPick: <T extends vscode.QuickPickItem>(
    items: T[],
    options?: vscode.QuickPickOptions
  ) => Promise<T | undefined>;
  showError: (message: string) => void;
  showInfo: (message: string) => void;
  applyEdit: (edit: vscode.WorkspaceEdit) => Promise<boolean>;
  /**
   * Read the document text at the given range. Used as a drift guard: the LLM
   * call is async (often multi-second), and the document can change while the
   * user picks from the QuickPick. Re-validating right before `applyEdit`
   * prevents the chosen replacement from landing at a stale offset.
   */
  getCurrentText: (
    uri: vscode.Uri,
    range: vscode.Range
  ) => Promise<string | undefined>;
  withProgress: <R>(
    options: vscode.ProgressOptions,
    task: (
      progress: vscode.Progress<{ message?: string; increment?: number }>,
      token: vscode.CancellationToken
    ) => Promise<R>
  ) => Promise<R>;
  log: (message: string) => void;
}

interface SuggestionPickItem extends vscode.QuickPickItem {
  text: string;
}

/**
 * Pure runtime for the `alupec.suggest` command. The DI surface keeps the
 * command testable in isolation; the production wiring in `extension.ts`
 * supplies real `vscode.workspace.applyEdit`, etc.
 */
export async function runSuggest(
  args: SuggestRunArgs,
  deps: SuggestRunDeps
): Promise<void> {
  // Command Palette invocation passes no arguments; surface a clear hint
  // instead of a generic failure when args are missing.
  if (!args || typeof args.word !== "string" || args.word.length === 0) {
    deps.showInfo(
      'ALUPEC: Run "Suggest Replacement" from a code action on a flagged word.'
    );
    return;
  }

  const config = await deps.resolveConfig();
  if (!config.apiKey) {
    deps.showError(
      "ALUPEC: No API key configured. Set GOOGLE_GENERATIVE_AI_API_KEY in your environment or add it to papia.config.json."
    );
    return;
  }

  let suggestions: SuggestionResult[];
  try {
    suggestions = await deps.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: `ALUPEC: Suggesting replacement for "${truncate(args.word)}"…`,
        cancellable: true,
      },
      async (_progress, token) => {
        const controller = new AbortController();
        const cancelSub = token.onCancellationRequested(() =>
          controller.abort()
        );
        try {
          return await deps.callSuggest({
            text: args.word,
            sourceLanguage: "en",
            targetLanguage: "kv",
            variant: config.dialect,
            glossary: config.glossary ?? [],
            userWords: config.userWords,
            apiKey: config.apiKey!,
            model: config.model,
            ruleId: args.ruleId,
            message: args.message,
            signal: controller.signal,
          });
        } finally {
          cancelSub.dispose();
        }
      }
    );
  } catch (err) {
    if (isAbortError(err)) {
      deps.log(`ALUPEC: Suggest cancelled for rule ${args.ruleId}.`);
      return;
    }
    const safeMessage = scrubApiKey(extractMessage(err), config.apiKey);
    deps.showError(`ALUPEC: Suggestion failed (${safeMessage}).`);
    return;
  }

  if (suggestions.length === 0) {
    deps.showInfo("ALUPEC: No suggestions available for this term.");
    return;
  }

  const picked = await deps.showQuickPick(
    suggestions.map<SuggestionPickItem>((s) => ({
      label: s.text,
      description: s.rationale ?? "",
      detail:
        s.confidence !== undefined
          ? `confidence: ${s.confidence.toFixed(2)}`
          : undefined,
      text: s.text,
    })),
    {
      placeHolder: `Replace "${args.word}" with…`,
      matchOnDescription: true,
    }
  );
  if (!picked) return;

  // Drift guard: while the LLM was running and the user was picking, the
  // document may have been edited (e.g. another quick-fix applied). Re-read
  // the text at `args.range` and bail if it no longer matches `args.word`,
  // otherwise the picked replacement would land at a stale offset and could
  // corrupt unrelated content.
  const currentText = await deps.getCurrentText(args.uri, args.range);
  if (currentText !== args.word) {
    deps.showInfo(
      "ALUPEC: Document changed during suggestion; re-run from the lightbulb."
    );
    return;
  }

  const edit = new vscode.WorkspaceEdit();
  edit.replace(args.uri, args.range, picked.text);
  await deps.applyEdit(edit);
}

function isAbortError(err: unknown): boolean {
  if (err instanceof Error) {
    if (err.name === "AbortError") return true;
    if (err.message.toLowerCase().includes("aborted")) return true;
  }
  if (typeof err === "object" && err !== null && "name" in err) {
    return (err as { name?: string }).name === "AbortError";
  }
  return false;
}

function extractMessage(err: unknown): string {
  const parts: string[] = [];
  const seen = new Set<unknown>();
  let current: unknown = err;
  while (current != null && !seen.has(current)) {
    seen.add(current);
    if (current instanceof Error) {
      if (current.message) parts.push(current.message);
      current = (current as Error & { cause?: unknown }).cause;
    } else {
      parts.push(typeof current === "string" ? current : String(current));
      break;
    }
  }
  return parts.join(" | ") || "unknown error";
}

function scrubApiKey(message: string, apiKey: string | undefined): string {
  if (!apiKey) return message;
  return message.split(apiKey).join("***");
}

function truncate(s: string, max = 32): string {
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
