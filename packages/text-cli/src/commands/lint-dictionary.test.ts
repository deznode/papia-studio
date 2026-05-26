import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Writable } from "node:stream";
import { runCli } from "../runtime.js";

// `papia.dictionary.json` is discovered by walk-up from process.cwd(), so these
// tests chdir into the fixture dir (mirroring how `papia` is invoked from a
// project root) and restore cwd afterward.

let dir: string;
let docPath: string;
let originalCwd: string;

// Hard-c brand tokens (Code, Microsoft) + a control word (casa) not in the
// dictionary. All three trip ALUPEC_ORTHO_C_HARD on their own.
const DOC = "Instala VS Code ku Microsoft.\nE un casa.\n";

beforeAll(async () => {
  originalCwd = process.cwd();
  dir = await mkdtemp(join(tmpdir(), "papia-text-cli-dict-"));
  docPath = join(dir, "doc.md");
  await writeFile(docPath, DOC, "utf8");
});

afterAll(async () => {
  process.chdir(originalCwd);
  await rm(dir, { recursive: true, force: true });
});

afterEach(async () => {
  process.exitCode = 0;
  // Remove any dictionary a test created so cases stay independent.
  await rm(join(dir, "papia.dictionary.json"), { force: true });
});

function captureIo() {
  const stdoutChunks: string[] = [];
  const stdout = new Writable({
    write(chunk, _enc, cb) {
      stdoutChunks.push(
        Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk)
      );
      cb();
    },
  });
  const stderr = new Writable({
    write(_chunk, _enc, cb) {
      cb();
    },
  });
  return { stdout, stderr, stdoutChunks };
}

async function lintJson(): Promise<{ cHardFoundWords: string[] }> {
  const { stdout, stderr, stdoutChunks } = captureIo();
  process.chdir(dir);
  await runCli(["lint", "--reporter", "json", "doc.md"], {
    stdin: Readable.from([]),
    stdout,
    stderr,
  });
  const parsed = JSON.parse(stdoutChunks.join(""));
  const cHardFoundWords = parsed.diagnostics
    .filter((d: { ruleId: string }) => d.ruleId === "ALUPEC_ORTHO_C_HARD")
    .map((d: { line: number; column: number }) => `${d.line}:${d.column}`);
  return { cHardFoundWords };
}

describe("papia lint — papia.dictionary.json suppression", () => {
  it("flags all hard-c words when no dictionary is present", async () => {
    const { cHardFoundWords } = await lintJson();
    // Code, Microsoft, casa
    expect(cHardFoundWords.length).toBe(3);
  });

  it("suppresses dictionary-listed brand tokens, keeps the control word", async () => {
    await writeFile(
      join(dir, "papia.dictionary.json"),
      JSON.stringify({ version: 1, words: ["code", "microsoft"] }),
      "utf8"
    );
    const { cHardFoundWords } = await lintJson();
    // Only `casa` remains.
    expect(cHardFoundWords.length).toBe(1);
  });

  it("fails with a clear error on a malformed dictionary", async () => {
    await writeFile(
      join(dir, "papia.dictionary.json"),
      JSON.stringify({ version: 99, words: [] }),
      "utf8"
    );
    const { stdout, stdoutChunks } = captureIo();
    const errChunks: string[] = [];
    const errStream = new Writable({
      write(chunk, _enc, cb) {
        errChunks.push(String(chunk));
        cb();
      },
    });
    process.chdir(dir);
    const code = await runCli(["lint", "--reporter", "json", "doc.md"], {
      stdin: Readable.from([]),
      stdout,
      stderr: errStream,
    });
    expect(code).toBe(2);
    expect(errChunks.join("")).toContain("papia.dictionary.json");
    void stdoutChunks;
  });
});
