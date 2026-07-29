# Multi-Provider AI Integration Component Reuse Matrix

**Spec:** 016-multi-provider-ai
**Analysis Date:** 2026-02-24

---

## Summary

| Decision | Count | Components                                                                                                                                           |
| -------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 10    | rate-limit-config, prompts/\*, rate-limit, api-auth, quota-store, rate-limit-headers, SettingsCard, SettingsPage, translationService, suggestService |
| ENHANCE  | 7     | settings/types, settings/defaults, SettingsContext, translate/route, suggest/route, EditorView, UserMenu                                             |
| CREATE   | 3     | ai-providers (new), model-factory (replaces google-model), api-key-store (full rewrite)                                                              |

---

## REUSE - Use Existing As-Is

### Prompt System (`src/lib/prompts/`)

**Location:** `packages/skrebe-web/src/lib/prompts/` (6 files)
**Current Purpose:** Build system/user prompts for translation and suggestions
**Why Reuse:** Fully provider-agnostic — `generateText({ model, system, prompt })` works identically across all providers

### Rate Limit Infrastructure

**Location:** `src/lib/rate-limit-config.ts`, `src/lib/rate-limit.ts`, `src/lib/api-auth.ts`, `src/lib/rate-limit-headers.ts`, `src/lib/quota-store.ts`
**Why Reuse:** No provider coupling. Rate limiting only applies to server-key usage (Gemini), BYOK always skips it.

### Settings UI Primitives

**Location:** `src/components/Settings/SettingsCard.tsx`, `src/components/Settings/SettingsPage.tsx`
**Why Reuse:** Generic UI components, no AI coupling

### Client Services

**Location:** `src/services/translationService.ts`, `src/services/suggestService.ts`
**Why Reuse:** Nearly provider-agnostic. Only change: `buildRequestHeaders()` signature gains provider parameter.

---

## ENHANCE - Extend Existing

### AppSettings Type

**Location:** `src/lib/settings/types.ts`
**Enhancement:** Add `aiProvider: AIProvider` and `aiModel: string` fields + STORAGE_KEYS entries

### Settings Defaults

**Location:** `src/lib/settings/defaults.ts`
**Enhancement:** Add `aiProvider: 'google'`, `aiModel: 'gemini-2.0-flash'` defaults

### Settings Context

**Location:** `src/context/SettingsContext.tsx`
**Enhancement:** Add `setAIProvider` and `setAIModel` setters following existing pattern

### API Routes (translate + suggest)

**Location:** `src/app/api/translate/route.ts`, `src/app/api/suggest/route.ts`
**Enhancement:** Replace `getGoogleModel()` with `getModel()`, handle `ProviderKeyRequiredError`, dynamic provider/model in response

### EditorView

**Location:** `src/components/EditorView.tsx`
**Enhancement:** Use `result.model` from API response instead of hardcoded `'gemini-2.0-flash'`; pass provider from settings

### UserMenu

**Location:** `src/components/UserMenu.tsx`
**Enhancement:** Replace `hasGeminiApiKey()` → `hasApiKey(settings.aiProvider)`; `removeGeminiApiKey()` → `removeAllApiKeys()`

---

## CREATE - Build New

### Provider Config Registry (`ai-providers.ts`)

**Why New:** No provider metadata exists. Need centralized registry of provider names, model presets, key validation patterns, help URLs.

### Model Factory (`model-factory.ts`)

**Why New:** Replaces `google-model.ts` which is entirely Gemini-specific. Must create `LanguageModel` instances for any provider using `@ai-sdk/google`, `@ai-sdk/anthropic`, `@ai-sdk/openai`.
**Similar Considered:** `google-model.ts` — fundamentally single-provider, not extensible.

### API Key Store (full rewrite of `api-key-store.ts`)

**Why New:** Current store has Gemini-specific storage key, validation, and function names. Need per-provider storage, legacy migration, and provider-aware `buildRequestHeaders()`.

---

## Integration Points

| Existing Component | Integration Type | Notes                                                       |
| ------------------ | ---------------- | ----------------------------------------------------------- |
| `ai-providers.ts`  | Used by          | model-factory, api-key-store, Settings UI, UserMenu         |
| `model-factory.ts` | Called by        | translate/route.ts, suggest/route.ts                        |
| `api-key-store.ts` | Called by        | translationService, suggestService, ApiKeySection, UserMenu |
| `SettingsContext`  | Provides         | aiProvider/aiModel to EditorView, UserMenu                  |
