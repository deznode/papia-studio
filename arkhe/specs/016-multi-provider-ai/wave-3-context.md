# Wave 3 Context — Multi-Provider AI Integration

## Feature Summary

Replace Gemini-only translation infrastructure with a provider-agnostic layer supporting Google Gemini, Anthropic Claude, and OpenAI GPT via Vercel AI SDK.

## Architecture Overview

Provider-agnostic model factory pattern: Settings UI → SettingsContext → client services → request headers → model-factory → generateText(). The `generateText()` call is unchanged; only the model object passed to it becomes dynamic.

## Completed Work (Waves 1-3)

### Wave 1: Foundation

- **T-01** (COMPLETED): Installed `@ai-sdk/anthropic` and `@ai-sdk/openai`. Created `ai-providers.ts` (AIProvider type, PROVIDER_CONFIGS, validateApiKey), `ai-headers.ts` (header constants). Re-exported BYOK_HEADER from rate-limit-config.
- **T-02** (COMPLETED): Added `aiProvider` and `aiModel` to AppSettings, STORAGE_KEYS, defaults. Added `setAIProvider` (auto-resets model) and `setAIModel` to SettingsContext.

### Wave 2: Core Infrastructure

- **T-03** (COMPLETED): Created `model-factory.ts` with `getModel(request)`, `ProviderKeyRequiredError`, `isAuthError()`. Deleted `google-model.ts`.
- **T-04** (COMPLETED): Rewrote `api-key-store.ts` for per-provider key storage, legacy migration, updated `buildRequestHeaders(provider, modelId)`. Deprecated aliases maintained.

### Wave 3: Integration

- **T-05** (COMPLETED): Updated translate and suggest routes to use `getModel()`. Handle `ProviderKeyRequiredError` (400), provider-specific auth errors (401). Return dynamic provider/model in responses.
- **T-06** (COMPLETED): Added `provider` and `modelId` to `TranslateOptions` and `SuggestRequest`. Pass to `buildRequestHeaders()`. Added `model` to `TranslationResult`.

## Remaining Work (Wave 4 — DEFERRED)

- **T-07**: Update EditorView and UserMenu to pass provider/model from settings
- **T-08**: Build AIProviderSection settings UI (replace ApiKeySection)
- **T-09**: Cleanup, .env.example, comprehensive tests

## Git State

- **Branch:** `feat/016-enhanced-translation-prompts`
- **Last commit:** `ea49734` — refactor(skrebe): add provider/model params to client services
- **Files changed:** 22 files, +1030 / -107 lines
- **Tests:** 150 passing (12 test files)

## Resume Command

```
/core:develop @arkhe/specs/016-multi-provider-ai/
```
