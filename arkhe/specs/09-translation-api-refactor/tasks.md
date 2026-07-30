# Translation API Refactor - Task Breakdown

**Spec:** 09-translation-api-refactor
**Total Tasks:** 7
**Estimated Effort:** ~6-8 hours

---

## Dependency Graph

```mermaid
graph TD
    subgraph Wave1[Wave 1 - Foundation]
        T01[T-01: Install dependencies]
        T02[T-02: Create API route]
    end

    subgraph Wave2[Wave 2 - Integration]
        T03[T-03: Create translation service]
        T04[T-04: Update EditorView]
        T05[T-05: Update editor page]
    end

    subgraph Wave3[Wave 3 - Cleanup]
        T06[T-06: Create env files]
        T07[T-07: Deprecate old service]
    end

    T01 --> T02
    T02 --> T03
    T03 --> T04
    T04 --> T05
    T05 --> T06
    T05 --> T07
```

---

## Summary Table

| ID   | Task                        | Type     | Priority | Effort | Wave | Dependencies |
| ---- | --------------------------- | -------- | -------- | ------ | ---- | ------------ |
| T-01 | Install dependencies        | task     | P1       | S      | 1    | none         |
| T-02 | Create API route            | feature  | P1       | M      | 1    | T-01         |
| T-03 | Create translation service  | feature  | P1       | S      | 2    | T-02         |
| T-04 | Update EditorView component | refactor | P1       | M      | 2    | T-03         |
| T-05 | Update editor page          | refactor | P1       | M      | 2    | T-04         |
| T-06 | Create environment files    | task     | P2       | S      | 3    | T-05         |
| T-07 | Deprecate old service       | task     | P2       | S      | 3    | T-05         |

---

## Wave 1: Foundation

### T-01: Install dependencies

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/package.json`

#### Description

Install Vercel AI SDK packages required for translation API.

#### Acceptance Criteria

- [x] `ai` package installed
- [x] `@ai-sdk/google` package installed
- [x] `pnpm install` completes without errors
- [x] TypeScript types available for imports

#### Technical Notes

```bash
cd packages/skrebe-web
pnpm add ai @ai-sdk/google
```

---

### T-02: Create API route

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-01
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/api/translate/route.ts`

#### Description

Create Next.js API route for server-side translation using Vercel AI SDK.

#### Acceptance Criteria

- [x] POST endpoint at `/api/translate`
- [x] Accepts `{ text: string, variant: Variant }`
- [x] Returns `{ translation: string, provider: string }`
- [x] Uses `generateText()` from AI SDK
- [x] Uses `google('gemini-2.0-flash')` model
- [x] System prompt includes ALUPEC orthography instructions
- [x] Temperature set to 0.3
- [x] Error handling for missing text and API failures

#### Technical Notes

Port system prompt from existing `geminiService.ts`:

```typescript
const SYSTEM_PROMPT = (
  variant: string
) => `You are a professional translator specializing in Cape Verdean Kriolu (Kabverdianu).
Translate the provided English/Portuguese text into ${variant} Kriolu.
Follow the ALUPEC orthography standards where applicable.
Maintain the markdown formatting of the original text.
Only provide the translation, no extra commentary.`;
```

---

## Wave 2: Integration

### T-03: Create translation service

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: T-02
**Wave**: 2
**Files**: `packages/skrebe-web/src/services/translationService.ts`

#### Description

Create client-side service that calls the new API route.

#### Acceptance Criteria

- [x] `translateToKriolu()` function exported
- [x] Makes POST to `/api/translate`
- [x] Returns `{ translation: string, provider: string }`
- [x] Handles errors gracefully
- [x] `getKrioluTranslation()` alias for backward compatibility

#### Technical Notes

```typescript
export interface TranslationResult {
  translation: string;
  provider: string;
}

export const translateToKriolu = async (
  text: string,
  variant: Variant = 'Sotavento'
): Promise<TranslationResult>
```

---

### T-04: Update EditorView component

**Type**: refactor
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-03
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/EditorView.tsx`

#### Description

Update EditorView to use new translation service and add ReviewEvent callback.

#### Acceptance Criteria

- [x] Uses `translateToKriolu()` from new service
- [x] Accepts `onReviewEvent` prop
- [x] Calls `onReviewEvent` after successful translation
- [x] Maintains existing loading state behavior
- [x] Error handling shows appropriate messages

#### Technical Notes

Add new prop:

```typescript
interface EditorViewProps {
  // ...existing props
  onReviewEvent?: (event: Omit<ReviewEvent, "id" | "timestamp">) => void;
}
```

After translation:

```typescript
onReviewEvent?.({
  type: "generated",
  data: {
    model: "gemini-2.0-flash",
    variant: variant,
    provider: result.provider,
  },
});
```

---

### T-05: Update editor page

**Type**: refactor
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-04
**Wave**: 2
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

#### Description

Update editor page to pass `onReviewEvent` handler to EditorView.

#### Acceptance Criteria

- [x] Creates handler that calls `addReviewEvent()`
- [x] Passes handler to `EditorView` component
- [x] Bundle updates saved with new ReviewEvent
- [x] ReviewEvent appears in exported bundle

#### Technical Notes

Import and use `addReviewEvent` from bundles.ts:

```typescript
const handleReviewEvent = (event: Omit<ReviewEvent, "id" | "timestamp">) => {
  const updatedBundle = addReviewEvent(bundle, event);
  setBundle(updatedBundle);
};
```

---

## Wave 3: Cleanup

### T-06: Create environment files

**Type**: task
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Dependencies**: T-05
**Wave**: 3
**Files**: `packages/skrebe-web/.env.example`

#### Description

Create environment variable documentation.

#### Acceptance Criteria

- [x] `.env.example` created with `GOOGLE_GENERATIVE_AI_API_KEY`
- [x] Comments explain usage
- [x] No `NEXT_PUBLIC_` prefix documented

#### Technical Notes

```bash
# Google Gemini API Key (server-side only)
# Get from: https://aistudio.google.com/apikey
GOOGLE_GENERATIVE_AI_API_KEY=your-api-key-here
```

---

### T-07: Remove old service

**Type**: task
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Dependencies**: T-05
**Wave**: 3
**Files**: `packages/skrebe-web/src/services/geminiService.ts`

#### Description

Remove old client-side translation service and unused dependencies.

#### Acceptance Criteria

- [x] `geminiService.ts` file deleted
- [x] `@google/genai` package removed
- [x] No remaining imports of old service

#### Technical Notes

```typescript
/**
 * @deprecated Use `translateToKriolu` from `./translationService` instead.
 * This service will be removed in a future version.
 */
export const getKrioluTranslation = ...
```

---

## Next Steps (After Implementation)

- [ ] Add unit tests for `translationService.ts`
- [ ] Add integration test for `/api/translate` endpoint
- [ ] Monitor translation quality after migration
- [ ] Consider adding streaming support in future
