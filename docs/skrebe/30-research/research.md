# Skrebe MVP Status Review & Next Steps Plan

## Summary

**Key Finding:** The Translation system has been **fully refactored** to use Vercel AI SDK with server-side API routes, enhanced prompts (ALUPEC rules, few-shot examples, glossary/user word injection), ReviewEvent logging, and rate limiting. The original `geminiService.ts` client-side approach has been replaced.

---

## Translation Button Analysis

### Current Implementation (Post-Refactor)

| Aspect             | Current State                                                                                                                  | Status                    |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| **API Route**      | `packages/skrebe-web/src/app/api/translate/route.ts`                                                                           | ✅ Server-side            |
| **Client Service** | `packages/skrebe-web/src/services/translationService.ts`                                                                       | ✅ Calls `/api/translate` |
| **Provider**       | Google Gemini, Anthropic Claude, OpenAI GPT via Vercel AI SDK (`ai` + `@ai-sdk/google`, `@ai-sdk/anthropic`, `@ai-sdk/openai`) | ✅ Multi-provider         |
| **Model**          | `gemini-2.5-flash` (default), configurable per provider in Settings                                                            | ✅ Configurable           |
| **API Key**        | `GOOGLE_GENERATIVE_AI_API_KEY` (server-side fallback for Google) + per-provider BYOK via `x-user-api-key` header               | ✅ Secure                 |
| **UI Button**      | ✅ Integrated in `EditorView.tsx`                                                                                              | ✅                        |
| **Loading State**  | ✅ Spinner + "Translating..."                                                                                                  | ✅                        |
| **ReviewEvent**    | ✅ Creates `generated` event after translate                                                                                   | ✅                        |
| **Rate Limiting**  | ✅ Auth-aware rate limiting with reset time tracking                                                                           | ✅                        |
| **Prompt System**  | `src/lib/prompts/` — ALUPEC rules, few-shot examples, glossary/user word injection                                             | ✅                        |

### Previous Issues — Resolution Status

