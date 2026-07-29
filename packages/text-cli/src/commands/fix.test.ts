import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Writable } from "node:stream";
import { runCli } from "../runtime.js";

let dir: string;
let cleanPath: string;
let fixablePath: string;

const FIXABLE_INPUT = "Esta palavra tem ç.\n";
const FIXED_OUTPUT = "Esta palavra tem s.\n";
const CLEAN_INPUT = "N ka sta dretu.\n";

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "papia-text-cli-fix-"));
  cleanPath = join(dir, "clean.md");
  fixablePath = join(dir, "fixable.md");
  await writeFile(cleanPath, CLEAN_INPUT, "utf8");
});

beforeEach(async () => {
  // fixablePath is reset before each test so --write tests don't leak state.
  await writeFile(fixablePath, FIXABLE_INPUT, "utf8");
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
      stdoutChunks.push(
        Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk)
      );
      cb();
    },
  });
  const stderr = new Writable({
    write(chunk, _enc, cb) {
      stderrChunks.push(
        Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk)
      );
      cb();
    },
  });
  return { stdout, stderr, stdoutChunks, stderrChunks };
}

describe("papia fix", () => {
  it("emits unchanged stdout and exits 0 for clean input", async () => {
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["fix", cleanPath], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(0);
    expect(stdoutChunks.join("")).toBe(CLEAN_INPUT);
  });

  it("applies cedilla autofix and exits 0 by default", async () => {
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["fix", fixablePath], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(0);
    expect(stdoutChunks.join("")).toBe(FIXED_OUTPUT);
    // File on disk is unchanged when --write is not passed.
    expect(await readFile(fixablePath, "utf8")).toBe(FIXABLE_INPUT);
  });

  it("rewrites the file in place with --write", async () => {
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["fix", fixablePath, "--write"], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(0);
    expect(stdoutChunks.join("")).toBe("");
    expect(await readFile(fixablePath, "utf8")).toBe(FIXED_OUTPUT);
  });

  it("exits 2 with a clear stderr message when --write is passed with stdin", async () => {
    const { stdout, stderr, stdoutChunks, stderrChunks } = captureIo();
    const code = await runCli(["fix", "--write"], {
      stdin: Readable.from([FIXABLE_INPUT]),
      stdout,
      stderr,
    });
    expect(code).toBe(2);
    expect(stderrChunks.join("")).toContain("--write requires a file path");
    expect(stdoutChunks.join("")).toBe("");
  });

  it("reads from stdin and writes corrected text to stdout", async () => {
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["fix"], {
      stdin: Readable.from([FIXABLE_INPUT]),
      stdout,
      stderr,
    });
    expect(code).toBe(0);
    expect(stdoutChunks.join("")).toBe(FIXED_OUTPUT);
  });

  it("is idempotent: running twice produces byte-identical output", async () => {
    const first = captureIo();
    const code1 = await runCli(["fix"], {
      stdin: Readable.from([FIXABLE_INPUT]),
      stdout: first.stdout,
      stderr: first.stderr,
    });
    expect(code1).toBe(0);
    const firstOutput = first.stdoutChunks.join("");

    const second = captureIo();
    const code2 = await runCli(["fix"], {
      stdin: Readable.from([firstOutput]),
      stdout: second.stdout,
      stderr: second.stderr,
    });
    expect(code2).toBe(0);
    const secondOutput = second.stdoutChunks.join("");

    expect(secondOutput).toBe(firstOutput);
  });
});
