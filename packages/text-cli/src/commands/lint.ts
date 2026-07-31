import { defineCommand } from "citty";
import {
  ALL_ALUPEC_RULES,
  createLinter,
  type Annotation,
  type GlossaryEntry,
  type UserWordEntry,
} from "@papia/text-core";
import pkg from "../../package.json" with { type: "json" };
import { computeSummary, fromLinterMatch } from "../core/diagnostic.js";
import { loadInput } from "../core/load-input.js";
import { loadConfig } from "../config/load.js";
import { EXIT } from "../exit.js";
import type { ResolvedIO } from "../io.js";
import { createReporter, type ReporterName } from "../reporters/index.js";
import type { MarkdownReporterOptions } from "../reporters/markdown.js";
import type { JsonReporterOptions } from "../reporters/json.js";
import type { KrioluReporterOptions } from "../reporters/kriolu.js";
import { KNOWN_EDITORS } from "../reporters/editor-registry.js";

export function lintCommand(io: ResolvedIO) {
  return defineCommand({
    meta: {
      name: "lint",
      description: "Lint markdown text for ALUPEC orthography violations.",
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
        description: "Output format: pretty | json | markdown | kriolu",
      },
      editor: {
        type: "string",
        description:
          "Comma-separated named editors for markdown/json reporters: skrebe, vscode, finder",
      },
      "editor-url-template": {
        type: "string",
        description:
          "Template for a custom editor URL, e.g. zed://file/{absPath:raw}:{line}:{col}",
      },
      "skrebe-host": {
        type: "string",
        description:
          "Override Skrebe host (default http://localhost:3001) for deep-links",
      },
      "strict-spec": {
        type: "boolean",
        description:
          "Opt-in to spec-strict orthography rules (AND_COPULA and AND_NP_NUDGE)",
      },
    },
    async run({ args }) {
      const reporterArg = String(args.reporter ?? "pretty");
      let reporterName: ReporterName;
      if (reporterArg === "json") reporterName = "json";
      else if (reporterArg === "markdown") reporterName = "markdown";
      else if (reporterArg === "kriolu") reporterName = "kriolu";
      else reporterName = "pretty";

      // --- Validate --skrebe-host (hard error — abort before linting) ---
      if (args["skrebe-host"]) {
        try {
          const parsed = new URL(String(args["skrebe-host"]));
          if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            io.stderr.write(
              `papia lint: invalid --skrebe-host: must be an http(s) URL\n`
            );
            process.exitCode = EXIT.ERROR;
            return;
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          io.stderr.write(`papia lint: invalid --skrebe-host: ${message}\n`);
          process.exitCode = EXIT.ERROR;
          return;
        }
      }

      // --- Validate --editor (soft warning, skip unknown names) ---
      const validatedEditorNames: string[] = [];
      if (args["editor"]) {
        const rawEditors = String(args["editor"])
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        for (const name of rawEditors) {
          if ((KNOWN_EDITORS as readonly string[]).includes(name)) {
            validatedEditorNames.push(name);
          } else {
            io.stderr.write(
              `papia lint: warning: unknown --editor name "${name}" — supported: ${KNOWN_EDITORS.join(", ")}\n`
            );
          }
        }
      }

      // --- Validate --editor-url-template placeholders (soft warning) ---
      if (args["editor-url-template"]) {
        const knownPlaceholders = new Set([
          "absPath",
          "relPath",
          "basename",
          "line",
          "col",
        ]);
        const tmpl = String(args["editor-url-template"]);
        const placeholderRe = /\{(\w+)(?::raw)?\}/g;
        let match: RegExpExecArray | null;
        while ((match = placeholderRe.exec(tmpl)) !== null) {
          const name = match[1] ?? "";
          if (name && !knownPlaceholders.has(name)) {
            io.stderr.write(
              `papia lint: warning: unknown template placeholder "{${name}}" — supported: absPath, relPath, basename, line, col\n`
            );
          }
        }
      }

      // --- Cross-flag warning: editor flags only affect json/markdown/kriolu reporters ---
      if (
        reporterName !== "markdown" &&
        reporterName !== "json" &&
        reporterName !== "kriolu" &&
        (args["editor"] || args["editor-url-template"] || args["skrebe-host"])
      ) {
        io.stderr.write(
          `papia lint: warning: --editor/--editor-url-template/--skrebe-host have no effect with --reporter=${reporterArg} (use --reporter=markdown, --reporter=json, or --reporter=kriolu)\n`
        );
      }

      let source;
      try {
        source = await loadInput(args.file, io.stdin);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        io.stderr.write(`papia lint: ${message}\n`);
        process.exitCode = EXIT.ERROR;
        return;
      }

      // Discover project glossary (spec 036 W5). Walks up from cwd for
      // papia.glossary.json. The `avoid` policy fires on the input text
      // directly; `must`/`should` policies require a distinct source-language
      // text and so largely no-op here — text-cli sees a single .md, so we
      // pass `source: source.text` for symmetry but most matches come from
      // `avoid` entries.
      let glossaryEntries: GlossaryEntry[] | undefined;
      let userWords: UserWordEntry[] | undefined;
      let strictSpecFromConfig = false;
      try {
        const cfg = await loadConfig();
        glossaryEntries = cfg.glossary?.entries;
        // Project word allowlist (papia.vocabulary.txt — canonical per
        // ADR-0025 — plus the deprecated papia.dictionary.json for back-compat):
        // suppresses ALUPEC diagnostics on listed brand/technical tokens.
        // Vocabulary entries win on case-insensitive collision.
        userWords = cfg.userWords ?? undefined;
        strictSpecFromConfig = cfg.config?.alupec?.strictSpec ?? false;
        for (const hint of cfg.deprecationWarnings) {
          io.stderr.write(`papia lint: ${hint}\n`);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        io.stderr.write(`papia lint: ${message}\n`);
        process.exitCode = EXIT.ERROR;
        return;
      }

      const strictSpec = Boolean(
        args["strict-spec"] || args.strictSpec || strictSpecFromConfig
      );
      const linter = createLinter({ policy: { strictSpec } });
      linter.registerAll(ALL_ALUPEC_RULES);
      const annotations = linter.lint(source.text, {
        ...(glossaryEntries !== undefined && {
          glossary: glossaryEntries,
          source: source.text,
        }),
        ...(userWords !== undefined && { userWords }),
      });
      const diagnostics = annotations.map((a: Annotation) =>
        fromLinterMatch(a, source.filePath, source.text)
      );
      const summary = computeSummary(diagnostics, 1);

      const editorOpts = {
        editors: validatedEditorNames,
        templates: args["editor-url-template"]
          ? [String(args["editor-url-template"])]
          : [],
        skrebeHost: args["skrebe-host"]
          ? String(args["skrebe-host"])
          : undefined,
        workspaceRoot: process.cwd(),
      };
      const markdownOpts: MarkdownReporterOptions | undefined =
        reporterName === "markdown" ? editorOpts : undefined;
      const jsonOpts: JsonReporterOptions | undefined =
        reporterName === "json" ? editorOpts : undefined;
      const krioluOpts: KrioluReporterOptions | undefined =
        reporterName === "kriolu"
          ? { ...editorOpts, papiaVersion: pkg.version }
          : undefined;

      const reporter = createReporter(reporterName, {
        text: { color: (io.stdout as NodeJS.WriteStream).isTTY ?? false },
        json: jsonOpts,
        markdown: markdownOpts,
        kriolu: krioluOpts,
      });
      io.stdout.write(reporter.format(diagnostics, summary));

      process.exitCode = summary.errors > 0 ? EXIT.VIOLATIONS : EXIT.OK;
    },
  });
}
