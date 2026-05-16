import { existsSync } from "node:fs";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execa } from "execa";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import pkg from "../../package.json" with { type: "json" };

const __filename = fileURLToPath(import.meta.url);
const packageRoot = path.resolve(path.dirname(__filename), "..", "..");
const binPath = path.join(packageRoot, "bin", "papia.js");
const distEntry = path.join(packageRoot, "dist", "cli.js");

describe("CLI smoke (subprocess)", () => {
  beforeAll(async () => {
    if (!existsSync(distEntry)) {
      await execa("pnpm", ["build"], { cwd: packageRoot, stdio: "inherit" });
    }
  }, 60_000);

  it("prints version and exits 0", async () => {
    const result = await execa("node", [binPath, "--version"], {
      cwd: packageRoot,
      reject: false,
    });
    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain(pkg.version);
  });

  it("flags a cedilla violation from stdin and exits 1", async () => {
    const result = await execa("node", [binPath, "lint"], {
      cwd: packageRoot,
      input: "Esta palavra tem ç.",
      reject: false,
    });
    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain("ALUPEC_CHAR_CEDILLA");
  });
});

describe("CLI smoke (markdown reporter)", () => {
  let workDir: string;
  const nestedRelPath = path.join("nested", "path", "lesson.md");

  beforeAll(async () => {
    workDir = await mkdtemp(path.join(tmpdir(), "papia-cli-smoke-md-"));
    await mkdir(path.join(workDir, "nested", "path"), { recursive: true });
    await writeFile(
      path.join(workDir, nestedRelPath),
      "Esta palavra tem ç.\n",
      "utf8"
    );
  }, 60_000);

  afterAll(async () => {
    if (workDir) {
      await rm(workDir, { recursive: true, force: true });
    }
  });

  it("emits markdown with Skrebe + VSCode deep-links for a nested file", async () => {
    const result = await execa(
      "node",
      [
        binPath,
        "lint",
        "--reporter=markdown",
        "--editor=skrebe,vscode",
        nestedRelPath,
      ],
      { cwd: workDir, reject: false }
    );

    expect(result.exitCode).toBe(1);

    const out = result.stdout;
    // File heading shows the relpath (POSIX-style)
    expect(out).toContain("## nested/path/lesson.md");
    // Skrebe link with encoded file= query
    expect(out).toContain("file=nested%2Fpath%2Flesson.md");
    // VSCode link with absolute path and line number
    expect(out).toMatch(/vscode:\/\/file.+lesson\.md:\d+/);
  });

  it("emits JSON with editors.skrebe + editors.vscode for a nested file", async () => {
    const result = await execa(
      "node",
      [
        binPath,
        "lint",
        "--reporter=json",
        "--editor=skrebe,vscode,finder",
        nestedRelPath,
      ],
      { cwd: workDir, reject: false }
    );

    expect(result.exitCode).toBe(1);

    const parsed = JSON.parse(result.stdout);
    expect(parsed.diagnostics.length).toBeGreaterThan(0);
    const first = parsed.diagnostics[0];
    expect(first.editors.skrebe).toContain("file=nested%2Fpath%2Flesson.md");
    expect(first.editors.vscode).toMatch(/^vscode:\/\/file/);
    expect(first.editors.finder).toMatch(/^file:\/\//);
  });
});
