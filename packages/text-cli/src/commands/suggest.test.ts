import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Writable } from "node:stream";

// Mock `@papia/llm-core` BEFORE importing runtime to ensure the suggest
// command receives the mocked `suggest` function. Tests do NOT make real
// network calls — the unit suite must be deterministic and offline.
// `vi.hoisted` is required because `vi.mock` is hoisted above ordinary
// top-level statements; the mock factory cannot close over a regular const.
const { suggestMock } = vi.hoisted(() => ({ suggestMock: vi.fn() }));
vi.mock("@papia/llm-core", () => ({
  suggest: suggestMock,
}));

import { runCli } from "../runtime.js";

let dir: string;
let dirtyPath: string;
let cleanPath: string;
let configPath: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "papia-text-cli-suggest-"));
  dirtyPath = join(dir, "dirty.md");
  cleanPath = join(dir, "clean.md");
  configPath = join(dir, "papia.config.json");
  // Cedilla violation — fixable, but we still surface a suggestion.
  await writeFile(dirtyPath, "Esta palavra tem ç.\n", "utf8");
  // Clean ALUPEC text — no violations.
  await writeFile(cleanPath, "N ka sta dretu.\n", "utf8");
  // Local config with literal API key so loadConfig resolves a key without
  // depending on the test process's env.
  await writeFile(
    configPath,
    JSON.stringify({
      version: 1,
      aiProvider: "google",
      apiKey: { literal: "test-key-abc" },
    }),
    "utf8"
  );
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

beforeEach(() => {
  suggestMock.mockReset();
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

describe("papia suggest", () => {
  it("appends '→ Suggestion:' inline for each diagnostic when an API key is resolved", async () => {
    suggestMock.mockResolvedValue([{ text: "s", confidence: 0.95 }]);
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(["suggest", dirtyPath, "--config", configPath], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(1); // violations present → exit 1
    const output = stdoutChunks.join("");
    expect(output).toContain("ALUPEC_CHAR_CEDILLA");
    expect(output).toContain("→ Suggestion:");
    expect(output).toContain("s"); // the mocked suggestion text
    expect(suggestMock).toHaveBeenCalled();
    // First call's apiKey must be the resolved literal from the test config.
    const [firstCall] = suggestMock.mock.calls;
    expect(firstCall?.[0]).toMatchObject({ apiKey: "test-key-abc" });
  });

  it("emits aiSuggestion in the JSON shape when --reporter json is passed", async () => {
    suggestMock.mockResolvedValue([{ text: "s", confidence: 0.95 }]);
    const { stdout, stderr, stdoutChunks } = captureIo();
    const code = await runCli(
      ["suggest", dirtyPath, "--config", configPath, "--reporter", "json"],
      { stdin: Readable.from([]), stdout, stderr }
    );
    expect(code).toBe(1);
    const payload = JSON.parse(stdoutChunks.join(""));
    expect(payload.diagnostics.length).toBeGreaterThan(0);
    expect(payload.diagnostics[0]).toHaveProperty("aiSuggestion", "s");
  });

  it("does not call the LLM and exits 0 for clean input", async () => {
    suggestMock.mockResolvedValue([{ text: "should-not-appear" }]);
    const { stdout, stderr } = captureIo();
    const code = await runCli(["suggest", cleanPath, "--config", configPath], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(0);
    expect(suggestMock).not.toHaveBeenCalled();
  });

  it("exits 2 with a clear stderr message when no API key can be resolved", async () => {
    // Drop a config that demands an env var we deliberately don't define.
    const noKeyConfig = join(dir, "no-key.config.json");
    await writeFile(
      noKeyConfig,
      JSON.stringify({
        version: 1,
        aiProvider: "google",
        apiKey: { envVar: "PAPIA_TEST_NEVER_DEFINED_KEY_xyzzy" },
      }),
      "utf8"
    );
    const { stdout, stderr, stdoutChunks, stderrChunks } = captureIo();
    const code = await runCli(["suggest", dirtyPath, "--config", noKeyConfig], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(2);
    // Stderr must name the env var so the user can act on it.
    expect(stderrChunks.join("")).toMatch(
      /PAPIA_TEST_NEVER_DEFINED_KEY_xyzzy|GOOGLE_GENERATIVE_AI_API_KEY/
    );
    // No diagnostics should be emitted to stdout when key resolution fails.
    expect(stdoutChunks.join("")).toBe("");
    // The LLM must NOT have been called.
    expect(suggestMock).not.toHaveBeenCalled();
  });

  it("exits 2 with a clear stderr message when the LLM call throws", async () => {
    suggestMock.mockRejectedValue(new Error("upstream LLM 503"));
    const { stdout, stderr, stderrChunks } = captureIo();
    const code = await runCli(["suggest", dirtyPath, "--config", configPath], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(2);
    expect(stderrChunks.join("")).toMatch(/papia suggest:.*upstream LLM 503/);
  });

  it("exits 2 with a stderr message when the file is missing", async () => {
    suggestMock.mockResolvedValue([{ text: "s" }]);
    const { stdout, stderr, stdoutChunks, stderrChunks } = captureIo();
    const missing = join(dir, "does-not-exist.md");
    const code = await runCli(["suggest", missing, "--config", configPath], {
      stdin: Readable.from([]),
      stdout,
      stderr,
    });
    expect(code).toBe(2);
    expect(stderrChunks.join("")).toMatch(/papia suggest:/);
    expect(stdoutChunks.join("")).toBe("");
    expect(suggestMock).not.toHaveBeenCalled();
  });
});
