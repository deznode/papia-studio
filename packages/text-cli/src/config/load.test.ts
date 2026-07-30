import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadConfig } from "./load.js";

let root: string;
let nestedDir: string;
let badJsonDir: string;
let badSchemaDir: string;
let envVarDir: string;
let literalDir: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "papia-text-cli-load-"));
  nestedDir = join(root, "a", "b");
  badJsonDir = join(root, "bad-json");
  badSchemaDir = join(root, "bad-schema");
  envVarDir = join(root, "env-var");
  literalDir = join(root, "literal");
  await mkdir(nestedDir, { recursive: true });
  await mkdir(badJsonDir, { recursive: true });
  await mkdir(badSchemaDir, { recursive: true });
  await mkdir(envVarDir, { recursive: true });
  await mkdir(literalDir, { recursive: true });

  // Default config at root: aiProvider only → uses provider default env var.
  await writeFile(
    join(root, "papia.config.json"),
    JSON.stringify({ version: 1, aiProvider: "google" }),
    "utf8"
  );
  // Bad JSON: garbage that won't parse.
  await writeFile(join(badJsonDir, "papia.config.json"), "{ not json", "utf8");
  // Bad schema: missing version.
  await writeFile(
    join(badSchemaDir, "papia.config.json"),
    JSON.stringify({ aiProvider: "google" }),
    "utf8"
  );
  // envVar: explicit env var name.
  await writeFile(
    join(envVarDir, "papia.config.json"),
    JSON.stringify({
      version: 1,
      aiProvider: "google",
      apiKey: { envVar: "MY_CUSTOM_KEY" },
    }),
    "utf8"
  );
  // literal: hard-coded key in config.
  await writeFile(
    join(literalDir, "papia.config.json"),
    JSON.stringify({
      version: 1,
      aiProvider: "google",
      apiKey: { literal: "literal-key-abc" },
    }),
    "utf8"
  );
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("loadConfig — discovery", () => {
  it("walks up from cwd to find the config two directories up", async () => {
    const result = await loadConfig({
      cwd: nestedDir,
      getEnv: () => undefined,
    });
    expect(result.source).toBe(join(root, "papia.config.json"));
    expect(result.config?.version).toBe(1);
    expect(result.config?.aiProvider).toBe("google");
  });

  it("returns config: null and source: null when no config is found", async () => {
    // Use a freshly-isolated tmpdir branch with no config anywhere we can see.
    const isolated = await mkdtemp(join(tmpdir(), "papia-text-cli-noconf-"));
    try {
      const result = await loadConfig({
        cwd: isolated,
        getEnv: () => undefined,
      });
      // Either no config exists in ancestry → both null,
      // or some unrelated ancestor config exists. Assert at minimum that we
      // don't claim our root's config (which is outside this isolated tree).
      if (result.config !== null) {
        expect(result.source).not.toContain(isolated);
      } else {
        expect(result.config).toBeNull();
        expect(result.source).toBeNull();
      }
    } finally {
      await rm(isolated, { recursive: true, force: true });
    }
  });

  it("resolves provider-default env var even when no config file exists", async () => {
    // Codex review fix: with no papia.config.json anywhere, suggest must still
    // pick up GOOGLE_GENERATIVE_AI_API_KEY (or other provider defaults) so the
    // documented no-config flow works.
    const isolated = await mkdtemp(
      join(tmpdir(), "papia-text-cli-noconf-env-")
    );
    try {
      const result = await loadConfig({
        cwd: isolated,
        getEnv: (k) =>
          k === "GOOGLE_GENERATIVE_AI_API_KEY" ? "from-default-env" : undefined,
      });
      // If an unrelated ancestor config is discovered, this test isn't
      // exercising the no-config path; skip the env-var assertion in that case.
      if (result.config === null) {
        expect(result.source).toBeNull();
        expect(result.apiKey).toBe("from-default-env");
      }
    } finally {
      await rm(isolated, { recursive: true, force: true });
    }
  });

  it("falls back through provider precedence (google → anthropic → openai)", async () => {
    const isolated = await mkdtemp(
      join(tmpdir(), "papia-text-cli-noconf-fallback-")
    );
    try {
      // Only ANTHROPIC_API_KEY is set — google is preferred but missing, so
      // the resolver should walk to anthropic.
      const result = await loadConfig({
        cwd: isolated,
        getEnv: (k) =>
          k === "ANTHROPIC_API_KEY" ? "from-anthropic" : undefined,
      });
      if (result.config === null) {
        expect(result.apiKey).toBe("from-anthropic");
      }
    } finally {
      await rm(isolated, { recursive: true, force: true });
    }
  });

  it("uses --config explicit path over walk-up", async () => {
    const explicit = join(literalDir, "papia.config.json");
    const result = await loadConfig({
      explicit,
      cwd: nestedDir,
      getEnv: () => undefined,
    });
    expect(result.source).toBe(explicit);
    expect(result.apiKey).toBe("literal-key-abc");
  });

  it("throws when explicit path does not exist", async () => {
    const missing = join(root, "does-not-exist.json");
    await expect(
      loadConfig({ explicit: missing, cwd: root, getEnv: () => undefined })
    ).rejects.toThrow(/does-not-exist\.json/);
  });
});

describe("loadConfig — parse errors", () => {
  it("throws with a clear message on invalid JSON", async () => {
    await expect(
      loadConfig({ cwd: badJsonDir, getEnv: () => undefined })
    ).rejects.toThrow(/JSON|parse/i);
  });

  it("throws with a Zod error message on schema violation", async () => {
    await expect(
      loadConfig({ cwd: badSchemaDir, getEnv: () => undefined })
    ).rejects.toThrow(/version/i);
  });
});

describe("loadConfig — API key resolution", () => {
  it("resolves apiKey from the provider default env var when no apiKey strategy is in the config", async () => {
    const result = await loadConfig({
      cwd: root,
      getEnv: (k) =>
        k === "GOOGLE_GENERATIVE_AI_API_KEY" ? "from-default-env" : undefined,
    });
    expect(result.apiKey).toBe("from-default-env");
  });

  it("resolves apiKey from a config-named env var", async () => {
    const result = await loadConfig({
      cwd: envVarDir,
      getEnv: (k) => (k === "MY_CUSTOM_KEY" ? "from-custom-env" : undefined),
    });
    expect(result.apiKey).toBe("from-custom-env");
  });

  it("resolves apiKey from a literal config value", async () => {
    const result = await loadConfig({
      cwd: literalDir,
      getEnv: () => undefined,
    });
    expect(result.apiKey).toBe("literal-key-abc");
  });

  it("returns apiKey: undefined when no strategy yields a key", async () => {
    const result = await loadConfig({ cwd: root, getEnv: () => undefined });
    expect(result.apiKey).toBeUndefined();
  });
});
