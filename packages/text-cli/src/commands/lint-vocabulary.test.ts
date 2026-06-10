import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable, Writable } from "node:stream";
import { runCli } from "../runtime.js";

// `papia.vocabulary.txt` (ADR-0025) supersedes `papia.dictionary.json`. These
// tests cover the new walk-up + the back-compat / migration paths through
// `loadConfig`: vocabulary alone, dictionary alone (deprecated), and both at
// once (vocabulary wins on collision; one stderr deprecation hint per run).

let dir: string;
let docPath: string;
let originalCwd: string;

const DOC = "Instala VS Code ku Microsoft.\nE un casa.\n";

beforeAll(async () => {
  originalCwd = process.cwd();
  dir = await mkdtemp(join(tmpdir(), "papia-text-cli-vocab-"));
  docPath = join(dir, "doc.md");
  await writeFile(docPath, DOC, "utf8");
});

afterAll(async () => {
  process.chdir(originalCwd);
  await rm(dir, { recursive: true, force: true });
});

afterEach(async () => {
  process.exitCode = 0;
  await rm(join(dir, "papia.vocabulary.txt"), { force: true });
  await rm(join(dir, "papia.dictionary.json"), { force: true });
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

async function lintJson(): Promise<{
  cHardFoundWords: string[];
  stderr: string;
}> {
  const { stdout, stderr, stdoutChunks, stderrChunks } = captureIo();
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
  return { cHardFoundWords, stderr: stderrChunks.join("") };
}

describe("papia lint — papia.vocabulary.txt suppression (ADR-0025)", () => {
  it("suppresses listed tokens via vocabulary.txt", async () => {
    await writeFile(
      join(dir, "papia.vocabulary.txt"),
      "# project vocabulary\nCode\nMicrosoft\n",
      "utf8"
    );
    const { cHardFoundWords, stderr } = await lintJson();
    // Only `casa` remains; `code` and `microsoft` suppressed.
    expect(cHardFoundWords.length).toBe(1);
    // No deprecation hint when only vocabulary is present.
    expect(stderr).not.toContain("deprecated");
  });

  it("strips trailing `# comment` from a word line during parse", async () => {
    await writeFile(
      join(dir, "papia.vocabulary.txt"),
      "Code  # English brand name\nMicrosoft\n",
      "utf8"
    );
    const { cHardFoundWords } = await lintJson();
    // Both brand tokens still suppressed; only `casa` remains.
    expect(cHardFoundWords.length).toBe(1);
  });

  it("matches case-insensitively (cspell-style)", async () => {
    await writeFile(
      join(dir, "papia.vocabulary.txt"),
      "code\nMICROSOFT\n",
      "utf8"
    );
    const { cHardFoundWords } = await lintJson();
    expect(cHardFoundWords.length).toBe(1);
  });
});

describe("papia lint — back-compat: dictionary.json deprecated", () => {
  it("still suppresses via dictionary.json but emits a deprecation hint to stderr", async () => {
    await writeFile(
      join(dir, "papia.dictionary.json"),
      JSON.stringify({ version: 1, words: ["code", "microsoft"] }),
      "utf8"
    );
    const { cHardFoundWords, stderr } = await lintJson();
    expect(cHardFoundWords.length).toBe(1);
    expect(stderr).toContain("papia.dictionary.json");
    expect(stderr).toContain("deprecated by ADR-0025");
    expect(stderr).toContain("migrate to papia.vocabulary.txt");
  });

  it("merges both files; vocabulary takes precedence; warning still emitted", async () => {
    await writeFile(
      join(dir, "papia.vocabulary.txt"),
      "Code\nMicrosoft\n",
      "utf8"
    );
    await writeFile(
      join(dir, "papia.dictionary.json"),
      // Different casing — exercises the dedup. Vocabulary entry wins.
      JSON.stringify({ version: 1, words: ["CODE", "MICROSOFT", "casa"] }),
      "utf8"
    );
    const { cHardFoundWords, stderr } = await lintJson();
    // All three tokens (code, microsoft, casa) suppressed via merged userWords.
    expect(cHardFoundWords.length).toBe(0);
    // Deprecation hint mentions vocabulary as canonical source.
    expect(stderr).toContain("deprecated by ADR-0025");
    expect(stderr).toContain("vocabulary.txt at");
    expect(stderr).toContain("vocabulary entries take precedence");
  });

  it("emits the deprecation hint exactly once per run", async () => {
    await writeFile(
      join(dir, "papia.dictionary.json"),
      JSON.stringify({ version: 1, words: ["code"] }),
      "utf8"
    );
    const { stderr } = await lintJson();
    const occurrences = stderr.split("deprecated by ADR-0025").length - 1;
    expect(occurrences).toBe(1);
  });
});
