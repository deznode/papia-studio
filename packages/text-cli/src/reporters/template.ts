import type { EditorContext } from "./editor-registry.js";

// Broadened to match any {word} or {word:raw} placeholder so that unknown
// names are replaced with "" rather than left intact in the output.
const PLACEHOLDER_RE = /\{(\w+)(?::raw)?\}/g;

function basenameOf(relPath: string): string {
  const leaf = relPath.split("/").pop() ?? "";
  return leaf.replace(/\.(md|mdx)$/i, "");
}

export function applyEditorTemplate(
  template: string,
  ctx: EditorContext
): string {
  return template.replace(PLACEHOLDER_RE, (match, name: string) => {
    const raw = match.includes(":raw");
    let value: string;
    switch (name) {
      case "absPath":
        value = ctx.absPath;
        break;
      case "relPath":
        value = ctx.relPath;
        break;
      case "basename":
        value = basenameOf(ctx.relPath);
        break;
      case "line":
        value = ctx.line !== undefined ? String(ctx.line) : "";
        break;
      case "col":
        value = ctx.column !== undefined ? String(ctx.column) : "";
        break;
      default:
        value = "";
    }
    return raw ? value : encodeURIComponent(value);
  });
}