| Issue                       | Status                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------- |
| ~~No Provider Abstraction~~ | ✅ **Resolved** — Vercel AI SDK enables one-line provider swap                          |
| ~~Client-Side API Key~~     | ✅ **Resolved** — Moved to server-side `GOOGLE_GENERATIVE_AI_API_KEY` + BYOK header     |
| ~~No ReviewEvent~~          | ✅ **Resolved** — `EditorView.tsx` creates `generated` event after translate            |
| ~~No Error Toast~~          | ✅ **Resolved** — `toast.error()` via sonner in `EditorView.tsx` (Phase 3a, PRs #17-18) |
| No Retry Logic              | 🔵 Deferred — manual retry sufficient for single-user; revisit for multi-user           |
| ~~No Rate Limiting~~        | ✅ **Resolved** — Rate limiting with auth checks implemented                            |

---

## How Translation Should Work (per Roadmap)

### MVP Translation Approach (Simple LLM)

Per the roadmap, **MVP translation is a simple LLM call** - NOT RAG-based:

```
English Source → LLM with system prompt → Kriolu Draft
```

The system prompt includes:

- ALUPEC orthography guidance
- Variant selection (Sotavento/Barlavento)
- Markdown preservation instructions

### RAG/Dictionary Enhancement (FUTURE - Not MVP)

RAG with dictionary/glossary context is explicitly **deferred to later phases**:

> **"Later sources"** (from roadmap Section 2C):
>
> - TM (fuzzy match suggestions)
> - RAG (reference-backed)
> - fine-tuned model

### Glossary Enforcement (Dual Approach) ✅ IMPLEMENTED

Glossary is now enforced at **two levels**:

1. **During translation** (prompt injection): Glossary terms and user words are injected into the translation prompt via `buildTranslateUserPrompt()` — grouped by policy (must/should/avoid), capped at 50 entries
2. **Post-translation** (Checks Pipeline): `glossary_check` validates the output and highlights violations for user to fix manually or via AI suggestions

### Current Prompt System (`src/lib/prompts/`) ✅ ENHANCED

The prompt has been significantly enhanced from the original single-paragraph version:

- **System prompt** (`buildTranslateSystemPrompt`): Professional translator persona + condensed ALUPEC rules (6 categories) + 3 few-shot translation examples — **static for Gemini prompt caching**
- **User prompt** (`buildTranslateUserPrompt`): Glossary terms grouped by policy + accepted user vocabulary + source text — **dynamic per request**
- **Suggestion prompt** (`buildSuggestSystemPrompt/UserPrompt`): Separate prompt pair for ALUPEC issue suggestions with JSON output format

### Implemented Architecture (016-multi-provider-ai)

```
packages/skrebe-web/src/
├── lib/
│   ├── ai-providers.ts       # PROVIDER_CONFIGS registry (models, key patterns, URLs)
│   ├── ai-headers.ts         # Header constants (x-ai-provider, x-ai-model, x-user-api-key)
│   ├── model-factory.ts      # Provider-agnostic model factory (replaces google-model.ts)
│   ├── api-key-store.ts      # Per-provider BYOK key storage with legacy migration
│   └── prompts/              # ALUPEC rules, few-shot examples, glossary/user word injection
├── context/
│   └── SettingsContext.tsx    # aiProvider + aiModel settings with validation
├── components/
│   └── Settings/
│       └── AIProviderSection.tsx  # Provider/model dropdowns + BYOK key management
└── app/
    └── api/
        ├── translate/route.ts    # Multi-provider translation (header-based routing)
        └── suggest/route.ts      # Multi-provider suggestions
```

---

## Current Status

### Phase 0: Bundle + Editor ✅ COMPLETE

All foundational infrastructure shipped.

### Phase 1: Trust Guards ✅ COMPLETE

- ALUPEC linter with 3,653-word dictionary
- TMA marker consistency (PR #6)
- Ka negation validation
- Version history UI
- Settings page (PR #12)
- Theme toggle (PR #11)
- Sidebar collapse/toggle (PR #10)
- Safe autofix & user dictionary (PR #9)

### Phase 2: Intelligence ✅ COMPLETE

| Feature               | Status      | Notes                                                                          |
| --------------------- | ----------- | ------------------------------------------------------------------------------ |
| Translate Button      | ✅ **DONE** | Server-side via Vercel AI SDK + enhanced prompts                               |
| Suggestions Interface | ✅ **DONE** | `/api/suggest` route with glossary/user word context                           |
| Multi-Provider AI     | ✅ **DONE** | Google Gemini, Anthropic Claude, OpenAI GPT with BYOK (spec 016)               |
| Review Log            | ✅ **DONE** | ReviewEvent logging for translate + apply fix; Review Log UI shipped in PR #15 |
| Annotation Display    | ✅ **DONE** | Highlights render in CodeMirror via lint-decorations.ts                        |

---

## Documentation Sync Issues

- [x] ~~Mark Translate Button as complete in `next-steps.md`~~
- [x] ~~Add `.env.example` with API key placeholder~~ — created at `packages/skrebe-web/.env.example`
- [x] **`next-steps.md`**: Update Phase 2 status to reflect suggestions interface + enhanced prompts completion
- [x] **`execution-plan.md`**: Mark Tasks 8-9 as complete; note Vercel AI SDK approach instead of custom provider abstraction

---

## Potential Next Feature: **Full Inline Suggestion Popover**

> **Context:** The basic suggestions flow is complete — Apply fix button is wired through CodeMirror transactions (feat/017), creates `ReviewEvent` entries, and the Review Log UI displays them (PR #15). The remaining enhancement is upgrading from single-suggestion tooltips to a richer multi-candidate popover.

### What's Done

- [x] Apply fix button wired to CodeMirror transactions — feat/017
- [x] `ReviewEvent` created on apply fix — feat/017
- [x] Review Log UI displays event history — PR #15
- [x] Tooltip shows severity, rule name, message, suggestion text

### What Could Be Improved

- Replace hover tooltip with click-triggered inline popover
- Show 2-3 alternative suggestions per issue (currently single candidate)
- Accept/reject buttons with keyboard shortcuts
- ~2-3 days effort

---

## Remaining Work

### Should Do Soon

- [x] Error toast notifications — already implemented via sonner `toast.error()` in `EditorView.tsx` (Phase 3a)

### Nice to Have (Deferred)

- Retry logic with exponential backoff — manual retry sufficient for single-user; revisit for multi-user
- Dynamic model list fetching from provider APIs (currently static)

### Future Phases (Not MVP)

- Cloud ASR deployment (Modal) - Phase 2 of Papia ASR

---

## What Was Implemented ✅

### Server-Side Translation (PR #24+)

- **API Route**: `src/app/api/translate/route.ts` — Vercel AI SDK, multi-provider via `model-factory.ts`
- **Suggest Route**: `src/app/api/suggest/route.ts` — AI-powered ALUPEC fix suggestions, multi-provider
- **Client Service**: `src/services/translationService.ts` — calls `/api/translate` (replaced `geminiService.ts`)
- **API Key**: Server-side `GOOGLE_GENERATIVE_AI_API_KEY` (Google fallback) + per-provider BYOK via `x-user-api-key` header
- **Rate Limiting**: Auth-aware rate limiting with reset time tracking (server-key only)

### Multi-Provider AI (spec 016-multi-provider-ai)

- **Provider configs**: `src/lib/ai-providers.ts` — `PROVIDER_CONFIGS` registry with models, key patterns, URLs
- **Model factory**: `src/lib/model-factory.ts` — provider-agnostic model creation via Vercel AI SDK
- **API key store**: `src/lib/api-key-store.ts` — per-provider BYOK storage with legacy migration
- **Settings UI**: `src/components/Settings/AIProviderSection.tsx` — provider/model dropdowns + key management
- **Providers**: Google Gemini (Gemini 2.5 Flash/Lite/Pro), Anthropic Claude (Sonnet 4.6/Haiku 4.5), OpenAI GPT (4.1 Mini/4.1/4.1 Nano)
- **Test coverage**: 187 tests (model-factory, api-key-store, route handlers, client services)

### Enhanced Prompt System (feat/016)

- **`src/lib/prompts/types.ts`**: `GlossaryContext` and `UserWordContext` DTOs
- **`src/lib/prompts/alupec-rules.ts`**: Condensed 6-category ALUPEC orthography rules
- **`src/lib/prompts/examples.ts`**: 3 translation + 1 suggestion few-shot examples
- **`src/lib/prompts/glossary-formatter.ts`**: Policy-grouped formatting (must/should/avoid), 1500 char cap, alphabetical sorting for cache stability
- **`src/lib/prompts/translate-prompt.ts`**: Static system prompt (cacheable) + dynamic user prompt (glossary + user words + text)
- **`src/lib/prompts/suggest-prompt.ts`**: Separate prompt pair for ALUPEC suggestions with JSON output

### ReviewEvent Integration

- `EditorView.tsx` fires `onReviewEvent` callback with `generated` type after successful translation
- Includes model, variant, and provider metadata

### Test Coverage

- **Unit tests**: `glossary-formatter.test.ts`, `translate-prompt.test.ts`, `route.test.ts`
- **E2E tests**: `enhanced-prompts.spec.ts` — full workflow from document creation through translation with glossary/user word context

---

## TypeScript vs Python: Research-Backed Analysis

### Industry Best Practice (2025)

Based on research of production LLM architectures, the **dominant pattern** is:

```
Next.js Frontend → Next.js API Routes (thin proxy) → LLM API
                         ↓ (when RAG needed)
                   FastAPI Python → Vector DB + LangChain
```

**Key Insight**: Most production systems use a **hybrid approach**:

- **TypeScript API routes** for simple LLM calls (translation, chat)
- **Python FastAPI** for complex pipelines (RAG, embeddings, reranking)

### Option 1: TypeScript (Next.js API Route) - RECOMMENDED for MVP

| Pros                                                                   | Cons                     |
| ---------------------------------------------------------------------- | ------------------------ |
| **Same codebase** - No separate server to deploy                       | Limited ML capabilities  |
| **Vercel deployment** - Automatic serverless scaling                   | No LangChain/vector DB   |
| **Vercel AI SDK** - Streaming, middleware, provider switching          | Cold start on serverless |
| **Bundle integration** - Direct access to types/schema                 |                          |
| **Provider abstraction built-in** - AI SDK supports multiple providers |                          |

### Option 2: Python (FastAPI)

| Pros                                                   | Cons                                    |
| ------------------------------------------------------ | --------------------------------------- |
| **ML ecosystem** - LangChain, transformers, embeddings | **Extra deployment** - Separate service |
| **RAG-ready** - Vector DB, reranking, hybrid retrieval | **Latency** - Extra network hop         |
| **Existing server** - `packages/inference` for ASR     | **Type mismatch** - Bundle types in TS  |
| **GPU access** - Local models, fine-tuning             | **Complexity** - Two codebases          |

### Recommended Hybrid Architecture (Future-Proof)

```
┌─────────────────────────────────────────────────────────┐
│  Frontend (Next.js + TypeScript)                        │
│  · Skrebe Editor UI                                     │
│  · Direct LLM calls via API routes (simple translation) │
└─────────────────────────────────────────────────────────┘
                           ↓ API
┌─────────────────────────────────────────────────────────┐
│  Next.js API Routes (TypeScript)                        │
│  · /api/translate - Simple LLM translation (MVP)        │
│  · /api/suggest - LLM-based suggestions                 │
│  · Provider abstraction via Vercel AI SDK               │
└─────────────────────────────────────────────────────────┘
                           ↓ (Future: RAG Pipeline)
┌─────────────────────────────────────────────────────────┐
│  FastAPI Backend (Python) - Optional for RAG            │
│  · /api/rag/translate - RAG-enhanced translation        │
│  · LangChain for retrieval + generation                 │
│  · Vector DB (Weaviate/ChromaDB) for glossary/TM        │
└─────────────────────────────────────────────────────────┘
```

### Why This Architecture is Extensible

1. **Provider Switching**: Vercel AI SDK lets you swap Gemini → Claude → OpenAI with one line
2. **RAG Migration Path**: When needed, add Python FastAPI endpoint, call from TS
3. **Shared Types**: Keep `@papia/text-core` types, generate Python types via codegen
4. **Incremental Complexity**: Start simple (TS only), add Python only when RAG needed

### Vercel AI SDK Middleware Pattern (for RAG)

```typescript
// Future: RAG middleware that injects glossary context
export const glossaryRagMiddleware: LanguageModelV2Middleware = {
  transformParams: async ({ params }) => {
    const glossaryContext = await fetchGlossaryEntries(params.prompt);
    return addToSystemPrompt({ params, text: glossaryContext });
  },
};
```

### Architecture Evolution Path

```
Current (Post-016):
Next.js Frontend → Next.js API Route → Gemini / Claude / OpenAI API
                   (Vercel AI SDK + model-factory.ts)

Post-MVP (RAG):
Next.js Frontend → Next.js API Route → FastAPI Python → Gemini + Vector DB
                   (thin proxy)         (LangChain RAG)

Post-MVP (Local Models):
Next.js Frontend → FastAPI Python → Local Whisper/LLaMA + Vector DB
                   (replaces API routes for ML-heavy tasks)
```

---

## Approach Taken: TypeScript with Vercel AI SDK ✅

The recommended **Option B (TypeScript)** was implemented:

1. ✅ **Moved API call to server-side** (security fix)
2. ✅ **Added ReviewEvent logging** (meets MVP criteria F9)
3. ✅ **Multi-provider AI** — Google Gemini, Anthropic Claude, OpenAI GPT with Settings UI (spec 016)
4. ✅ **Added glossary/user word context injection** (exceeded original MVP scope)
5. ✅ **Added rate limiting with auth checks**
6. ✅ **Added BYOK (Bring Your Own Key) support** — per-provider key management

## Not In Scope (Deferred to Post-MVP)

- ~~RAG with dictionary/glossary context during translation~~ — **Partially done**: glossary terms are now injected into prompts; full RAG with vector DB is still deferred
- ~~Adding Claude/OpenAI adapters~~ — ✅ **DONE** (spec 016-multi-provider-ai)
- ~~Apply fix ReviewEvent logging~~ — ✅ **DONE** (feat/017)
- Streaming translation responses
- Translation memory lookup
- Prompt versioning/A-B testing
- Python FastAPI backend (only needed when RAG with vector DB is implemented)

---

## Summary

**What was done:**

1. ✅ Refactored translation to use Vercel AI SDK (industry best practice)
2. ✅ Moved API key to server-side (security fix)
3. ✅ Added ReviewEvent logging (MVP requirement)
4. ✅ Created extensible architecture for provider switching and RAG
5. ✅ Enhanced prompts with ALUPEC rules, few-shot examples, glossary/user word injection
6. ✅ Added rate limiting with auth checks and BYOK key management
7. ✅ Multi-provider AI: Google Gemini, Anthropic Claude, OpenAI GPT with Settings UI and per-provider BYOK (spec 016)

**Why TypeScript over Python for MVP:**

- Simple LLM call doesn't need Python ML ecosystem
- Vercel AI SDK provides provider abstraction out of the box
- Same codebase, simpler deployment
- Python FastAPI can be added later specifically for RAG pipeline

**Architecture is future-proof because:**

- Provider switching is fully implemented via Settings UI + `model-factory.ts`
- RAG middleware pattern is built into AI SDK
- Python FastAPI can be added as a separate service when needed
- Types stay in `@papia/text-core`, shared across both languages

**What remains (nice-to-have):**

- Retry logic with exponential backoff (deferred — manual retry sufficient for single-user)
- Dynamic model list fetching from provider APIs (currently static)
