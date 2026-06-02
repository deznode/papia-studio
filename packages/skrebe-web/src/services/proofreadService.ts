import type { AIProvider } from "@/lib/ai-providers";
import { buildRequestHeaders } from "@/lib/api-key-store";
import type {
  DictionaryContext,
  GlossaryContext,
  ProofreadProposal,
  ProofreadRegister,
  ProofreadRuleHint,
  UserWordContext,
} from "@/lib/prompts";
import {
  extractRateLimitHeaders,
  type RateLimitInfo,
} from "@/lib/rate-limit-headers";

export type { RateLimitInfo } from "@/lib/rate-limit-headers";

/**
 * Spec 050 client transport for `POST /api/proofread`. Mirrors
 * `translationService`'s shape: BYOK headers via `buildRequestHeaders`,
 * typed error classes for the three documented failure modes (413 caps,
 * 429 rate-limit, 500/503 model error), and rate-limit metadata pulled
 * from response headers.
 */

export interface ProofreadParagraphRequest {
  id: string;
  hash: string;
  text: string;
  startOffset: number;
}

export interface ProofreadOptions {
  provider?: AIProvider;
  modelId?: string;
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
  /**
   * Opt-in per-user-collection translation context. Caller MUST pre-sort by
   * `Collection.createdAt` ASC — server-side cap drops newest collections
   * first (spec 050 FR-007 / api-contract.md).
   */
  dictionary?: DictionaryContext[];
  ruleHints?: ProofreadRuleHint[];
  register?: ProofreadRegister;
  skipStyle?: boolean;
}

export interface ProofreadRunRequest {
  mode: "single-paragraph" | "whole-doc";
  paragraphs: ProofreadParagraphRequest[];
  options?: ProofreadOptions;
}

export interface ProofreadResult {
  proposals: ProofreadProposal[];
  provider: string;
  model?: string;
  byok?: true;
  rateLimit?: RateLimitInfo;
}

/** Cap-exceeded error (413). `code` is one of the FR-007 cap codes. */
export class ProofreadCapError extends Error {
  constructor(
    public readonly code: string,
    public readonly cap: number,
    public readonly received: number
  ) {
    super(`Proofread cap exceeded (${code}): ${received} > ${cap}`);
    this.name = "ProofreadCapError";
  }
}

/** Rate-limited error (429). `resetAt` is the documented retry-after window. */
export class ProofreadRateLimitError extends Error {
  constructor(public readonly resetAt?: string) {
    super(
      resetAt
        ? `Proofread rate limited; retry after ${resetAt}`
        : "Proofread rate limited"
    );
    this.name = "ProofreadRateLimitError";
  }
}

/** Model / provider error (500/503/401/other). `details` carries server prose. */
export class ProofreadModelError extends Error {
  constructor(
    message: string,
    public readonly details?: string,
    public readonly status?: number
  ) {
    super(message);
    this.name = "ProofreadModelError";
  }
}

export interface ProofreadServiceLike {
  run(request: ProofreadRunRequest): Promise<ProofreadResult>;
}

export const proofreadService: ProofreadServiceLike = {
  async run(request: ProofreadRunRequest): Promise<ProofreadResult> {
    const { mode, paragraphs, options } = request;
    if (paragraphs.length === 0) {
      // Avoid a server round-trip for an empty doc.
      return { proposals: [], provider: "none" };
    }

    const response = await fetch("/api/proofread", {
      method: "POST",
      headers: buildRequestHeaders(options?.provider, options?.modelId),
      body: JSON.stringify({
        mode,
        paragraphs,
        ...(options?.glossary?.length && { glossary: options.glossary }),
        ...(options?.userWords?.length && { userWords: options.userWords }),
        ...(options?.dictionary?.length && { dictionary: options.dictionary }),
        ...(options?.ruleHints?.length && { ruleHints: options.ruleHints }),
        ...(options?.register && { register: options.register }),
        ...(options?.skipStyle && { skipStyle: options.skipStyle }),
      }),
    });

    if (response.status === 413) {
      const body = await response.json().catch(() => ({}));
      throw new ProofreadCapError(
        typeof body.error === "string" ? body.error : "UNKNOWN_CAP",
        typeof body.cap === "number" ? body.cap : 0,
        typeof body.received === "number" ? body.received : 0
      );
    }

    if (response.status === 429) {
      const body = await response.json().catch(() => ({}));
      throw new ProofreadRateLimitError(
        typeof body.resetAt === "string" ? body.resetAt : undefined
      );
    }

    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new ProofreadModelError(
        typeof body.error === "string" ? body.error : "Proofread failed",
        typeof body.details === "string" ? body.details : undefined,
        response.status
      );
    }

    const data = await response.json();
    return {
      ...data,
      rateLimit: extractRateLimitHeaders(response),
    };
  },
};
