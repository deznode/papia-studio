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
  type DictionaryContext,
  type GlossaryContext,
  type UserWordContext,
  buildTranslateSystemPrompt,
  buildTranslateUserPrompt,
} from "@/lib/prompts";

const MAX_TEXT_LENGTH = 5_000;
const MAX_GLOSSARY_ENTRIES = 50;
const MAX_USER_WORDS = 100;
/**
 * Spec-049 FR-006: server-side cap on TOTAL dictionary-context entries (sum
 * across all opted-in collections). Excess entries are silently dropped from
 * the trailing (newest) collections — the caller pre-sorts by
 * `Collection.createdAt` ASC so user intent matches the eviction order.
 */
const MAX_DICTIONARY_ENTRIES = 200;

interface TranslateRequestBody {
  text?: string;
  variant?: Variant;
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
  /** Spec-049 FR-006 opt-in collection context (caller pre-sorted oldest-first). */
  dictionary?: DictionaryContext[];
}

/**
 * Trim the dictionary array so the total entry count does not exceed
 * `MAX_DICTIONARY_ENTRIES`. Drops from the tail (newest collections) so the
 * caller's `createdAt`-ASC sort drives the eviction order. Returns `undefined`
 * for empty / nullish input to preserve the FR-006 prompt-cache invariance —
 * the prompt builder must receive `undefined`, not an empty array, to skip
 * the `<dictionary_context>` block entirely (Risk 7).
 */
function capDictionaryContext(
  input: DictionaryContext[] | undefined
): DictionaryContext[] | undefined {
  // TranslateRequestBody is a TS cast over JSON.parse — defend against
  // malformed shapes (non-array `dictionary`, items without `entries`)
  // so a bad client surfaces as the prompt skipping the section, not
  // a 500 from `collection.entries.length` dereferencing undefined.
  if (!Array.isArray(input) || input.length === 0) return undefined;
  const capped: DictionaryContext[] = [];
  let total = 0;
  let droppedCollections = 0;
  let droppedEntries = 0;
  for (const collection of input) {
    if (!collection || !Array.isArray(collection.entries)) continue;
    if (total >= MAX_DICTIONARY_ENTRIES) {
      droppedCollections += 1;
      droppedEntries += collection.entries.length;
      continue;
    }
    const remaining = MAX_DICTIONARY_ENTRIES - total;
    if (collection.entries.length <= remaining) {
      capped.push(collection);
      total += collection.entries.length;
      continue;
    }
    capped.push({
      collection: collection.collection,
      entries: collection.entries.slice(0, remaining),
    });
    droppedEntries += collection.entries.length - remaining;
    total = MAX_DICTIONARY_ENTRIES;
  }
  if (droppedEntries > 0 || droppedCollections > 0) {
    console.warn(
      `[translate] dictionary capped at ${MAX_DICTIONARY_ENTRIES} entries: ` +
        `dropped ${droppedEntries} entries across ${droppedCollections} fully-dropped collections`
    );
  }
  return capped.length > 0 ? capped : undefined;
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

    const body = (await request.json()) as TranslateRequestBody;
    const {
      text,
      variant = "Sotavento",
      glossary,
      userWords,
      dictionary,
    } = body;

    if (!text?.trim()) {
      return NextResponse.json({ error: "No text provided" }, { status: 400 });
    }

    if (text.length > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        {
          error: `Text exceeds ${MAX_TEXT_LENGTH.toLocaleString()} character limit`,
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
    const cappedDictionary = capDictionaryContext(dictionary);

    // Eval harness pins sampling to greedy decode (temperature: 0, topK: 1)
    // to reduce variance that otherwise flips pass/fail across runs.
    // Temperature alone is insufficient for Gemini; topK: 1 forces top-1
    // token at each step. Hard-gate the header on `NODE_ENV !== 'production'`
    // so production traffic can't pin sampling via an unauthenticated header.
    const isEvalRun =
      request.headers.get("x-eval-run") === "1" &&
      process.env.NODE_ENV !== "production";

    const { text: rawTranslation } = await generateText({
      model,
      system: buildTranslateSystemPrompt(variant),
      prompt: buildTranslateUserPrompt(text, {
        glossary: cappedGlossary,
        userWords: cappedUserWords,
        dictionary: cappedDictionary,
      }),
      temperature: isEvalRun ? 0 : 0.3,
      ...(isEvalRun && { topK: 1 }),
    });

    // Strip any leaked XML tags from the model output (belt-and-suspenders)
    const translation = rawTranslation
      .trim()
      .replace(/<\/?[a-z_]+>/g, "")
      .trim();

    const response = NextResponse.json({
      translation,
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
    console.error("Translation API error:", error);
    return NextResponse.json({ error: "Translation failed" }, { status: 500 });
  }
}
