import {
  buildSkrebeEditorUrl,
  buildVSCodeUrl,
  buildFinderUrl,
} from "@papia/text-core";

export interface EditorContext {
  /** Absolute path to the workspace root (the dir the CLI walked from). */
  workspaceRoot: string;
  /** Workspace-relative POSIX path to the file. */
  relPath: string;
  /** Absolute POSIX path to the file. */
  absPath: string;
  /** 1-based line number for the finding. Optional. */
  line?: number;
  /** 1-based column number for the finding. Optional. */
  column?: number;
  /** Optional override for the Skrebe host (defaults to localhost:3001). */
  skrebeHost?: string;
}

export type NamedEditor = "skrebe" | "vscode" | "finder";

export const KNOWN_EDITORS: NamedEditor[] = ["skrebe", "vscode", "finder"];

export function resolveNamedEditor(
  name: string,
  ctx: EditorContext
): string | null {
  switch (name) {
    case "skrebe":
      return buildSkrebeEditorUrl({
        host: ctx.skrebeHost,
        filePath: ctx.relPath,
      });
    case "vscode":
      return buildVSCodeUrl({
        absPath: ctx.absPath,
        line: ctx.line,
        column: ctx.column,
      });
    case "finder":
      return buildFinderUrl({ absPath: ctx.absPath });
    default:
      return null;
  }
}
