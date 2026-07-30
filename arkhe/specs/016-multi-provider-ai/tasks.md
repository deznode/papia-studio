# Multi-Provider AI Integration Tasks

**Spec:** 016-multi-provider-ai
**Total Tasks:** 9
**Estimated Effort:** ~14-20 hours

---

## Wave 1 (Parallel - No Dependencies)

### T-01: Install SDKs and Create Provider Config Registry

**Type**: feature
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/package.json`, `src/lib/ai-providers.ts`, `src/lib/ai-headers.ts`

#### Description

Install `@ai-sdk/anthropic` and `@ai-sdk/openai`. Create `ai-providers.ts` with the `AIProvider` type, `PROVIDER_CONFIGS` registry (name, models, key validation, URLs), and `validateApiKey()`. Create `ai-headers.ts` with `BYOK_HEADER`, `PROVIDER_HEADER`, `MODEL_HEADER` constants. Update `rate-limit-config.ts` to re-export from `ai-headers.ts`.

#### Acceptance Criteria

- [x] `@ai-sdk/anthropic` and `@ai-sdk/openai` installed and resolve
- [x] `AIProvider` type exported: `'google' | 'anthropic' | 'openai'`
- [x] Each provider has: name, defaultModel, models[], keyPattern, keyPlaceholder, keyUrl, hasServerKey
- [x] Google models: gemini-2.0-flash, gemini-2.0-flash-lite, gemini-2.5-pro-preview-06-05
- [x] Anthropic models: claude-sonnet-4-20250514, claude-haiku-4-20250414
- [x] OpenAI models: gpt-4o-mini, gpt-4o, gpt-4.1-nano
- [x] `validateApiKey()` validates key format per provider
- [x] Header constants defined: `x-ai-provider`, `x-ai-model`, `x-user-api-key`
- [x] `BYOK_HEADER` re-exported from `rate-limit-config.ts` for backward compat

#### Technical Notes

Key validation patterns: Google `^AIza[\w-]{35}$`, Anthropic `^sk-ant-[A-Za-z0-9_-]{20,}$`, OpenAI `^sk-[A-Za-z0-9_-]{20,}$`. Use prefix + min-length for resilience to format changes.

---

### T-02: Add Provider/Model Settings to AppSettings

**Type**: feature
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `src/lib/settings/types.ts`, `src/lib/settings/defaults.ts`, `src/context/SettingsContext.tsx`

#### Description

Add `aiProvider` and `aiModel` fields to `AppSettings` type and `STORAGE_KEYS`. Add defaults (`google`, `gemini-2.0-flash`). Add `setAIProvider` and `setAIModel` setters to `SettingsContext`. When `setAIProvider` is called, auto-reset `aiModel` to the new provider's default.

#### Acceptance Criteria

- [x] `aiProvider: AIProvider` and `aiModel: string` in `AppSettings`
- [x] Storage keys: `skrebe-ai-provider`, `skrebe-ai-model`
- [x] Defaults: `google`, `gemini-2.0-flash`
- [x] `setAIProvider` resets `aiModel` to provider's default
- [x] Settings persist across sessions (localStorage)
- [x] Existing users get default values (backward compatible)

#### Technical Notes

Follow the exact pattern of existing setters (e.g., `setDefaultDialect`). The `setAIProvider` callback needs to look up the provider's default model from `PROVIDER_CONFIGS`.

---

## Wave 2 (Depends on Wave 1)

### T-03: Create Provider-Agnostic Model Factory

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `src/lib/model-factory.ts`, `src/lib/google-model.ts` (delete)

#### Description

Create `model-factory.ts` that replaces `google-model.ts`. The `getModel(request)` function reads `x-ai-provider`, `x-ai-model`, and `x-user-api-key` headers to create the correct `LanguageModel` instance. Supports BYOK for all providers, server-key fallback for Google only. Throws `ProviderKeyRequiredError` for non-Google without BYOK. Provides `isAuthError()` for provider-agnostic error detection. Delete `google-model.ts` after migration.

#### Acceptance Criteria

- [x] `getModel(request)` returns `{ model, provider, modelId, byok }` for any provider
- [x] Google without BYOK uses server key (`google()` default)
- [x] Google with BYOK uses `createGoogleGenerativeAI({ apiKey })`
- [x] Anthropic with BYOK uses `createAnthropic({ apiKey })`
- [x] OpenAI with BYOK uses `createOpenAI({ apiKey })`
- [x] Anthropic/OpenAI without BYOK throws `ProviderKeyRequiredError`
- [x] Unknown provider header falls back to Google
- [x] `isAuthError()` detects auth errors from all three providers
- [x] `google-model.ts` deleted, no remaining imports

#### Technical Notes

The return type should use `LanguageModel` from `ai` package (provider-agnostic). The `ProviderKeyRequiredError` should include the provider name in the error message for the UI. Test with mocked provider SDKs.

---

### T-04: Rewrite API Key Store for Multi-Provider

**Type**: refactor
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `src/lib/api-key-store.ts`, `src/lib/api-key-store.test.ts`

#### Description

Rewrite `api-key-store.ts` to support per-provider key storage. Per-provider localStorage keys (`skrebe-api-key-google`, etc.). Legacy migration from `skrebe-gemini-api-key`. New API: `getApiKey(provider)`, `setApiKey(provider, key)`, `removeApiKey(provider)`, `hasApiKey(provider)`, `hasAnyApiKey()`, `removeAllApiKeys()`. Updated `buildRequestHeaders(provider, modelId?)` that injects provider and model headers. Keep deprecated aliases for backward compat.

#### Acceptance Criteria

- [x] Per-provider storage: `skrebe-api-key-google`, `skrebe-api-key-anthropic`, `skrebe-api-key-openai`
- [x] Legacy key `skrebe-gemini-api-key` migrated to `skrebe-api-key-google` on first load
- [x] `buildRequestHeaders(provider, modelId)` sets `x-ai-provider`, `x-ai-model`, `x-user-api-key`
- [x] `removeAllApiKeys()` clears all provider keys
- [x] Deprecated aliases (`getGeminiApiKey`, etc.) still work
- [x] Key validation uses provider-specific patterns via `validateApiKey()`

#### Technical Notes

Legacy migration runs on module load (client-side only), is idempotent. The `buildRequestHeaders` signature changes from `()` to `(provider, modelId?)` — all callers need updating.

---

## Wave 3 (Depends on Wave 2)

### T-05: Update API Routes for Multi-Provider

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-03]
**Wave**: 3
**Files**: `src/app/api/translate/route.ts`, `src/app/api/suggest/route.ts`, `src/app/api/translate/route.test.ts`, `src/app/api/suggest/route.test.ts`

#### Description

Replace `getGoogleModel()` with `getModel()` in both translate and suggest routes. Handle `ProviderKeyRequiredError` (400 response). Use `isAuthError()` with provider-specific error messages. Return dynamic `provider` and `model` in responses. Server key check only for `provider === 'google'`.

#### Acceptance Criteria

- [x] Both routes use `getModel()` from model-factory
- [x] `ProviderKeyRequiredError` returns 400 with user-friendly message
- [x] Auth errors return 401 with provider-specific message
- [x] Response includes actual `provider` and `model` (not hardcoded)
- [x] No provider header defaults to Google (backward compat)
- [x] Rate limiting only applies when `byok === false` (unchanged behavior)

#### Technical Notes

The `generateText()` call itself is unchanged — only the `model` parameter it receives changes. The test mocks need updating from `@ai-sdk/google` to the new `model-factory` module.

---

### T-06: Update Client Services

**Type**: refactor
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 3
**Files**: `src/services/translationService.ts`, `src/services/suggestService.ts`

#### Description

Add `provider?: AIProvider` and `modelId?: string` to `TranslateOptions` and `SuggestRequest`. Pass them to `buildRequestHeaders(provider, modelId)`. Add `model` field to `TranslationResult`.

#### Acceptance Criteria

- [x] `TranslateOptions` accepts `provider` and `modelId`
- [x] `SuggestRequest` accepts `provider` and `modelId`
- [x] `buildRequestHeaders()` called with provider and modelId
- [x] `TranslationResult` includes `model` field from response
- [x] Default behavior unchanged when provider/modelId omitted

#### Technical Notes

The `buildRequestHeaders` signature changed in T-04 from `()` to `(provider, modelId?)`. Services should default to `'google'` if provider is omitted.

---

## Wave 4 (Depends on Wave 3)

### T-07: Update EditorView and UserMenu

**Type**: refactor
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-02, T-05, T-06]
**Wave**: 4
**Files**: `src/components/EditorView.tsx`, `src/components/UserMenu.tsx`

#### Description

EditorView: read `settings.aiProvider` and `settings.aiModel` from context, pass them in translate/suggest options, use `result.model` from API response in ReviewEvent instead of hardcoded `'gemini-2.0-flash'`. UserMenu: replace `hasGeminiApiKey()` with `hasApiKey(settings.aiProvider)`, replace `removeGeminiApiKey()` with `removeAllApiKeys()`.

#### Acceptance Criteria

- [x] EditorView passes `provider` and `modelId` from settings to translate/suggest calls
- [x] ReviewEvent uses dynamic model from API response
- [x] UserMenu QuotaBadge reflects current provider's key status
- [x] Sign-out clears all provider keys
- [x] No hardcoded `'gemini-2.0-flash'` remaining

#### Technical Notes

`EditorView` may need `useSettings()` hook or receive settings via props. Check which approach is used by other components.

---

### T-08: Build AIProviderSection Settings UI

**Type**: feature
**Priority**: P1 (high)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-02, T-04]
**Wave**: 4
**Files**: `src/components/Settings/AIProviderSection.tsx` (new), `src/components/Settings/ApiKeySection.tsx` (delete), `src/components/Settings/SettingsPage.tsx`, `src/components/Settings/index.ts`

#### Description

Create `AIProviderSection.tsx` to replace `ApiKeySection.tsx`. Layout: (1) Provider selector dropdown, (2) Model selector dropdown (updates when provider changes), (3) API key input with per-provider placeholder, validation, and "Get a key" link, (4) Status badge ("Active"/"Demo"/"Required"). Delete `ApiKeySection.tsx`. Update `SettingsPage.tsx` and `index.ts` exports.

#### Acceptance Criteria

- [x] Provider dropdown: Google Gemini, Anthropic Claude, OpenAI GPT
- [x] Model dropdown updates with provider's preset list
- [x] Key input shows correct placeholder per provider
- [x] Key validation rejects invalid formats with error message
- [x] "Get a key" link points to correct provider console
- [x] Badge: "Active" (green) if key set, "Demo" (yellow) for Google without BYOK, "Required" (gray) for others without key
- [x] Google shows "free demo tier" note, others show "API key required"
- [x] Reuses existing SettingsCard, SettingsRow, Input, Button, Badge, Select components
- [x] `ApiKeySection.tsx` deleted

#### Technical Notes

Reuse the existing `ApiKeySection` UI patterns (show/hide key toggle, save/remove buttons). The `Select` component from `EditorSection` can be reused for dropdowns. Read provider configs from `PROVIDER_CONFIGS`.

---

### T-09: Cleanup, Env Config, and Tests

**Type**: task
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-05, T-06, T-07, T-08]
**Wave**: 4
**Files**: `.env.example`, `src/lib/model-factory.test.ts` (new), `src/lib/api-key-store.test.ts`, `src/app/api/translate/route.test.ts`, `src/app/api/suggest/route.test.ts`

#### Description

Update `.env.example` with commented `ANTHROPIC_API_KEY` and `OPENAI_API_KEY`. Write unit tests for model-factory (all 3 providers, BYOK, ProviderKeyRequiredError, isAuthError). Update api-key-store tests for multi-provider (per-provider CRUD, legacy migration, buildRequestHeaders). Update route tests for multi-provider (Anthropic/OpenAI with BYOK, 400 for missing keys, backward compat).

#### Acceptance Criteria

- [x] `.env.example` documents all provider env vars
- [x] model-factory tests: Google server-key, BYOK all 3, ProviderKeyRequiredError, isAuthError
- [x] api-key-store tests: per-provider get/set/remove, migration, buildRequestHeaders
- [x] Route tests: multi-provider BYOK, missing key errors, backward compat
- [x] `pnpm test:web` passes all tests

#### Technical Notes

Mock `@ai-sdk/google`, `@ai-sdk/anthropic`, `@ai-sdk/openai` in model-factory tests. Mock localStorage in api-key-store tests.

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1[Wave 1 - Foundation]
        T-01[T-01: SDK + Provider Config]
        T-02[T-02: Settings Types]
    end

    subgraph Wave2[Wave 2 - Core Infrastructure]
        T-03[T-03: Model Factory]
        T-04[T-04: API Key Store]
    end

    subgraph Wave3[Wave 3 - Integration]
        T-05[T-05: API Routes]
        T-06[T-06: Client Services]
    end

    subgraph Wave4[Wave 4 - UI + Cleanup]
        T-07[T-07: EditorView + UserMenu]
        T-08[T-08: Settings UI]
        T-09[T-09: Cleanup + Tests]
    end

    T-01 --> T-03
    T-01 --> T-04
    T-03 --> T-05
    T-04 --> T-06
    T-02 --> T-07
    T-05 --> T-07
    T-06 --> T-07
    T-02 --> T-08
    T-04 --> T-08
    T-05 --> T-09
    T-06 --> T-09
    T-07 --> T-09
    T-08 --> T-09
```

**Legend:**

- Tasks in same subgraph can run in parallel
- Arrows show blocking dependencies
- Critical path: T-01 → T-03 → T-05 → T-07 → T-09

---

## Summary

| Wave      | Tasks            | Effort      | Dependencies           |
| --------- | ---------------- | ----------- | ---------------------- |
| 1         | T-01, T-02       | S, S        | none                   |
| 2         | T-03, T-04       | M, M        | T-01                   |
| 3         | T-05, T-06       | M, S        | T-03, T-04             |
| 4         | T-07, T-08, T-09 | S, L, M     | T-02, T-04, T-05, T-06 |
| **Total** | **9 tasks**      | **~14-20h** |                        |
