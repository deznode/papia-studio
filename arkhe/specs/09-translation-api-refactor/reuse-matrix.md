# Reuse Matrix: Translation API Refactor

**Spec:** 09-translation-api-refactor
**Generated:** 2026-02-04

---

## Classification Summary

| Component             | Decision    | Justification                                                                    |
| --------------------- | ----------- | -------------------------------------------------------------------------------- |
| Translation Logic     | **ENHANCE** | Existing system instructions and variant logic are solid. Port to server-side.   |
| API Route             | **CREATE**  | No API routes exist. Create `/app/api/translate/route.ts`.                       |
| Client Integration    | **ENHANCE** | Existing `EditorView.tsx` button logic works, add streaming support.             |
| ReviewEvent Logging   | **ENHANCE** | Helper function exists (`addReviewEvent`), not integrated into translation flow. |
| Package Setup         | **CREATE**  | Install `ai` and `@ai-sdk/google` packages.                                      |
| Environment Variables | **ENHANCE** | Migrate from `NEXT_PUBLIC_GEMINI_API_KEY` to `GOOGLE_GENERATIVE_AI_API_KEY`.     |

---

## Existing Implementations

### 1. Current Translation Service (ENHANCE)

**File:** `packages/skrebe-web/src/services/geminiService.ts`

**What to keep:**

- System instructions for Kriolu translation
- Variant selection (Sotavento/Barlavento)
- Temperature (0.3) and topP (0.95) settings
- Markdown preservation instructions

**What to change:**

- Move from client-side to server-side API route
- Replace `@google/genai` with `@ai-sdk/google`
- Add streaming support

### 2. Translation UI Integration (ENHANCE)

**File:** `packages/skrebe-web/src/components/EditorView.tsx:24-33`

**What to keep:**

- Button click handler pattern
- Loading state management
- `onTargetChange()` callback

**What to add:**

- ReviewEvent logging after translation
- Streaming text updates (optional enhancement)

### 3. ReviewEvent System (REUSE)

**File:** `packages/text-core/src/bundle/types.ts:97-121`
**Helper:** `packages/skrebe-web/src/lib/storage/bundles.ts:101-116`

**Fully reusable:**

- `ReviewEvent` type definition
- `addReviewEvent()` helper function
- Just need to call it with `type: 'generated'`

---

## Integration Points

| Integration Point | Location                                            | Action               |
| ----------------- | --------------------------------------------------- | -------------------- |
| API Route Mount   | `packages/skrebe-web/src/app/api/`                  | CREATE new directory |
| Client Service    | `packages/skrebe-web/src/services/`                 | ENHANCE or deprecate |
| Editor Component  | `packages/skrebe-web/src/components/EditorView.tsx` | ENHANCE              |
| Bundle Operations | `packages/skrebe-web/src/lib/storage/bundles.ts`    | REUSE                |
| Type Definitions  | `packages/text-core/src/bundle/types.ts`            | REUSE                |

---

## Key Files for Implementation

### Essential (Must Modify)

1. `packages/skrebe-web/src/app/api/translate/route.ts` - **CREATE**
2. `packages/skrebe-web/src/services/geminiService.ts` - **ENHANCE/DEPRECATE**
3. `packages/skrebe-web/src/components/EditorView.tsx` - **ENHANCE**
4. `packages/skrebe-web/package.json` - **ENHANCE** (add dependencies)
5. `packages/skrebe-web/.env.example` - **CREATE**

### Reference (Read for Context)

6. `packages/text-core/src/bundle/types.ts` - ReviewEvent types
7. `packages/skrebe-web/src/lib/storage/bundles.ts` - addReviewEvent helper
8. `packages/skrebe-web/src/types.ts` - Variant type
9. `packages/skrebe-web/src/app/editor/[id]/page.tsx` - Bundle state flow
