import { describe, it, expect, vi } from "vitest";
import {
  resolveApiKey,
  DEFAULT_API_KEY_ENV_VAR,
  type ApiKeyResolverDeps,
} from "./resolve.js";
import { PAPIA_CONFIG_VERSION, type PapiaConfig } from "./schema.js";

function makeEnv(values: Record<string, string>): ApiKeyResolverDeps["getEnv"] {
  return (name: string) => values[name];
}

describe("resolveApiKey", () => {
  it("returns the literal key when apiKey.literal is configured", async () => {
    const config: PapiaConfig = {
      version: PAPIA_CONFIG_VERSION,
      apiKey: { literal: "sk-literal" },
    };

    const got = await resolveApiKey(config, { getEnv: makeEnv({}) });
    expect(got).toBe("sk-literal");
  });

  it("reads the named env var when apiKey.envVar is configured", async () => {
    const config: PapiaConfig = {
      version: PAPIA_CONFIG_VERSION,
      apiKey: { envVar: "MY_KEY" },
    };

    const got = await resolveApiKey(config, {
      getEnv: makeEnv({ MY_KEY: "from-env" }),
    });
    expect(got).toBe("from-env");
  });

  it("returns undefined when apiKey.envVar names a missing variable", async () => {
    const config: PapiaConfig = {
      version: PAPIA_CONFIG_VERSION,
      apiKey: { envVar: "MISSING" },
    };

    const got = await resolveApiKey(config, { getEnv: makeEnv({}) });
    expect(got).toBeUndefined();
  });

  it("calls getKeychain when apiKey.keychain is configured", async () => {
    const config: PapiaConfig = {
      version: PAPIA_CONFIG_VERSION,
      apiKey: {
        keychain: { service: "papia-studio", account: "google-key" },
      },
    };
    const getKeychain = vi.fn().mockResolvedValue("from-keychain");

    const got = await resolveApiKey(config, {
      getEnv: makeEnv({}),
      getKeychain,
    });

    expect(getKeychain).toHaveBeenCalledWith({
      service: "papia-studio",
      account: "google-key",
    });
    expect(got).toBe("from-keychain");
  });

  it("returns undefined for keychain strategy when getKeychain is not provided (e.g. browser)", async () => {
    const config: PapiaConfig = {
      version: PAPIA_CONFIG_VERSION,
      apiKey: {
        keychain: { service: "papia-studio", account: "google-key" },
      },
    };

    const got = await resolveApiKey(config, { getEnv: makeEnv({}) });
    expect(got).toBeUndefined();
  });

  it("falls back to the provider's default env var when no apiKey is configured", async () => {
    const config: PapiaConfig = {
      version: PAPIA_CONFIG_VERSION,
      aiProvider: "google",
    };

    const got = await resolveApiKey(config, {
      getEnv: makeEnv({
        [DEFAULT_API_KEY_ENV_VAR.google]: "from-default-env",
      }),
    });
    expect(got).toBe("from-default-env");
  });

  it("returns undefined when no apiKey is configured and no aiProvider is set", async () => {
    const config: PapiaConfig = { version: PAPIA_CONFIG_VERSION };

    const got = await resolveApiKey(config, {
      getEnv: makeEnv({ ANTHROPIC_API_KEY: "set-but-irrelevant" }),
    });
    expect(got).toBeUndefined();
  });

  it("does not consult the default env var when apiKey is explicitly configured", async () => {
    const config: PapiaConfig = {
      version: PAPIA_CONFIG_VERSION,
      aiProvider: "anthropic",
      apiKey: { envVar: "CUSTOM_KEY" },
    };
    const getEnv = vi.fn(makeEnv({ CUSTOM_KEY: "from-custom" }));

    const got = await resolveApiKey(config, { getEnv });
    expect(got).toBe("from-custom");
    expect(getEnv).toHaveBeenCalledTimes(1);
    expect(getEnv).toHaveBeenCalledWith("CUSTOM_KEY");
  });
});

describe("DEFAULT_API_KEY_ENV_VAR", () => {
  it("matches the SDK conventions used by @ai-sdk/* providers", () => {
    expect(DEFAULT_API_KEY_ENV_VAR.google).toBe("GOOGLE_GENERATIVE_AI_API_KEY");
    expect(DEFAULT_API_KEY_ENV_VAR.anthropic).toBe("ANTHROPIC_API_KEY");
    expect(DEFAULT_API_KEY_ENV_VAR.openai).toBe("OPENAI_API_KEY");
  });
});
