import type { BuildFinderUrlInput } from "./types.js";

export function buildFinderUrl(input: BuildFinderUrlInput): string {
  if (!input.absPath.startsWith("/")) {
    throw new Error(`absPath must be absolute, got "${input.absPath}"`);
  }
  const encoded = input.absPath
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `file://${encoded}`;
}
