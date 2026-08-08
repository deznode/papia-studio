import { generateObject } from "ai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { checkAuthAndRateLimit, withRateLimitHeaders } from "@/lib/api-auth";
import { isLocalMode } from "@/lib/local-mode";
import {
  getModel,
  ProviderKeyRequiredError,
  isAuthError,
} from "@/lib/model-factory";
import { PROVIDER_CONFIGS } from "@/lib/ai-providers";
import {
  buildProofreadSystemPrompt,
  buildProofreadUserPrompt,
  proofreadResponseSchema,
  type DictionaryContext,
  type ProofreadParagraphInput,
  type ProofreadProposal,
  type ProofreadRegister,
  type ProofreadRuleHint,
} from "@/lib/prompts";

/**
 * Spec 050 `POST /api/proofread`. First adopter of `generateObject()` in
 * this codebase. Mirrors `/api/translate`'s posture for BYOK headers, model
 * factory, rate-limit, and `x-eval-run` determinism (see
 * `arkhe/specs/050-proofread-mode/api-contract.md`).
 *
 * Cap enforcement is in the order documented in api-contract.md § FR-007;
 * the first violation short-circuits with a 413 and the matching error
 * code. Dictionary overflow drops NEWEST collections first (matches the
 * translate behavior — caller pre-sorts by `Collection.createdAt` ASC).
 * RuleHints overflow drops `warning` first, then `error` (`info` is
 * already excluded client-side per plan.md).
 */

// --- Caps (api-contract.md § FR-007) ----------------------------------------

const MAX_DOC_CHARS = 20_000;
const MAX_PARAGRAPHS = 200;
const MAX_GLOSSARY = 50;
const MAX_USER_WORDS = 100;
const MAX_DICTIONARY_ENTRIES = 200;
const MAX_RULE_HINTS = 200;
/**
 * api-contract.md caps `rationale` at 200 chars. Applied here by truncation
 * rather than in `proofreadResponseSchema`, because a schema violation
 * rejects the entire `generateObject` response — one verbose rationale would
 * cost every proposal in the batch.
 */
const MAX_RATIONALE_CHARS = 200;

// --- Request schema ---------------------------------------------------------

const proofreadParagraphSchema = z.object({
  id: z.string().min(1),
  hash: z.string().min(1),
  text: z.string(),
  startOffset: z.number().int().nonnegative(),
});

const proofreadRuleHintSchema = z.object({
  paragraphId: z.string().min(1),
  ruleId: z.string().min(1),
  severity: z.enum(["error", "warning"]),
  span: z.object({
    start: z.number().int().nonnegative(),
    end: z.number().int().nonnegative(),
  }),
  message: z.string(),
});

const proofreadRequestSchema = z.object({
  mode: z.enum(["single-paragraph", "whole-doc"]),
  paragraphs: z.array(proofreadParagraphSchema).min(1),
  glossary: z
    .array(
      z.object({
        source: z.string(),
        targets: z.array(z.string()),
        policy: z.enum(["must", "should", "avoid"]),
        context: z.string().optional(),
      })
    )
    .optional(),
  userWords: z.array(z.object({ word: z.string() })).optional(),
  dictionary: z
    .array(
      z.object({
        collection: z.string(),
        entries: z.array(
          z.object({
            headword: z.string(),
            // Match `PartOfSpeech` from @papia/text-core/alupec — keep this
            // enum aligned with `wordlist.ts::PartOfSpeech`. A stray `pos`
            // value from a malformed client falls through Zod and would
            // surface as a 400 with a clear `details[]` entry.
            pos: z
              .enum([
                "noun",
                "verb",
                "adj",
                "adv",
                "prep",
                "conj",
                "pron",
                "intj",
                "art",
                "other",
                "unknown",
              ])
              .optional(),
            english: z.string(),
            example: z.string().optional(),
          })
        ),
      })
    )
    .optional(),
  ruleHints: z.array(proofreadRuleHintSchema).optional(),
  skipStyle: z.boolean().optional(),
  register: z.enum(["neutral", "formal", "informal"]).optional(),
  variant: z.literal("neutral").optional(),
});

type ProofreadRequest = z.infer<typeof proofreadRequestSchema>;

