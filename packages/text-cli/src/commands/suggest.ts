import { defineCommand } from "citty";
import {
  ALL_ALUPEC_RULES,
  createLinter,
  DEFAULT_API_KEY_ENV_VAR,
  type Annotation,
} from "@papia/text-core";
import { suggest } from "@papia/llm-core";
import { loadConfig } from "../config/load.js";
import {
  computeSummary,
  fromLinterMatch,
  type Diagnostic,
} from "../core/diagnostic.js";
import { loadInput } from "../core/load-input.js";
import { resolveLintPolicy, STRICT_SPEC_ARG } from "../core/lint-policy.js";
import { EXIT } from "../exit.js";
import type { ResolvedIO } from "../io.js";
import { createReporter, type ReporterName } from "../reporters/index.js";

export function suggestCommand(io: ResolvedIO) {
  return defineCommand({
    meta: {
      name: "suggest",
      description:
        "Lint and request AI replacement suggestions for ALUPEC violations.",
    },
    args: {
      file: {
        type: "positional",
        required: false,
        description: "Path to a markdown file (omit to read stdin)",
      },
      reporter: {
        type: "string",
        default: "pretty",
        description: "Output format: pretty | json",
      },
      config: {
        type: "string",
        description: "Path to papia.config.json (overrides walk-up discovery)",
      },
      ...STRICT_SPEC_ARG,
    },
    async run({ args }) {
      const reporterName: ReporterName =
        args.reporter === "json" ? "json" : "pretty";

      let configResult;
      try {
        configResult = await loadConfig({ explicit: args.config });
        for (const hint of configResult.deprecationWarnings) {
          io.stderr.write(`papia suggest: ${hint}\n`);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        io.stderr.write(`papia suggest: ${message}\n`);
        process.exitCode = EXIT.ERROR;
        return;
      }

      if (!configResult.apiKey) {
        const provider = configResult.config?.aiProvider ?? "google";
        const defaultEnvVar = DEFAULT_API_KEY_ENV_VAR[provider];
        const named =
          configResult.config?.apiKey && "envVar" in configResult.config.apiKey
            ? configResult.config.apiKey.envVar
            : defaultEnvVar;
        io.stderr.write(
          `papia suggest: API key not resolved. Set the ${named} environment variable or configure apiKey in papia.config.json.\n`
        );
        process.exitCode = EXIT.ERROR;
        return;
      }

      let source;
      try {
        source = await loadInput(args.file, io.stdin);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        io.stderr.write(`papia suggest: ${message}\n`);
        process.exitCode = EXIT.ERROR;
        return;
      }

      const linter = createLinter({
        policy: resolveLintPolicy(args, configResult.config),
      });
      linter.registerAll(ALL_ALUPEC_RULES);
      // Project word allowlist (papia.vocabulary.txt — canonical per ADR-0025
      // — plus deprecated papia.dictionary.json for back-compat): suppress
      // ALUPEC diagnostics on listed brand/technical tokens before the LLM
      // round-trip so we don't waste suggest calls on intentional foreign
      // tokens.
      const userWords = configResult.userWords ?? undefined;
      const annotations = linter.lint(source.text, {
        ...(userWords !== undefined && { userWords }),
      });

      const diagnostics: Diagnostic[] = [];
      for (const annotation of annotations) {
        const diagnostic = fromLinterMatch(
          annotation,
          source.filePath,
          source.text
        );
        try {
          const aiSuggestion = await requestSuggestion(
            annotation,
            diagnostic,
            source.text,
            configResult.apiKey,
            configResult.config?.aiModel
          );
          if (aiSuggestion) diagnostic.aiSuggestion = aiSuggestion;
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          io.stderr.write(`papia suggest: ${message}\n`);
          process.exitCode = EXIT.ERROR;
          return;
        }
        diagnostics.push(diagnostic);
      }

      const summary = computeSummary(diagnostics, 1);
      const reporter = createReporter(reporterName, {
        text: { color: (io.stdout as NodeJS.WriteStream).isTTY ?? false },
      });
      io.stdout.write(reporter.format(diagnostics, summary));

      process.exitCode = summary.errors > 0 ? EXIT.VIOLATIONS : EXIT.OK;
    },
  });
}

async function requestSuggestion(
  annotation: Annotation,
  diagnostic: Diagnostic,
  sourceText: string,
  apiKey: string,
  model: string | undefined
): Promise<string | undefined> {
  const violatingText =
    typeof annotation.data?.found === "string"
      ? annotation.data.found
      : sourceText.slice(annotation.range.start, annotation.range.end);
  if (!violatingText) return undefined;

  const results = await suggest({
    text: violatingText,
    sourceLanguage: "en",
    targetLanguage: "kv",
    variant: "general",
    glossary: [],
    context: extractLine(sourceText, annotation.range.start),
    sourceText: violatingText,
    message: diagnostic.message,
    ruleId: diagnostic.ruleId,
    apiKey,
    ...(model ? { model } : {}),
  });
  return results[0]?.text;
}

function extractLine(source: string, offset: number): string {
  const lineStart = source.lastIndexOf("\n", Math.max(0, offset - 1)) + 1;
  const newlineAfter = source.indexOf("\n", offset);
  const lineEnd = newlineAfter === -1 ? source.length : newlineAfter;
  return source.slice(lineStart, lineEnd);
}
