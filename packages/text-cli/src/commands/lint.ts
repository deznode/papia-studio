import { defineCommand } from "citty";
import {
  ALL_ALUPEC_RULES,
  createLinter,
  type Annotation,
  type GlossaryEntry,
} from "@papia/text-core";
import { computeSummary, fromLinterMatch } from "../core/diagnostic.js";
import { loadInput } from "../core/load-input.js";
import { loadConfig } from "../config/load.js";
import { EXIT } from "../exit.js";
import type { ResolvedIO } from "../io.js";
import { createReporter, type ReporterName } from "../reporters/index.js";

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
        description: "Output format: pretty | json",
      },
    },
    async run({ args }) {
      const reporterName: ReporterName = args.reporter === "json" ? "json" : "pretty";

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
      try {
        const cfg = await loadConfig();
        glossaryEntries = cfg.glossary?.entries;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        io.stderr.write(`papia lint: ${message}\n`);
        process.exitCode = EXIT.ERROR;
        return;
      }

      const linter = createLinter();
      linter.registerAll(ALL_ALUPEC_RULES);
      const annotations = linter.lint(source.text, {
        ...(glossaryEntries !== undefined && {
          glossary: glossaryEntries,
          source: source.text,
        }),
      });
      const diagnostics = annotations.map((a: Annotation) =>
        fromLinterMatch(a, source.filePath, source.text),
      );
      const summary = computeSummary(diagnostics, 1);

      const reporter = createReporter(reporterName, {
        text: { color: (io.stdout as NodeJS.WriteStream).isTTY ?? false },
      });
      io.stdout.write(reporter.format(diagnostics, summary));

      process.exitCode = summary.errors > 0 ? EXIT.VIOLATIONS : EXIT.OK;
    },
  });
}
