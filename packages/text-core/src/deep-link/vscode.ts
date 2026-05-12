import type { BuildVSCodeUrlInput } from "./types.js";

export function buildVSCodeUrl(input: BuildVSCodeUrlInput): string {
  if (!input.absPath.startsWith("/")) {
    throw new Error(`absPath must be absolute, got "${input.absPath}"`);
  }
  if (input.column !== undefined && input.line === undefined) {
    throw new Error("column requires line to be provided");
  }
  const encoded = input.absPath
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  let suffix = "";
  if (input.line !== undefined) {
    suffix = `:${input.line}`;
    if (input.column !== undefined) suffix += `:${input.column}`;
  }
  return `vscode://file${encoded}${suffix}`;
}
