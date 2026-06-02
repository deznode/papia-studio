# API Contract — POST /api/proofread

**Spec:** 050-proofread-mode
**Created:** 2026-06-01
**Posture:** Mirrors `/api/translate` for BYOK headers, model factory, rate-limit, and `x-eval-run` mode. First adopter of `generateObject()` in this codebase.

---

## Endpoint

`POST /api/proofread`

## Request headers

| Header                           | Required    | Notes                                                                                                                   |
| -------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| `Content-Type: application/json` | yes         |                                                                                                                         |
| `x-ai-provider`                  | no          | `google` (default) \| `anthropic` \| `openai`                                                                           |
| `x-ai-model`                     | no          | Provider-specific model ID; defaults to `gemini-2.5-flash`                                                              |
| `x-user-api-key`                 | conditional | Required for `anthropic` / `openai`; optional for `google` (server key fallback)                                        |
| `x-eval-run`                     | no          | `1` activates deterministic mode (`temperature: 0`, `topK: 1`); bypasses BYOK requirement for the default `google` path |

## Request body

```ts
type ProofreadRequest = {
  // "single-paragraph" returns 0 or 1 proposal; "whole-doc" returns 0..N proposals.
  mode: "single-paragraph" | "whole-doc";

  paragraphs: Array<{
    id: string; // {sha1-prefix-8}:{startOffset}, e.g. "a3f9c1d2:142"
    hash: string; // full SHA-1 of normalized paragraph text
    text: string; // raw paragraph text (Markdown preserved)
    startOffset: number; // 0-based char offset in the full document
  }>;

  // Optional context (mirrors /api/translate field order for cache invariance).
  glossary?: Array<{
    term: string;
    definition: string;
    policy?: "must" | "should" | "avoid";
  }>;
  userWords?: Array<{ word: string }>;
  dictionary?: Array<{
    collection: string;
    entries: Array<{ term: string; definition: string }>;
  }>;

  // Local ALUPEC linter output for the same document. Server passes these as
  // `<rule_hints>` so the LLM focuses on already-flagged spans.
  ruleHints?: Array<{
    paragraphId: string;
    ruleId: string; // e.g. "ALUPEC_CALQUE_MAS"
    severity: "error" | "warning"; // info excluded (see plan.md open choices)
    span: { start: number; end: number }; // doc-relative offsets
    message: string;
  }>;

  // Per-run knobs (FR-005).
  skipStyle?: boolean; // default false
  register?: "neutral" | "formal" | "informal"; // default "neutral"

  // Variant: "neutral" today; "fluency" / "register" reserved for future personas.
  variant?: "neutral";
};
```

### Server-side caps (FR-007)

Applied in this order; first violation returns HTTP 413 with `code` indicating which cap fired:

| Field                                 | Cap          | Code                  | Notes                                                                    |
| ------------------------------------- | ------------ | --------------------- | ------------------------------------------------------------------------ |
| Sum of all `paragraphs[].text.length` | 20,000 chars | `DOC_TOO_LARGE`       | Mirrors translate's 5000-char cap × 4 for whole-doc payloads             |
| `paragraphs.length`                   | 200          | `TOO_MANY_PARAGRAPHS` |                                                                          |
| `glossary.length`                     | 50           | `TOO_MANY_GLOSSARY`   | Matches translate                                                        |
| `userWords.length`                    | 100          | `TOO_MANY_USER_WORDS` | Matches translate                                                        |
| Sum of `dictionary[*].entries.length` | 200          | `TOO_MANY_DICTIONARY` | Drops newest collections first (mirrors translate behavior)              |
| `ruleHints.length`                    | 200          | `TOO_MANY_RULE_HINTS` | Drops `warning` first, then `error`; `info` already excluded client-side |

## Response body (200 OK)

```ts
type ProofreadResponse = {
  proposals: Array<ProofreadProposal>;
  provider: string; // e.g. "google"
  model: string; // e.g. "gemini-2.5-flash"
  byok?: true; // present when request used a user-supplied key
  rateLimit?: {
    // present when server-rate-limit middleware is active
    remaining: number;
    resetAt: string; // ISO8601
  };
};

type ProofreadProposal = {
  paragraphId: string; // must match one of the request paragraphs[].id
  before: string; // verbatim paragraph text from the request
  after: string; // proposed replacement text
  rationale: string; // one-sentence explanation (≤ 200 chars)
  categories: Array<"orthography" | "glossary" | "style" | "register">; // at least one
  ruleIds: Array<string>; // ALUPEC rule IDs or glossary entry IDs touched; can be empty
};
```

### Server-side response filtering

