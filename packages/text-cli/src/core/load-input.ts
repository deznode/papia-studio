import { readFile } from "node:fs/promises";
import type { Readable } from "node:stream";

export interface LoadedInput {
  text: string;
  filePath: string | null;
}

export async function loadInput(
  file: string | undefined,
  stdin: NodeJS.ReadableStream | Readable
): Promise<LoadedInput> {
  if (file !== undefined) {
    const text = await readFile(file, "utf8");
    return { text, filePath: file };
  }
  const text = await drainStream(stdin);
  return { text, filePath: null };
}

async function drainStream(
  stream: NodeJS.ReadableStream | Readable
): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(
      typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer)
    );
  }
  return Buffer.concat(chunks).toString("utf8");
}
