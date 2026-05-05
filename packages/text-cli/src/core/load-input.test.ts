import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { loadInput } from "./load-input.js";

let dir: string;
let goodPath: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "papia-text-cli-loadinput-"));
  goodPath = join(dir, "good.md");
  await writeFile(goodPath, "hello world\n", "utf8");
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("loadInput", () => {
  it("reads a file path", async () => {
    const result = await loadInput(goodPath, Readable.from([]));
    expect(result).toEqual({ text: "hello world\n", filePath: goodPath });
  });

  it("throws when the file does not exist", async () => {
    await expect(
      loadInput(join(dir, "missing.md"), Readable.from([])),
    ).rejects.toThrow();
  });

  it("drains stdin when file is undefined", async () => {
    const stdin = Readable.from([Buffer.from("abc"), Buffer.from("def")]);
    const result = await loadInput(undefined, stdin);
    expect(result).toEqual({ text: "abcdef", filePath: null });
  });

  it("returns empty string for an empty stdin stream", async () => {
    const result = await loadInput(undefined, Readable.from([]));
    expect(result).toEqual({ text: "", filePath: null });
  });

  it("handles string-mode chunks from stdin", async () => {
    const stdin = Readable.from(["alpha", "-beta"]);
    const result = await loadInput(undefined, stdin);
    expect(result.text).toBe("alpha-beta");
  });
});