// --- Helpers ----------------------------------------------------------------

/**
 * Cap dictionary collections by total entry count, dropping NEWEST
 * collections first. Caller pre-sorts by `Collection.createdAt` ASC so
 * eviction targets the tail of the input array.
 */
function capDictionary(
  input: ProofreadRequest["dictionary"]
): DictionaryContext[] | undefined {
  if (!input || input.length === 0) return undefined;
  const capped: DictionaryContext[] = [];
  let total = 0;
  for (const coll of input) {
    if (total >= MAX_DICTIONARY_ENTRIES) break;
    const remaining = MAX_DICTIONARY_ENTRIES - total;
    if (coll.entries.length <= remaining) {
      capped.push(coll);
      total += coll.entries.length;
    } else {
      capped.push({
        collection: coll.collection,
        entries: coll.entries.slice(0, remaining),
      });
      total = MAX_DICTIONARY_ENTRIES;
    }
  }
  return capped.length > 0 ? capped : undefined;
}

/**
 * Cap ruleHints by total count, dropping `warning` severity first, then
 * `error`. Stable order is preserved within each severity bucket.
 */
function capRuleHints(
  input: ProofreadRuleHint[] | undefined
): ProofreadRuleHint[] | undefined {
  if (!input || input.length === 0) return undefined;
  if (input.length <= MAX_RULE_HINTS) return input;
  const errors = input.filter((h) => h.severity === "error");
  const warnings = input.filter((h) => h.severity === "warning");
  const keptErrors = errors.slice(0, MAX_RULE_HINTS);
  const remainingBudget = MAX_RULE_HINTS - keptErrors.length;
  const keptWarnings =
    remainingBudget > 0 ? warnings.slice(0, remainingBudget) : [];
  // Re-merge keeping original relative order across severities.
  const keptSet = new Set<ProofreadRuleHint>([...keptErrors, ...keptWarnings]);
  return input.filter((h) => keptSet.has(h));
}

/**
 * Server-side response filter (api-contract.md § Server-side response
 * filtering). Drops fabricated paragraphIds, drops before-mismatches,
 * honors skipStyle (omit pure-style; strip `style` tag from mixed), honors
 * register=neutral (omit pure-register; strip `register` tag from mixed).
 */
function filterProposals(
  proposals: ProofreadProposal[],
  paragraphs: ProofreadParagraphInput[],
  skipStyle: boolean,
  register: ProofreadRegister
): ProofreadProposal[] {
  const byId = new Map(paragraphs.map((p) => [p.id, p.text] as const));
  const out: ProofreadProposal[] = [];
  for (const p of proposals) {
    // 1. drop unknown paragraph IDs (LLM fabricated)
    const original = byId.get(p.paragraphId);
    if (original === undefined) continue;
    // 2. drop before-mismatches (LLM hallucinated the original)
    if (p.before !== original) continue;

    // 3/4. honor per-run flags. Strip tags from mixed proposals; drop pure ones.
    let categories = p.categories.slice();
    if (skipStyle) categories = categories.filter((c) => c !== "style");
    if (register === "neutral")
      categories = categories.filter((c) => c !== "register");
    // 5. drop no-op / uncategorized proposals. The model sometimes answers
    // "this paragraph is already clean" with an empty-category proposal
    // instead of omitting it, which is what the prompt asks for.
    if (categories.length === 0) continue;

    out.push({
      ...p,
      categories,
      rationale: p.rationale.slice(0, MAX_RATIONALE_CHARS),
    });
  }
  return out;
}

// --- Route ------------------------------------------------------------------

