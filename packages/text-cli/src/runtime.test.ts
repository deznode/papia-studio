import { afterEach, describe, expect, it, vi } from "vitest";
import { Readable, Writable } from "node:stream";
import { EXIT, setExit } from "./exit.js";
import { runCli } from "./runtime.js";

function captureStream(): { stream: Writable; chunks: string[] } {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk, _enc, cb) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk));
      cb();
    },
  });
  return { stream, chunks };
}

describe("EXIT constants", () => {
  it("exposes the documented codes", () => {
    expect(EXIT.OK).toBe(0);
    expect(EXIT.VIOLATIONS).toBe(1);
    expect(EXIT.ERROR).toBe(2);
  });
});

describe("setExit", () => {
  const original = process.exitCode;
  afterEach(() => {
    process.exitCode = original;
  });

  it("writes to process.exitCode without calling process.exit", () => {
    setExit(EXIT.VIOLATIONS);
    expect(process.exitCode).toBe(1);
  });
});

describe("runCli", () => {
  afterEach(() => {
    process.exitCode = 0;
  });

  it("returns 0 and writes version to stdout for --version", async () => {
    const { stream, chunks } = captureStream();
    const code = await runCli(["--version"], { stdout: stream });
    expect(code).toBe(0);
    expect(chunks.join("")).toContain("0.1.0");
  });

  it("returns 2 when invoking the suggest stub", async () => {
    const stderrSpy = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);
    try {
      const code = await runCli(["suggest"]);
      expect(code).toBe(2);
    } finally {
      stderrSpy.mockRestore();
    }
  });

  it("does not intercept --version when it follows a subcommand", async () => {
    const stderrSpy = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);
    try {
      const code = await runCli(["suggest", "--version"]);
      // Subcommand stub returns 2 — runtime did NOT short-circuit to exit 0.
      expect(code).toBe(2);
    } finally {
      stderrSpy.mockRestore();
    }
  });

  it("does not leak the inner exit code into the caller's process state", async () => {
    process.exitCode = 7;
    const stderrSpy = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);
    try {
      await runCli(["suggest"]);
      expect(process.exitCode).toBe(7);
    } finally {
      stderrSpy.mockRestore();
      process.exitCode = 0;
    }
  });

  it("plumbs io.stdout to subcommand handlers (lint with empty stdin)", async () => {
    const { stream: stdout, chunks: out } = captureStream();
    const code = await runCli(["lint"], {
      stdin: Readable.from([]),
      stdout,
    });
    expect(code).toBe(0);
    // Reporter wrote a "no problems" line to the captured buffer (not process.stdout).
    expect(out.join("")).toContain("0 problems");
  });
});
