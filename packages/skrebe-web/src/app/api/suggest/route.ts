import { generateText } from "ai";
import { NextRequest, NextResponse } from "next/server";

import type { Variant } from "@/types";
import { checkAuthAndRateLimit, withRateLimitHeaders } from "@/lib/api-auth";
import { isLocalMode } from "@/lib/local-mode";
import {
  getModel,
  ProviderKeyRequiredError,
  isAuthError,
} from "@/lib/model-factory";
import { PROVIDER_CONFIGS } from "@/lib/ai-providers";
import {
  type GlossaryContext,
  type UserWordContext,
  buildSuggestSystemPrompt,
  buildSuggestUserPrompt,
} from "@/lib/prompts";

const MAX_TEXT_LENGTH = 5_000;
const MAX_GLOSSARY_ENTRIES = 50;
const MAX_USER_WORDS = 100;

interface SuggestRequestBody {
  text?: string;
  context?: string;
  sourceText?: string;
  message?: string;
  ruleId?: string;
  variant?: Variant;
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
}

interface RawCandidate {
  text: string;
  confidence?: number;
}

/**
 * Parse the LLM response into validated candidates.
 * Returns an empty array if the response is not valid JSON or not an array.
 */
function parseCandidates(llmResponse: string): RawCandidate[] {
  try {
    const parsed = JSON.parse(llmResponse.trim());
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((c: { text?: string; confidence?: number }) => ({
        text: String(c.text ?? ""),
        confidence: typeof c.confidence === "number" ? c.confidence : undefined,
      }))
      .filter((c) => c.text.length > 0);
  } catch {
    return [];
  }
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  let model, provider, modelId, byok;
  try {
    ({ model, provider, modelId, byok } = getModel(request));
  } catch (error) {
    if (error instanceof ProviderKeyRequiredError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }

  try {
    const quota = byok ? null : await checkAuthAndRateLimit(request);
    if (quota?.errorResponse) return quota.errorResponse;

    const body = (await request.json()) as SuggestRequestBody;
    const {
      text,
      context,
      sourceText,
      message,
      ruleId,
      variant = "Sotavento",
      glossary,
      userWords,
    } = body;

    if (!text || !context || !sourceText || !message || !ruleId) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: text, context, sourceText, message, ruleId",
        },
        { status: 400 }
      );
    }

    const totalLength = text.length + context.length + sourceText.length;
    if (totalLength > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        {
          error: `Input exceeds ${MAX_TEXT_LENGTH.toLocaleString()} character limit`,
        },
        { status: 400 }
      );
    }

    // ADR-0012 Principle 2: skip the server-key guard in local mode so a
    // fresh-clone developer falls through to the SDK's own descriptive error
    // (which names the env var) instead of a generic 500.
    if (
      !byok &&
      !isLocalMode() &&
      provider === "google" &&
      !process.env.GOOGLE_GENERATIVE_AI_API_KEY
    ) {
      return NextResponse.json(
        { error: "API key not configured" },
        { status: 500 }
      );
    }

    const cappedGlossary = glossary?.slice(0, MAX_GLOSSARY_ENTRIES);
    const cappedUserWords = userWords?.slice(0, MAX_USER_WORDS);

    const { text: llmResponse } = await generateText({
      model,
      system: buildSuggestSystemPrompt(variant),
      prompt: buildSuggestUserPrompt({
        text,
        context,
        sourceText,
        message,
        ruleId,
        glossary: cappedGlossary,
        userWords: cappedUserWords,
      }),
      temperature: 0.5,
    });

    const response = NextResponse.json({
      candidates: parseCandidates(llmResponse),
      provider,
      model: modelId,
      ...(byok && { byok: true }),
    });

    return quota
      ? withRateLimitHeaders(
          response,
          quota.remaining,
          quota.limit,
          quota.resetAt
        )
      : response;
  } catch (error) {
    if (byok && isAuthError(error)) {
      const providerName = PROVIDER_CONFIGS[provider]?.name ?? provider;
      return NextResponse.json(
        {
          error: `Invalid ${providerName} API key. Please check your key in Settings.`,
        },
        { status: 401 }
      );
    }
    console.error("Suggest API error:", error);
    return NextResponse.json(
      { error: "Suggestion generation failed" },
      { status: 500 }
    );
  }
}
