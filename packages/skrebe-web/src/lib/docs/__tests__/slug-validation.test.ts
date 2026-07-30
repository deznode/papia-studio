import { describe, expect, it, vi } from "vitest";

// `src/lib/docs/index.ts` imports "server-only", which throws outside an RSC
// graph. Stub it so the module can be exercised under Node.
vi.mock("server-only", () => ({}));

const { getDocBySlug } = await import("../index");

describe("getDocBySlug slug validation", () => {
  it("reads a real article", async () => {
    const doc = await getDocBySlug("tutorial", "try-skrebe-in-60-seconds");
    expect(doc).not.toBeNull();
    expect(doc?.slug).toBe("try-skrebe-in-60-seconds");
  });

  it("returns null for a well-formed slug that does not exist", async () => {
    await expect(
      getDocBySlug("tutorial", "no-such-article")
    ).resolves.toBeNull();
  });

  // The traversal guard: these must be rejected before `path.join` runs, so no
  // `readFile` ever fires outside `content/docs`.
  it.each([
    "../../../../etc/passwd",
    "..%2f..%2fetc%2fpasswd",
    "../how-to/setup-byok",
    "..",
    "./setup-byok",
    "sub/dir",
    "Setup-BYOK",
    "setup_byok",
    "",
  ])("rejects %j without touching the filesystem", async (slug) => {
    await expect(getDocBySlug("tutorial", slug)).resolves.toBeNull();
  });

  it("still accepts every slug shipped under content/docs", async () => {
    for (const slug of [
      "try-skrebe-in-60-seconds",
      "translate-your-first-document",
      "polish-a-draft-in-5-minutes",
    ]) {
      await expect(getDocBySlug("tutorial", slug)).resolves.not.toBeNull();
    }
  });
});
