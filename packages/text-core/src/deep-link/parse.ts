import type { ParsedSkrebeUrl } from "./types.js";

const EDITOR_PATH_RE = /^\/editor\/([^/?#]+)\/?$/;

/**
 * Parse a Skrebe editor URL into its `basename` and optional `filePath`.
 * Accepts either a full URL (with scheme + host) or a relative form
 * starting with `/editor/`. Throws when the URL does not match the
 * canonical `/editor/<basename>` shape.
 */
export function parseSkrebeEditorUrl(input: string): ParsedSkrebeUrl {
  // URL constructor needs a base when input is relative. Using a sentinel
  // host lets us reuse the same parsing path for both forms without
  // splitting on "?" by hand.
  const url = input.startsWith("/")
    ? new URL(input, "http://_sentinel_")
    : new URL(input);

  const match = url.pathname.match(EDITOR_PATH_RE);
  if (!match) {
    throw new Error(
      `URL does not match /editor/<basename>: pathname="${url.pathname}"`
    );
  }
  const basenameRaw = match[1] ?? "";
  if (!basenameRaw) {
    throw new Error(`URL has empty basename segment: "${input}"`);
  }
  const basename = decodeURIComponent(basenameRaw);

  const fileParam = url.searchParams.get("file");
  const filePath = fileParam ? fileParam.trim() : "";

  return filePath ? { basename, filePath } : { basename };
}
