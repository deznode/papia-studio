# Translation API Refactor Specification

**Spec ID:** 09-translation-api-refactor
**Status:** Complete
**Created:** 2026-02-04
**Completed:** 2026-02-04

---

## Summary

Refactor Skrebe translation system to use Vercel AI SDK with server-side API route. This improves security (API key not exposed), enables streaming UX, and provides provider abstraction for future model switching.

---

## Functional Requirements

### FR-001: Server-Side Translation API

**Description:** Create Next.js API route that handles translation requests server-side
**Acceptance Criteria:**

- [x] API route exists at `/api/translate`
- [x] Accepts POST with `{ text: string, variant: Variant }`
- [x] Returns translation response
- [x] API key never exposed to browser (no `NEXT_PUBLIC_` prefix)

### FR-002: Vercel AI SDK Integration

**Description:** Use Vercel AI SDK with Google provider for translation
**Acceptance Criteria:**

- [x] Uses `@ai-sdk/google` provider
- [x] Model: `gemini-2.0-flash`
- [x] System prompt includes ALUPEC orthography instructions
- [x] Supports Sotavento and Barlavento variants
- [x] Temperature: 0.3 (consistent with current implementation)

### FR-003: ReviewEvent Logging

**Description:** Log translation events for audit trail and future training data
**Acceptance Criteria:**

- [x] Creates ReviewEvent with `type: 'generated'` after translation
- [x] Event data includes: model, variant, provider
- [x] Uses existing `addReviewEvent()` helper function
- [x] Event appears in bundle's `reviewLog` array

### FR-004: Client Integration

**Description:** Update EditorView to use new server-side API
**Acceptance Criteria:**

- [x] Calls `/api/translate` instead of direct Gemini API
- [x] Maintains existing loading spinner and "Translating..." state
- [x] Calls `onReviewEvent` callback after successful translation
- [x] Error handling shows appropriate messages

### FR-005: Environment Variable Migration

**Description:** Secure API key configuration
**Acceptance Criteria:**

- [x] Uses `GOOGLE_GENERATIVE_AI_API_KEY` env var (AI SDK convention)
- [x] `.env.example` documents required variables
- [x] No `NEXT_PUBLIC_` prefixed API keys in use
- [x] Works with Vercel deployment (env vars in dashboard)

---

## Constraints

| Constraint                 | Description                                                        |
| -------------------------- | ------------------------------------------------------------------ |
| **Security**               | API key must not be exposed in client-side JavaScript bundle       |
| **Backward Compatibility** | Translation quality and behavior must match current implementation |
| **No UI Changes**          | Button appearance, loading states, and user flow remain unchanged  |
| **Package Budget**         | Only add `ai` and `@ai-sdk/google` packages                        |

---

## Out of Scope

- Streaming UI updates (future enhancement)
- Multiple provider support (Claude, OpenAI) - architecture supports it, not implementing
- RAG/glossary context injection (post-MVP)
- Translation caching

---

## Dependencies

| Dependency       | Version | Purpose                |
| ---------------- | ------- | ---------------------- |
| `ai`             | latest  | Vercel AI SDK core     |
| `@ai-sdk/google` | latest  | Google Gemini provider |

---

## Technical Context

**Current Implementation:**

- `packages/skrebe-web/src/services/geminiService.ts` - Client-side translation
- `packages/skrebe-web/src/components/EditorView.tsx` - UI integration

**Reusable Components:**

- `packages/text-core/src/bundle/types.ts` - ReviewEvent type
- `packages/skrebe-web/src/lib/storage/bundles.ts` - addReviewEvent helper