- Drops proposals whose `paragraphId` is not in the request's paragraph list.
- Drops proposals with `before` that doesn't match the request paragraph's text verbatim (defense-in-depth against LLM fabrication).
- When `skipStyle: true`, drops proposals where `categories` includes `"style"` and no other category is present; if other categories are present, the style category tag is removed.
- When `register: "neutral"`, drops proposals where the only category is `"register"`.

## Error responses

| Status | Body shape                                                 | When                                                             |
| ------ | ---------------------------------------------------------- | ---------------------------------------------------------------- |
| 400    | `{ error: "INVALID_REQUEST", details: string[] }`          | Zod validation fails                                             |
| 401    | `{ error: "PROVIDER_KEY_REQUIRED", provider: string }`     | BYOK-only provider without `x-user-api-key` and not in eval mode |
| 413    | `{ error: code, cap: <relevant cap>, received: <actual> }` | Caps exceeded (codes above)                                      |
| 429    | `{ error: "RATE_LIMITED", resetAt: ISO8601 }`              | Rate-limit middleware                                            |
| 500    | `{ error: "MODEL_ERROR", details?: string }`               | LLM call failed or schema parse failed                           |
| 503    | `{ error: "PROVIDER_UNAVAILABLE" }`                        | Upstream provider outage                                         |

## Prompt envelope (server-internal — for cache-invariance reasoning)

The user prompt assembled by `buildProofreadUserPrompt` emits these XML blocks in this exact order. Blocks with empty contents are **omitted entirely**, never emitted as empty tags. Block presence mirrors translate where applicable to maximize implicit prompt-cache reuse.

```
<glossary>
…
</glossary>

<accepted_vocabulary>
…
</accepted_vocabulary>

<dictionary_context>
…
</dictionary_context>

<options>
  register: neutral|formal|informal
  skip_style_rewrites: true|false
</options>

<rule_hints>
  paragraph_id rule_id severity span_start span_end message
  …
</rule_hints>

<paragraphs>
  <paragraph id="…" offset="…">
    …
  </paragraph>
  …
</paragraphs>
```

### Invariance baseline (FR-006)

When called with:

- `glossary: []`
- `dictionary: []`
- `userWords: []`
- `ruleHints: []`
- `register: "neutral"`
- `skipStyle: false`

…and a single paragraph `text: "BASELINE_TEST"` at `startOffset: 0`, the rendered user prompt MUST be byte-identical to the committed fixture at `packages/llm-core/src/prompts/__fixtures__/proofread-baseline.txt`. A unit test enforces this on every PR. Any byte change to the baseline requires a deliberate ADR update and is treated as a breaking change to the cache invariant.

## Eval mode

When `x-eval-run: 1`:

- Provider defaults to `google` regardless of header (eval is run against the canonical model).
- Sampling forced to `temperature: 0`, `topK: 1` for determinism (matches translate eval).
- BYOK bypassed for the `google` path (uses server key).
- Response is written to the snapshot pipeline as-is (no client-side filtering in the harness).

## Examples

### Minimal request

```json
POST /api/proofread
{
  "mode": "single-paragraph",
  "paragraphs": [
    {
      "id": "a3f9c1d2:0",
      "hash": "a3f9c1d2…",
      "text": "Mas kel kasa é grandi.",
      "startOffset": 0
    }
  ]
}
```

### Minimal response

```json
200 OK
{
  "proposals": [
    {
      "paragraphId": "a3f9c1d2:0",
      "before": "Mas kel kasa é grandi.",
      "after": "Ma kel kasa e grandi.",
      "rationale": "'Mas' is a Portuguese calque for the conjunction 'but'; ALUPEC uses 'ma'. 'é' uses the PT acute accent — drop it.",
      "categories": ["orthography"],
      "ruleIds": ["ALUPEC_CALQUE_MAS", "ALUPEC_FORBIDDEN_ACCENT_ACUTE"]
    }
  ],
  "provider": "google",
  "model": "gemini-2.5-flash"
}
```

### Empty-result response (no changes needed)

```json
200 OK
{
  "proposals": [],
  "provider": "google",
  "model": "gemini-2.5-flash"
}
```

### Cap exceeded

```json
413 Payload Too Large
{
  "error": "DOC_TOO_LARGE",
  "cap": 20000,
  "received": 24812
}
```

---

## See also

- [plan.md](./plan.md) — wave breakdown
- [data-models.md](./data-models.md) — paragraph hash, DocumentBundle.mode, proposal shape
- `packages/skrebe-web/src/app/api/translate/route.ts` — reference posture
- `packages/skrebe-web/src/lib/model-factory.ts` — header-driven provider selection (reused)
