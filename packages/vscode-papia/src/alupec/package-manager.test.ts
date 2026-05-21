import { describe, expect, it, vi } from "vitest";
import * as vscode from "vscode";
import {
  detectPackageManager,
  installCommand,
  type PackageManager,
} from "./package-manager.js";

function makeStat(
  allowed: string[]
): (uri: vscode.Uri) => Promise<{ size: number; type: number }> {
  return async (uri: vscode.Uri) => {
    const base = uri.fsPath.split("/").pop() ?? "";
    if (allowed.includes(base)) return { size: 0, type: 1 };
    throw new Error("ENOENT");
  };
}

const folder: vscode.WorkspaceFolder = {
  uri: vscode.Uri.file("/work/papia"),
  name: "papia",
  index: 0,
};

describe("detectPackageManager", () => {
  it("detects pnpm via pnpm-lock.yaml", async () => {
    const stat = vi.fn(makeStat(["pnpm-lock.yaml"]));
    const pm = await detectPackageManager(folder, { stat });
    expect(pm).toBe("pnpm");
  });

  it("detects yarn via yarn.lock", async () => {
    const stat = vi.fn(makeStat(["yarn.lock"]));
    const pm = await detectPackageManager(folder, { stat });
    expect(pm).toBe("yarn");
  });

  it("detects npm via package-lock.json", async () => {
    const stat = vi.fn(makeStat(["package-lock.json"]));
    const pm = await detectPackageManager(folder, { stat });
    expect(pm).toBe("npm");
  });

  it("detects bun via bun.lockb", async () => {
    const stat = vi.fn(makeStat(["bun.lockb"]));
    const pm = await detectPackageManager(folder, { stat });
    expect(pm).toBe("bun");
  });

  it("returns null when no lockfile is present", async () => {
    const stat = vi.fn(makeStat([]));
    const pm = await detectPackageManager(folder, { stat });
    expect(pm).toBeNull();
  });

  it("prefers pnpm over yarn when both lockfiles exist", async () => {
    const stat = vi.fn(
      makeStat(["pnpm-lock.yaml", "yarn.lock", "package-lock.json"])
    );
    const pm = await detectPackageManager(folder, { stat });
    expect(pm).toBe("pnpm");
  });

  it("prefers yarn over npm when both exist", async () => {
    const stat = vi.fn(makeStat(["yarn.lock", "package-lock.json"]));
    const pm = await detectPackageManager(folder, { stat });
    expect(pm).toBe("yarn");
  });
});

describe("installCommand", () => {
  it.each<[PackageManager, string[]]>([
    ["pnpm", ["pnpm", "add", "--save-dev", "@papia/cspell-kea"]],
    ["yarn", ["yarn", "add", "--dev", "@papia/cspell-kea"]],
    ["npm", ["npm", "install", "--save-dev", "@papia/cspell-kea"]],
    ["bun", ["bun", "add", "--dev", "@papia/cspell-kea"]],
  ])("builds correct dev-install argv for %s", (pm, expected) => {
    const cmd = installCommand(pm, "@papia/cspell-kea", true);
    expect(cmd).toEqual(expected);
  });

  it.each<[PackageManager, string[]]>([
    ["pnpm", ["pnpm", "add", "@papia/cspell-kea"]],
    ["yarn", ["yarn", "add", "@papia/cspell-kea"]],
    ["npm", ["npm", "install", "@papia/cspell-kea"]],
    ["bun", ["bun", "add", "@papia/cspell-kea"]],
  ])("builds correct prod-install argv for %s", (pm, expected) => {
    const cmd = installCommand(pm, "@papia/cspell-kea", false);
    expect(cmd).toEqual(expected);
  });
});
