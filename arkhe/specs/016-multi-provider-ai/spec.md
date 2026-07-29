# Multi-Provider AI Integration Specification

**ID:** 016-multi-provider-ai
**Created:** 2026-02-24
**Status:** Complete

---

## Overview

Replace Gemini-only translation/suggestion system with a provider-agnostic architecture supporting Google Gemini, Anthropic Claude, and OpenAI GPT, with global provider/model selection in Settings and BYOK key management for all providers.

---

## Requirements

### FR-001: Provider Selection

**Description:** Users can select their preferred AI provider from Settings.
**Acceptance Criteria:**

- [x] Settings page has a provider dropdown with: Google Gemini, Anthropic Claude, OpenAI GPT
- [x] Selected provider persists across sessions (localStorage)
- [x] Default provider is Google Gemini (backward compatible)
- [x] Changing provider does not require a page reload

### FR-002: Model Selection

**Description:** Users can select a specific model within their chosen provider from a preset list.
**Acceptance Criteria:**

- [x] Settings page has a model dropdown that updates when provider changes
- [x] Google models: Gemini 2.5 Flash (default), Gemini 2.5 Flash Lite, Gemini 2.5 Pro
- [x] Anthropic models: Claude Sonnet 4.6 (default), Claude Haiku 4.5
- [x] OpenAI models: GPT-4.1 Mini (default), GPT-4.1, GPT-4.1 Nano
- [x] Model selection persists and auto-resets to provider default when switching providers

### FR-003: BYOK Key Management

**Description:** Users can provide their own API keys for any provider via Settings.
**Acceptance Criteria:**

- [x] Settings UI shows a key input section for the currently selected provider
- [x] Key validation uses provider-specific format patterns (prefix check + min length)
- [x] Keys are stored per-provider in localStorage (independent storage)
- [x] Each provider shows a "Get a key" link to the correct console/dashboard
- [x] Dynamic placeholder text per provider (AIza..., sk-ant-..., sk-...)
- [x] Status badge: "Active" (green) if key set, "Demo" (yellow) for Google without BYOK, "Required" (gray) for others without key

### FR-004: Server-Side Key Fallback

**Description:** Google Gemini has a server-side fallback key; other providers require BYOK.
**Acceptance Criteria:**

- [x] Google Gemini works without BYOK (uses `GOOGLE_GENERATIVE_AI_API_KEY` env var)
- [x] Anthropic without BYOK returns a clear error: "Anthropic Claude requires your own API key"
- [x] OpenAI without BYOK returns a clear error: "OpenAI GPT requires your own API key"
- [x] Rate limiting only applies to server-key usage (Gemini without BYOK)

### FR-005: Translation with Any Provider

**Description:** Translation and suggestion API routes work with all three providers.
**Acceptance Criteria:**

- [x] `/api/translate` accepts provider and model via request headers
- [x] `/api/suggest` accepts provider and model via request headers
- [x] Translation output quality is comparable across providers (same prompts work)
- [x] API response includes actual `provider` and `model` used (not hardcoded)
- [x] BYOK auth errors return provider-specific error messages

### FR-006: Backward Compatibility

**Description:** Existing users experience no breaking changes.
**Acceptance Criteria:**

- [x] Users with no settings default to Google Gemini
- [x] Existing Gemini BYOK key in old localStorage key (`skrebe-gemini-api-key`) is migrated
- [x] Requests without provider header default to Google
- [x] Existing ReviewEvent data format is preserved

### FR-007: Sign-Out Cleanup

**Description:** Signing out clears all stored API keys.
**Acceptance Criteria:**

- [x] All provider keys are removed from localStorage on sign-out
- [x] Provider/model settings are preserved (not sensitive data)

---

## Constraints

### Security

- API keys stored in localStorage only, never sent to our servers (passed via request headers to provider APIs)
- Server-side fallback key exists only for Google (`GOOGLE_GENERATIVE_AI_API_KEY`)

### Compatibility

- Existing users must not be broken (default to Google Gemini)
- Legacy localStorage key `skrebe-gemini-api-key` must be migrated on first load
- Deprecated function aliases maintained for backward compatibility

### Dependencies

- `@ai-sdk/google` ^3.0.21 (existing)
- `@ai-sdk/anthropic` (new)
- `@ai-sdk/openai` (new)
- `ai` ^6.0.70 (existing — Vercel AI SDK core)

### UI

- Settings page only (no per-document provider selection)
- Reuse existing `SettingsCard`, `SettingsRow`, `Select`, `Input`, `Button`, `Badge` components
