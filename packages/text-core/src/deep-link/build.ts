import type { BuildSkrebeUrlInput } from "./types.js";

const DEFAULT_HOST = "http://localhost:3001";
const POSIX_SEP = "/";
const MD_EXT_RE = /\.(md|mdx)$/i;

function assertRelativePath(path: string): void {
  if (path.startsWith("/")) {
    throw new Error(`filePath must be relative, got "${path}"`);
  }
  const segments = path.split(POSIX_SEP).filter((s) => s.length > 0);
  if (segments.length === 0) {
    throw new Error(`filePath must not be empty`);
  }
  for (const seg of segments) {
    if (seg === "." || seg === "..") {
      throw new Error(
        `filePath must not contain parent-traversal ("..") or "." segments: "${path}"`
      );
    }
  }
}

function basenameWithoutExt(path: string): string {
  const segments = path.split(POSIX_SEP);
  const leaf = segments[segments.length - 1] ?? "";
  return leaf.replace(MD_EXT_RE, "");
}

function stripTrailingSlash(host: string): string {
  return host.replace(/\/+$/, "");
}

/**
 * Same as `buildSkrebeEditorUrl` but emits just the path + query (no origin).
 * Use this when calling Next.js' `router.push` / `router.replace`, which
 * expect same-origin paths. Avoids the `.replace(/^https?:\/\/[^/]+/, "")`
 * shim at the call site.
 */
export function buildSkrebeEditorPath(input: { filePath: string }): string {
  const trimmed = input.filePath.trim();
  assertRelativePath(trimmed);
  const basename = basenameWithoutExt(trimmed);
  if (!basename) {
    throw new Error(
      `filePath produces an empty basename after extension removal: "${input.filePath}"`
    );
  }
  return `/editor/${encodeURIComponent(basename)}?file=${encodeURIComponent(trimmed)}`;
}

export function buildSkrebeEditorUrl(input: BuildSkrebeUrlInput): string {
  const host = stripTrailingSlash(input.host ?? DEFAULT_HOST);
  return `${host}${buildSkrebeEditorPath({ filePath: input.filePath })}`;
}
