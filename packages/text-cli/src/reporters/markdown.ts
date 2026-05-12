import path from "node:path";
import type { Diagnostic, ReporterSummary } from "../core/diagnostic.js";
import type { Reporter } from "./index.js";
import {
  resolveNamedEditor,
  type EditorContext,
} from "./editor-registry.js";
import { applyEditorTemplate } from "./template.js";

export interface MarkdownReporterOptions {
  /** Named editors to emit links for, in order. Values from KNOWN_EDITORS. */
  editors?: string[];
  /** Raw template strings to emit links for, in order. */
  templates?: string[];
  /** Optional Skrebe host override (passed through to buildSkrebeEditorUrl). */
  skrebeHost?: string;
  /** Workspace root used to derive relPath/absPath from each diagnostic.filePath. Defaults to process.cwd(). */
  workspaceRoot?: string;
}

export class MarkdownReporter implements Reporter {
  private readonly editors: string[];
  private readonly templates: string[];
  private readonly skrebeHost: string | undefined;
  private readonly workspaceRoot: string;

  constructor(opts: MarkdownReporterOptions = {}) {
    this.editors = opts.editors ?? [];
    this.templates = opts.templates ?? [];
    this.skrebeHost = opts.skrebeHost;
    this.workspaceRoot = opts.workspaceRoot ?? process.cwd();
  }

  format(diagnostics: Diagnostic[], summary: ReporterSummary): string {
    const lines: string[] = ["# papia lint report", ""];

    // Group diagnostics by filePath. <stdin> is a synthetic key for diagnostics with null filePath.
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

    for (const [filePath, fileDiags] of grouped) {
      const displayPath = this.toRelPath(filePath);
      lines.push(`## ${displayPath}`);
      lines.push("");
      lines.push("| Severity | Rule | Message | Location | Links |");
      lines.push("|---|---|---|---|---|");
      for (const d of fileDiags) {
        const ctx = this.contextFor(filePath, d);
        const linksCell = this.buildLinks(ctx);
        const loc = `${d.line}:${d.column}`;
        lines.push(
          `| ${d.severity} | \`${d.ruleId}\` | ${sanitizeCell(d.message)} | ${loc} | ${linksCell} |`,
        );
      }
      lines.push("");
    }

    lines.push(
      `**Summary:** ${summary.errors} error(s), ${summary.warnings} warning(s) across ${summary.files} file(s).`,
    );
    lines.push("");
    return lines.join("\n");
  }

  private toRelPath(filePath: string): string {
    if (filePath === "<stdin>") return filePath;
    if (path.isAbsolute(filePath)) {
      return path.relative(this.workspaceRoot, filePath);
    }
    return filePath;
  }

  private contextFor(filePath: string, d: Diagnostic): EditorContext {
    // For <stdin> we can't build a useful editor link — pass through but no editor will resolve.
    const absPath =
      filePath === "<stdin>"
        ? filePath
        : path.isAbsolute(filePath)
          ? filePath
          : path.resolve(this.workspaceRoot, filePath);
    const relPath =
      filePath === "<stdin>"
        ? filePath
        : path.isAbsolute(filePath)
          ? path.relative(this.workspaceRoot, filePath)
          : filePath;
    return {
      workspaceRoot: this.workspaceRoot,
      relPath,
      absPath,
      line: d.line,
      column: d.column,
      skrebeHost: this.skrebeHost,
    };
  }

  private buildLinks(ctx: EditorContext): string {
    const out: string[] = [];
    for (const name of this.editors) {
      const url = resolveNamedEditor(name, ctx);
      if (!url) continue;
      out.push(`[${labelFor(name)}](${url})`);
    }
    for (const tmpl of this.templates) {
      const url = applyEditorTemplate(tmpl, ctx);
      if (!url) continue;
      out.push(`[Custom](${url})`);
    }
    return out.join(" · ");
  }
}

function labelFor(name: string): string {
  if (name === "skrebe") return "Skrebe";
  if (name === "vscode") return "VSCode";
  if (name === "finder") return "Finder";
  return name;
}

function sanitizeCell(s: string): string {
  return s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}
