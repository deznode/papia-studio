# Multi-Provider AI Integration Plan

**Spec:** 016-multi-provider-ai
**Created:** 2026-02-24
**Architecture:** Provider-agnostic model factory with Vercel AI SDK

---

## Overview

Replace the Gemini-only translation infrastructure with a provider-agnostic layer. The Vercel AI SDK already abstracts the LLM call (`generateText()` works identically for all providers), so the work is in the surrounding infrastructure: model factory, key storage, settings, and UI.

**Approach:** Pragmatic balance — minimum code changes, maximum reuse of existing patterns. The `generateText()` call in both API routes stays unchanged. Only the model object passed to it becomes dynamic.

---

## Technical Architecture

### Component Structure

```
Settings UI (AIProviderSection)
    ↓ persists to localStorage via SettingsContext
SettingsContext { aiProvider, aiModel }
    ↓ consumed by EditorView
EditorView → translationService.translateToKriolu(text, variant, { provider, modelId })
    ↓ adds headers: x-ai-provider, x-ai-model, x-user-api-key
/api/translate (or /api/suggest)
    ↓ reads headers
model-factory.getModel(request)
    ↓ creates LanguageModel for the requested provider
    ↓ (Google: @ai-sdk/google, Anthropic: @ai-sdk/anthropic, OpenAI: @ai-sdk/openai)
generateText({ model, system, prompt })  ← unchanged
```

### Data Flow

1. **Settings** → `aiProvider` and `aiModel` stored in localStorage, exposed via `SettingsContext`
2. **BYOK keys** → stored per-provider in localStorage (`skrebe-api-key-{provider}`), injected as `x-user-api-key` header
3. **Request headers** → `x-ai-provider` + `x-ai-model` + `x-user-api-key` sent to API routes
4. **Model factory** → reads headers, creates the correct `LanguageModel` instance
5. **Response** → includes actual `provider` and `model` used (not hardcoded)

### Key Files

| File                                            | Purpose                                                                    |
| ----------------------------------------------- | -------------------------------------------------------------------------- |
| `src/lib/ai-providers.ts`                       | **CREATE** — Provider type, config registry, model presets, key validation |
| `src/lib/ai-headers.ts`                         | **CREATE** — Header constants (x-ai-provider, x-ai-model, x-user-api-key)  |
| `src/lib/model-factory.ts`                      | **CREATE** — Provider-agnostic model factory (replaces google-model.ts)    |
| `src/lib/api-key-store.ts`                      | **REWRITE** — Multi-provider key storage + legacy migration                |
| `src/lib/settings/types.ts`                     | **ENHANCE** — Add aiProvider, aiModel to AppSettings                       |
| `src/lib/settings/defaults.ts`                  | **ENHANCE** — Default: google + gemini-2.0-flash                           |
| `src/context/SettingsContext.tsx`               | **ENHANCE** — Add setAIProvider, setAIModel                                |
| `src/app/api/translate/route.ts`                | **ENHANCE** — Use getModel() instead of getGoogleModel()                   |
| `src/app/api/suggest/route.ts`                  | **ENHANCE** — Same as translate                                            |
| `src/services/translationService.ts`            | **ENHANCE** — Add provider/modelId to options                              |
| `src/services/suggestService.ts`                | **ENHANCE** — Same pattern                                                 |
| `src/components/EditorView.tsx`                 | **ENHANCE** — Pass provider from settings, dynamic model in ReviewEvent    |
| `src/components/UserMenu.tsx`                   | **ENHANCE** — Provider-aware key checks                                    |
| `src/components/Settings/AIProviderSection.tsx` | **CREATE** — Provider/model selector + key management UI                   |
| `src/components/Settings/ApiKeySection.tsx`     | **DELETE** — Replaced by AIProviderSection                                 |
| `src/lib/google-model.ts`                       | **DELETE** — Replaced by model-factory.ts                                  |

---

## Implementation Phases

### Phase 1: Foundation (Steps 1-4)

- Install `@ai-sdk/anthropic` and `@ai-sdk/openai`
- Create `ai-providers.ts` (provider configs, model presets, key validation)
- Create `ai-headers.ts` (header constants)
- Create `model-factory.ts` (provider-agnostic model creation)

### Phase 2: Settings & Storage (Steps 5-6)

- Add `aiProvider` and `aiModel` to AppSettings + SettingsContext
- Rewrite `api-key-store.ts` for multi-provider key storage + legacy migration

### Phase 3: API & Services (Steps 7-8)

- Update translate/suggest routes to use model-factory
- Update client services to pass provider/model in headers

### Phase 4: UI & Cleanup (Steps 9-11)

- Update EditorView and UserMenu for provider-aware behavior
- Build AIProviderSection settings UI
- Delete old google-model.ts and ApiKeySection.tsx
- Update .env.example

### Phase 5: Tests (Step 12)

- Rewrite api-key-store tests for multi-provider
- New model-factory tests
- Update route tests for all providers

---

## Dependencies & Risks

### Dependencies

- `@ai-sdk/anthropic` — Anthropic Claude provider for Vercel AI SDK
- `@ai-sdk/openai` — OpenAI GPT provider for Vercel AI SDK
- `ai` ^6.0.70 (existing) — Vercel AI SDK core

### Risks

| Risk                                          | Mitigation                                                           |
| --------------------------------------------- | -------------------------------------------------------------------- |
| Anthropic/OpenAI key format changes           | Use prefix + min-length validation, not exact format                 |
| Different prompt behavior across providers    | Prompts are pure text, AI SDK normalizes system/user split           |
| Legacy localStorage migration race            | Migration is idempotent, runs on module load client-side             |
| Rate limiting bypass for non-Google providers | By design: non-Google always requires BYOK, BYOK skips rate limiting |

---

## Decision Rationale

**Selected Approach:** Provider-agnostic model factory with Vercel AI SDK

**Key Factors:**

- Vercel AI SDK already provides the abstraction at the LLM call level
- Gemini specificity is concentrated in 3 files — minimal blast radius
- Prompt system is already provider-agnostic — zero changes needed
- Backward compatible — existing users default to Google Gemini
