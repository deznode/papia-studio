import { afterEach, describe, expect, it, vi } from "vitest";
import { Readable, Writable } from "node:stream";
import pkg from "../package.json" with { type: "json" };
import { EXIT, setExit } from "./exit.js";
import { runCli } from "./runtime.js";

function captureStream(): { stream: Writable; chunks: string[] } {
  const chunks: string[] = [];
  const stream = new Writable({
    write(chunk, _enc, cb) {
      chunks.push(
        Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk)
      );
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
    vi.unstubAllEnvs();
  });

  // The suggest-error tests rely on the "API key not resolved" guard firing.
  // Clear all provider-default env vars so loadConfig's no-config fallback
  // does not pick up a key from the developer's shell.
  function clearProviderKeys() {
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
  }

  it("returns 0 and writes version to stdout for --version", async () => {
    const { stream, chunks } = captureStream();
    const code = await runCli(["--version"], { stdout: stream });
    expect(code).toBe(0);
    expect(chunks.join("")).toContain(pkg.version);
  });

  it("returns 2 when suggest cannot resolve an API key", async () => {
    clearProviderKeys();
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
    clearProviderKeys();
    const stderrSpy = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);
    try {
      const code = await runCli(["suggest", "--version"]);
      // suggest exits 2 (no API key) — runtime did NOT short-circuit to exit 0.
      expect(code).toBe(2);
    } finally {
      stderrSpy.mockRestore();
    }
  });

  it("does not leak the inner exit code into the caller's process state", async () => {
    clearProviderKeys();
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
