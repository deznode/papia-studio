/**
 * Proofread service contract — package-local copy (spec 051, T-15).
 *
 * The host defines this in `@/services/proofreadService` alongside the
 * production transport (which calls `/api/proofread`). The package can't import
 * that (Next-bound, and reachable from the root `.` entry which must stay
 * llm-core-free per NFR-1), so the **interface + error classes + request/result
 * shapes** are re-declared here. `useProofread` requires a `ProofreadServiceLike`
 * to be **injected** — there is no default transport in the package.
 *
 * `ProofreadOptions` fields that the host types with llm-core symbols
 * (`GlossaryContext`, `UserWordContext`, `DictionaryContext`, …) are typed
 * opaquely here: the hook never inspects them, it forwards `options` straight
 * to the injected `service.run()`. The host constructs the concrete object.
 */

import type { ProofreadProposal } from "./types";

export interface ProofreadParagraphRequest {
  id: string;
  hash: string;
  text: string;
  startOffset: number;
}

/**
 * Run options forwarded verbatim to the injected service. Structural and
 * permissive so the host can pass its richer object (glossary/userWords/
 * dictionary/ruleHints) without the package depending on llm-core.
 */
export interface ProofreadOptions {
  provider?: string;
  modelId?: string;
  glossary?: readonly unknown[];
  userWords?: readonly unknown[];
  dictionary?: readonly unknown[];
  ruleHints?: readonly unknown[];
  register?: string;
  skipStyle?: boolean;
}

export interface ProofreadRunRequest {
  mode: "single-paragraph" | "whole-doc";
  paragraphs: ProofreadParagraphRequest[];
  options?: ProofreadOptions;
}

export interface ProofreadResult {
  proposals: ProofreadProposal[];
  provider?: string;
  model?: string;
  byok?: true;
  /** Rate-limit envelope; opaque to the package. */
  rateLimit?: unknown;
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

/** The single seam the package depends on. Host injects the implementation. */
export interface ProofreadServiceLike {
  run(request: ProofreadRunRequest): Promise<ProofreadResult>;
}
