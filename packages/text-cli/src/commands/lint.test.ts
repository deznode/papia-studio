import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Writable } from "node:stream";
import { runCli } from "../runtime.js";

let dir: string;
let cleanPath: string;
let dirtyPath: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "papia-text-cli-lint-"));
  cleanPath = join(dir, "clean.md");
  dirtyPath = join(dir, "dirty.md");
  // "ka" + "sta" — pure ALUPEC orthography, no forbidden chars.
  await writeFile(cleanPath, "N ka sta dretu.\n", "utf8");
  // Cedilla ç — ALUPEC_CHAR_CEDILLA error.
  await writeFile(dirtyPath, "Esta palavra tem ç.\n", "utf8");
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

afterEach(() => {
  process.exitCode = 0;
});

function captureIo() {
  const stdoutChunks: string[] = [];
  const stderrChunks: string[] = [];
  const stdout = new Writable({
    write(chunk, _enc, cb) {
      stdoutChunks.push(Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk));
      cb();
    },
  });
  const stderr = new Writable({
    write(chunk, _enc, cb) {
      stderrChunks.push(Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk));
      cb();
    },
  });
  return { stdout, stderr, stdoutChunks, stderrChunks };
}

describe("papia lint", () => {
  it("exits 0 for clean text from a file", async () => {
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["lint", cleanPath], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(0);
    expect(stdoutChunks.join("")).toContain("0 problems");
  });

  it("exits 1 and reports the rule for a cedilla violation", async () => {
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["lint", dirtyPath], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(1);
    const output = stdoutChunks.join("");
    expect(output).toContain("ALUPEC_CHAR_CEDILLA");
    expect(output).toContain(dirtyPath);
  });

  it("reads from stdin when no file argument is given", async () => {
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["lint"], {
      stdin: Readable.from(["Esta tem ç.\n"]),
      stdout,
      stderr,
    });
    expect(code).toBe(1);
    const output = stdoutChunks.join("");
    expect(output).toContain("ALUPEC_CHAR_CEDILLA");
    expect(output).toContain("<stdin>");
  });

  it("exits 2 with a stderr message when the file is missing", async () => {
    const { stdout, stderr, stdoutChunks, stderrChunks } = captureIo();
    const missing = join(dir, "does-not-exist.md");
    const code = await runCli(["lint", missing], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(2);
    expect(stderrChunks.join("")).toMatch(/papia lint:/);
    // No diagnostic output to stdout when load fails.
    expect(stdoutChunks.join("")).toBe("");
  });

  it("emits parseable JSON when --reporter json is passed", async () => {
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["lint", dirtyPath, "--reporter", "json"], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(1);
    const payload = JSON.parse(stdoutChunks.join(""));
    expect(payload).toHaveProperty("diagnostics");
    expect(payload).toHaveProperty("summary");
    expect(payload.diagnostics.length).toBeGreaterThan(0);
    expect(payload.diagnostics[0]).toHaveProperty("ruleId", "ALUPEC_CHAR_CEDILLA");
    expect(payload.summary.errors).toBeGreaterThan(0);
  });

  it("emits empty JSON diagnostics array for clean input", async () => {
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["lint", cleanPath, "--reporter", "json"], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(0);
    const payload = JSON.parse(stdoutChunks.join(""));
    expect(payload.diagnostics).toEqual([]);
    expect(payload.summary).toEqual({ files: 1, errors: 0, warnings: 0 });
  });

  it("emits no ANSI escapes when stdout is a captured non-TTY stream", async () => {
    // Codex review fix: even when the host process has an interactive TTY,
    // a caller that injects a non-TTY io.stdout (snapshot tests, downstream
    // parsers) must not see ANSI color codes.
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["lint", dirtyPath], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(1);
    const output = stdoutChunks.join("");
    expect(output).toContain("ALUPEC_CHAR_CEDILLA");
    // eslint-disable-next-line no-control-regex
    expect(/\x1b\[/.test(output)).toBe(false);
  });
});
