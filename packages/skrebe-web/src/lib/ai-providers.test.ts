import { describe, it, expect } from "vitest";
import { DEFAULT_GEMINI_MODEL } from "@papia/llm-core";
import { DEFAULT_GOOGLE_MODEL, PROVIDER_CONFIGS } from "./ai-providers";

describe("default Google model", () => {
  // The web app and the CLI / VS Code extension (via llm-core) each keep their
  // own default. They drifted once: the web moved off gemini-2.5-flash in June
  // 2026 while llm-core stayed on it.
  it("matches llm-core's DEFAULT_GEMINI_MODEL", () => {
    expect(DEFAULT_GOOGLE_MODEL).toBe(DEFAULT_GEMINI_MODEL);
  });

  // Google serves the 2.5 family only to accounts that used it before, so a
  // 2.5 id fails for new API keys.
  it("offers no Gemini 2.5 model", () => {
    const ids = PROVIDER_CONFIGS.google.models.map((m) => m.id);
    expect(ids.filter((id) => id.startsWith("gemini-2."))).toEqual([]);
  });
});
