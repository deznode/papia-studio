import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execa } from "execa";
import { beforeAll, describe, expect, it } from "vitest";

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
    expect(result.stdout).toContain("0.1.0");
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
