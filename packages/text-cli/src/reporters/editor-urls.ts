import path from "node:path";
import type { Diagnostic } from "../core/diagnostic.js";
import {
  resolveNamedEditor,
  type EditorContext,
} from "./editor-registry.js";
import { applyEditorTemplate } from "./template.js";

/**
 * Shared editor-URL options consumed by reporters that emit deep-links per
 * diagnostic (markdown + json today; potentially more later). The fields
 * mirror MarkdownReporterOptions intentionally — they describe the same
 * editor-resolution surface, just consumed differently by each reporter.
 */
export interface EditorUrlsOptions {
  /** Named editors to emit URLs for, in order. Values from KNOWN_EDITORS. */
  editors?: string[];
  /** Raw template strings to emit custom URLs for, in order. */
  templates?: string[];
  /** Optional Skrebe host override (default http://localhost:3001). */
  skrebeHost?: string;
  /** Workspace root used to derive relPath/absPath. Defaults to process.cwd(). */
  workspaceRoot?: string;
}

/** Per-diagnostic editor URL map embedded in the JSON reporter output. */
export interface EditorUrlMap {
  skrebe?: string;
  vscode?: string;
  finder?: string;
  /** Ordered URLs from --editor-url-template flags. */
  custom?: string[];
}

export function contextFor(
  filePath: string,
  d: Diagnostic,
  workspaceRoot: string,
  skrebeHost: string | undefined,
): EditorContext {
  const isStdin = filePath === "<stdin>";
  const absPath = isStdin
    ? filePath
    : path.isAbsolute(filePath)
      ? filePath
      : path.resolve(workspaceRoot, filePath);
  const relPath = isStdin
    ? filePath
    : path.isAbsolute(filePath)
      ? path.relative(workspaceRoot, filePath)
      : filePath;
  return {
    workspaceRoot,
    relPath,
    absPath,
    line: d.line,
    column: d.column,
    skrebeHost,
  };
}

export function buildEditorMap(
  ctx: EditorContext,
  editors: string[],
  templates: string[],
): EditorUrlMap | undefined {
  if (ctx.absPath === "<stdin>") return undefined;

  const map: EditorUrlMap = {};
  for (const name of editors) {
    const url = resolveNamedEditor(name, ctx);
    if (!url) continue;
    if (name === "skrebe") map.skrebe = url;
    else if (name === "vscode") map.vscode = url;
    else if (name === "finder") map.finder = url;
  }
  for (const tmpl of templates) {
    const url = applyEditorTemplate(tmpl, ctx);
    if (!url) continue;
    if (!map.custom) map.custom = [];
    map.custom.push(url);
  }
  return Object.keys(map).length > 0 ? map : undefined;
}
