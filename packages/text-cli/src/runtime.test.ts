import { afterEach, describe, expect, it, vi } from "vitest";
import { EXIT, setExit } from "./exit.js";
import { runCli } from "./runtime.js";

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
    const chunks: string[] = [];
    const spy = vi
      .spyOn(process.stdout, "write")
      .mockImplementation((chunk: unknown) => {
        chunks.push(typeof chunk === "string" ? chunk : String(chunk));
        return true;
      });
    try {
      const code = await runCli(["--version"]);
      expect(code).toBe(0);
      expect(chunks.join("")).toContain("0.1.0");
    } finally {
      spy.mockRestore();
    }
  });

  it("returns 2 when invoking the lint stub", async () => {
    const stderrSpy = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);
    try {
      const code = await runCli(["lint"]);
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
      const code = await runCli(["lint", "--version"]);
      // Subcommand's own handler owns the flag — stub returns 2, not 0.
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
      await runCli(["fix"]);
      expect(process.exitCode).toBe(7);
    } finally {
      stderrSpy.mockRestore();
      process.exitCode = 0;
    }
  });
});
