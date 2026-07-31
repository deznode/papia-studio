import { defineCommand } from "citty";
import { writeFile } from "node:fs/promises";
import {
  ALL_ALUPEC_RULES,
  createLinter,
  type Annotation,
  type GlossaryEntry,
  type UserWordEntry,
} from "@papia/text-core";
import { computeSummary, fromLinterMatch } from "../core/diagnostic.js";
import { loadInput } from "../core/load-input.js";
import { loadConfig } from "../config/load.js";
import { EXIT } from "../exit.js";
import type { ResolvedIO } from "../io.js";

export function fixCommand(io: ResolvedIO) {
  return defineCommand({
    meta: {
      name: "fix",
      description:
        "Apply auto-fixable ALUPEC corrections; emit corrected text.",
    },
    args: {
      file: {
        type: "positional",
        required: false,
        description: "Path to a markdown file (omit to read stdin)",
      },
      write: {
        type: "boolean",
        default: false,
        description: "Rewrite the input file in place (requires file path)",
      },
      "strict-spec": {
        type: "boolean",
        description:
          "Opt-in to spec-strict orthography rules (AND_COPULA and AND_NP_NUDGE)",
      },
    },
    async run({ args }) {
      let source;
      try {
        source = await loadInput(args.file, io.stdin);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        io.stderr.write(`papia fix: ${message}\n`);
        process.exitCode = EXIT.ERROR;
        return;
      }

      if (args.write && source.filePath === null) {
        io.stderr.write(
          "papia fix: --write requires a file path argument; cannot --write to stdin\n"
        );
        process.exitCode = EXIT.ERROR;
        return;
      }

      // Discover project glossary (spec 036 W5). Same posture as `papia
      // lint`: glossary annotations are folded but only `avoid` policies
      // typically fire because text-cli sees a single .md (no separate
      // source-language text for must/should evaluation).
      let glossaryEntries: GlossaryEntry[] | undefined;
      let userWords: UserWordEntry[] | undefined;
      let strictSpecFromConfig = false;
      try {
        const cfg = await loadConfig();
        glossaryEntries = cfg.glossary?.entries;
        // Project word allowlist (papia.vocabulary.txt — canonical per
        // ADR-0025 — plus the deprecated papia.dictionary.json): keep listed
        // tokens out of both the fix pass and the residual re-lint count.
        userWords = cfg.userWords ?? undefined;
        strictSpecFromConfig = cfg.config?.alupec?.strictSpec ?? false;
        for (const hint of cfg.deprecationWarnings) {
          io.stderr.write(`papia fix: ${hint}\n`);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        io.stderr.write(`papia fix: ${message}\n`);
        process.exitCode = EXIT.ERROR;
        return;
      }

      const strictSpec = Boolean(
        args["strict-spec"] || args.strictSpec || strictSpecFromConfig
      );
      const linter = createLinter({ policy: { strictSpec } });
      linter.registerAll(ALL_ALUPEC_RULES);

      const lintOptions = {
        ...(glossaryEntries !== undefined && {
          glossary: glossaryEntries,
          source: source.text,
        }),
        ...(userWords !== undefined && { userWords }),
      };

      // Apply fixes right-to-left so each annotation's offsets remain valid in the
      // running buffer. linter.applyFix is a no-op when an annotation lacks
      // data.expected, so unfixable violations pass through untouched.
      const annotations = linter.lint(source.text, lintOptions);
      const sorted = [...annotations].sort(
        (a, b) => b.range.start - a.range.start
      );
      let fixed = source.text;
      for (const annotation of sorted) {
        fixed = linter.applyFix(fixed, annotation);
      }

      // Re-lint corrected text to count remaining (unfixable) violations.
      const remaining = linter.lint(fixed, {
        ...(glossaryEntries !== undefined && {
          glossary: glossaryEntries,
          source: fixed,
        }),
        ...(userWords !== undefined && { userWords }),
      });
      const remainingDiagnostics = remaining.map((a: Annotation) =>
        fromLinterMatch(a, source.filePath, fixed)
      );
      const remainingSummary = computeSummary(remainingDiagnostics, 1);

      if (args.write && source.filePath !== null) {
        await writeFile(source.filePath, fixed, "utf8");
      } else {
        io.stdout.write(fixed);
      }

      process.exitCode =
        remainingSummary.errors > 0 ? EXIT.VIOLATIONS : EXIT.OK;
    },
  });
}