export async function POST(request: NextRequest): Promise<NextResponse> {
  let model, provider, modelId, byok;
  try {
    ({ model, provider, modelId, byok } = getModel(request));
  } catch (error) {
    if (error instanceof ProviderKeyRequiredError) {
      return NextResponse.json(
        { error: "PROVIDER_KEY_REQUIRED", provider: error.provider },
        { status: 401 }
      );
    }
    throw error;
  }

  try {
    // Eval-run sampling pin + auth bypass are dev/test affordances for the
    // local regression harness (`pnpm eval:proofread` against
    // `http://localhost:3001`). Hard-gating on `NODE_ENV !== 'production'`
    // keeps the bypass dead code in `next build` so a `x-eval-run: 1` header
    // can never drain the server's `GOOGLE_GENERATIVE_AI_API_KEY` quota
    // from a deployed environment.
    const isEvalRun =
      request.headers.get("x-eval-run") === "1" &&
      process.env.NODE_ENV !== "production";
    const evalBypassesAuth = isEvalRun && provider === "google";

    const quota =
      byok || evalBypassesAuth ? null : await checkAuthAndRateLimit(request);
    if (quota?.errorResponse) return quota.errorResponse;

    const rawBody = (await request.json()) as unknown;
    const parsed = proofreadRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "INVALID_REQUEST",
          details: parsed.error.issues.map((issue) => issue.message),
        },
        { status: 400 }
      );
    }
    const body = parsed.data;

    // --- Cap enforcement in declared order (api-contract.md § FR-007) ----
    const totalChars = body.paragraphs.reduce((n, p) => n + p.text.length, 0);
    if (totalChars > MAX_DOC_CHARS) {
      return NextResponse.json(
        { error: "DOC_TOO_LARGE", cap: MAX_DOC_CHARS, received: totalChars },
        { status: 413 }
      );
    }
    if (body.paragraphs.length > MAX_PARAGRAPHS) {
      return NextResponse.json(
        {
          error: "TOO_MANY_PARAGRAPHS",
          cap: MAX_PARAGRAPHS,
          received: body.paragraphs.length,
        },
        { status: 413 }
      );
    }
    // Glossary, userWords, dictionary, and ruleHints over-cap silently below
    // (slice / capDictionary drops newest collections first / capRuleHints
    // drops warning before error). This mirrors the translate route's
    // posture — a 51st glossary entry should never block a proofread run.
    // The error codes in api-contract.md (TOO_MANY_GLOSSARY etc.) are
    // documented for a future strict mode; today they never fire.

    // ADR-0012 Principle 2: skip the server-key guard in local mode so a
    // fresh-clone developer falls through to the SDK's own descriptive error.
    if (
      !byok &&
      !isLocalMode() &&
      provider === "google" &&
      !process.env.GOOGLE_GENERATIVE_AI_API_KEY
    ) {
      return NextResponse.json(
        { error: "MODEL_ERROR", details: "API key not configured" },
        { status: 500 }
      );
    }

    const cappedGlossary = body.glossary?.slice(0, MAX_GLOSSARY);
    const cappedUserWords = body.userWords?.slice(0, MAX_USER_WORDS);
    const cappedDictionary = capDictionary(body.dictionary);
    const cappedRuleHints = capRuleHints(body.ruleHints);

    const register: ProofreadRegister = body.register ?? "neutral";
    const skipStyle = body.skipStyle ?? false;

    const paragraphs: ProofreadParagraphInput[] = body.paragraphs.map((p) => ({
      id: p.id,
      text: p.text,
      startOffset: p.startOffset,
    }));

    const { object } = await generateObject({
      model,
      schema: proofreadResponseSchema,
      system: buildProofreadSystemPrompt(body.variant ?? "neutral"),
      prompt: buildProofreadUserPrompt({
        paragraphs,
        glossary: cappedGlossary,
        userWords: cappedUserWords,
        dictionary: cappedDictionary,
        ruleHints: cappedRuleHints,
        register,
        skipStyle,
      }),
      temperature: isEvalRun ? 0 : 0.2,
      ...(isEvalRun && { topK: 1 }),
    });

    const filtered = filterProposals(
      object.proposals,
      paragraphs,
      skipStyle,
      register
    );

    const response = NextResponse.json({
      proposals: filtered,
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
          error: "MODEL_ERROR",
          details: `Invalid ${providerName} API key. Please check your key in Settings.`,
        },
        { status: 401 }
      );
    }
    console.error("Proofread API error:", error);
    // Only echo the underlying error message on the BYOK path — server-key
    // requests get the fixed string to avoid leaking model-provider internals
    // (matches translate's posture in `api/translate/route.ts`).
    return NextResponse.json(
      {
        error: "MODEL_ERROR",
        details:
          byok && error instanceof Error ? error.message : "Proofread failed",
      },
      { status: 500 }
    );
  }
}
