import { google, createGoogleGenerativeAI } from "@ai-sdk/google";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import type { NextRequest } from "next/server";
import type { AIProvider } from "@/lib/ai-providers";
import { PROVIDER_CONFIGS } from "@/lib/ai-providers";
import { BYOK_HEADER, PROVIDER_HEADER, MODEL_HEADER } from "@/lib/ai-headers";

export class ProviderKeyRequiredError extends Error {
  constructor(public readonly provider: AIProvider) {
    const name = PROVIDER_CONFIGS[provider].name;
    super(`${name} requires your own API key. Add one in Settings.`);
    this.name = "ProviderKeyRequiredError";
  }
}

export interface ModelResult {
  model: LanguageModel;
  provider: AIProvider;
  modelId: string;
  byok: boolean;
}

export function getModel(request: NextRequest): ModelResult {
  const provider = (request.headers.get(PROVIDER_HEADER) ||
    "google") as AIProvider;
  const validProvider = provider in PROVIDER_CONFIGS ? provider : "google";
  const defaultModelId = PROVIDER_CONFIGS[validProvider].defaultModel;
  const modelId = request.headers.get(MODEL_HEADER) || defaultModelId;
  const userApiKey = request.headers.get(BYOK_HEADER) || undefined;

  switch (validProvider) {
    case "google": {
      if (userApiKey) {
        const customGoogle = createGoogleGenerativeAI({ apiKey: userApiKey });
        return {
          model: customGoogle(modelId),
          provider: "google",
          modelId,
          byok: true,
        };
      }
      // System key: force default model regardless of header
      return {
        model: google(defaultModelId),
        provider: "google",
        modelId: defaultModelId,
        byok: false,
      };
    }
    case "anthropic": {
      if (!userApiKey) throw new ProviderKeyRequiredError("anthropic");
      const anthropic = createAnthropic({ apiKey: userApiKey });
      return {
        model: anthropic(modelId),
        provider: "anthropic",
        modelId,
        byok: true,
      };
    }
    case "openai": {
      if (!userApiKey) throw new ProviderKeyRequiredError("openai");
      const openai = createOpenAI({ apiKey: userApiKey });
      return {
        model: openai(modelId),
        provider: "openai",
        modelId,
        byok: true,
      };
    }
  }
}

const AUTH_ERROR_PATTERNS = [
  "api key not valid",
  "unauthorized",
  "permission denied",
  "invalid api key",
  "invalid x-api-key",
  "incorrect api key",
  "authentication",
];

export function isAuthError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const msg = error.message.toLowerCase();
  return AUTH_ERROR_PATTERNS.some((pattern) => msg.includes(pattern));
}
