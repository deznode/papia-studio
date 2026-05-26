import path from "node:path";
import type { Diagnostic, ReporterSummary } from "../core/diagnostic.js";
import type { Reporter } from "./index.js";
import {
  buildEditorMap,
  contextFor,
  type EditorUrlsOptions,
} from "./editor-urls.js";

/**
 * `kriolu` reporter — emits the canonical "Kriolu Proofread Report" markdown
 * consumed by the `kriolu-proofread` Claude Code skill and Skola's Gate 7.
 *
 * This is the single source of truth for the report shape. It is byte-compatible
 * with Skola's `pipeline-app/lib/cli-jobs/papia-report.ts::formatKriolueReport`
 * (ported here so the skill can write `papia lint --reporter kriolu` output
 * verbatim instead of hand-assembling markdown). The skill appends its own
 * `## LLM contextual review` section after this output; re-parsers must tolerate
 * trailing sections.
 *
 * Pure / deterministic: same (diagnostics, summary, generatedAt) → identical
 * output. Callers pin `generatedAt` in tests.
 */
export interface KrioluReporterOptions extends EditorUrlsOptions {
  /** Papia version surfaced in the header. Omitted when undefined (conformant). */
  papiaVersion?: string;
  /** Report timestamp. Caller-supplied for determinism; defaults to now. */
  generatedAt?: Date;
}

const TIP =
  "> 💡 **Tip:** VSCode and Finder links work without setup. Skrebe links require opening the topic root (containing `drafts/`) in Skrebe at http://localhost:3001 first; both root-level and nested drafts resolve via path-aware FS-mode resolution.";

export class KrioluReporter implements Reporter {
  private readonly editors: string[];
  private readonly templates: string[];
  private readonly skrebeHost: string | undefined;
  private readonly workspaceRoot: string;
  private readonly papiaVersion: string | undefined;
  private readonly generatedAt: Date | undefined;

  constructor(opts: KrioluReporterOptions = {}) {
    this.editors = opts.editors ?? [];
    this.templates = opts.templates ?? [];
    this.skrebeHost = opts.skrebeHost;
    this.workspaceRoot = opts.workspaceRoot ?? process.cwd();
    this.papiaVersion = opts.papiaVersion;
    this.generatedAt = opts.generatedAt;
  }

  format(diagnostics: Diagnostic[], summary: ReporterSummary): string {
    const generatedAt = this.generatedAt ?? new Date();
    // `computeSummary` only counts error/warning; `info` is invisible to it.
    // Count info locally so the header stays consistent with the per-file
    // sections below (where info diagnostics get their own block).
    const infoCount = diagnostics.filter((d) => d.severity === "info").length;
    const headerLines: string[] = [
      "# Kriolu Proofread Report",
      "",
      `**Generated:** ${generatedAt.toISOString()}`,
    ];
    if (this.papiaVersion) {
      headerLines.push(`**Papia version:** ${this.papiaVersion}`);
    }
    headerLines.push(
      `**Errors:** ${summary.errors}`,
      `**Warnings:** ${summary.warnings}`
    );
    if (infoCount > 0) {
      headerLines.push(`**Info:** ${infoCount}`);
    }
    headerLines.push(`**Files linted:** ${summary.files}`, "", TIP, "");

    if (summary.files === 0) {
      headerLines.push("No kea drafts found to lint.", "");
      return headerLines.join("\n");
    }

    // Gate the clean-run sentinel on the actual diagnostic list, not the
    // error/warning summary counters — `computeSummary` ignores `info`-severity
    // diagnostics (e.g. strictSpec `AND_NP_NUDGE`), so keying off
    // `errors === 0 && warnings === 0` would report an info-only run as clean
    // and silently drop those diagnostics.
    if (diagnostics.length === 0) {
      headerLines.push(
        `✅ No ALUPEC violations found in ${summary.files} file(s).`,
        ""
      );
      return headerLines.join("\n");
    }

    // Group diagnostics by file, preserving first-seen order.
    const grouped = new Map<string, Diagnostic[]>();
    for (const d of diagnostics) {
      const key = d.filePath ?? "<stdin>";
      let list = grouped.get(key);
      if (!list) {
        list = [];
        grouped.set(key, list);
      }
      list.push(d);
    }

    const fileSections: string[] = [];
    for (const [filePath, fileDiags] of grouped) {
      if (fileDiags.length === 0) continue;
      fileSections.push(this.formatFileSection(filePath, fileDiags));
    }

    return [headerLines.join("\n"), ...fileSections].join("\n");
  }

  private formatFileSection(filePath: string, diags: Diagnostic[]): string {
    const sorted = [...diags].sort((a, b) => {
      const rankDelta = severityRank(a.severity) - severityRank(b.severity);
      if (rankDelta !== 0) return rankDelta;
      if (a.line !== b.line) return a.line - b.line;
      return a.column - b.column;
    });

    const errors = sorted.filter((d) => d.severity === "error");
    const warnings = sorted.filter((d) => d.severity === "warning");
    const infos = sorted.filter((d) => d.severity === "info");

    const lines: string[] = [`## ${this.toRelPath(filePath)}`, ""];

    const pushSection = (heading: string, group: Diagnostic[]) => {
      if (group.length === 0) return;
      lines.push(`### ${heading} (${group.length})`, "");
      for (const d of group) lines.push(this.formatDiagnosticLine(filePath, d));
      lines.push("");
    };

    // Keep `info` in its own block — it must not be counted as a warning
    // (the header `**Warnings:**` excludes info, so a shared bucket would
    // make the section count diverge from the header).
    pushSection("Errors", errors);
    pushSection("Warnings", warnings);
    pushSection("Info", infos);

    return lines.join("\n");
  }

  private formatDiagnosticLine(filePath: string, d: Diagnostic): string {
    const location = `\`${d.line}:${d.column}\``;
    const ctx = contextFor(filePath, d, this.workspaceRoot, this.skrebeHost);
    const map = buildEditorMap(ctx, this.editors, this.templates);
    const parts: string[] = [];
    if (map?.vscode) parts.push(`[VSCode](${map.vscode})`);
    if (map?.finder) parts.push(`[Finder](${map.finder})`);
    if (map?.skrebe) parts.push(`[Skrebe](${map.skrebe})`);
    const suffix = parts.length > 0 ? ` — ${parts.join(" | ")}` : "";
    return `- **[${d.ruleId}]** ${d.message} — ${location}${suffix}`;
  }

  private toRelPath(filePath: string): string {
    if (filePath === "<stdin>") return filePath;
    if (path.isAbsolute(filePath))
      return path.relative(this.workspaceRoot, filePath);
    return filePath;
  }
}

function severityRank(severity: Diagnostic["severity"]): number {
  if (severity === "error") return 0;
  if (severity === "warning") return 1;
  return 2; // info
}
