# Translation API Refactor Implementation Plan

**Spec:** 09-translation-api-refactor
**Status:** Architecture Approved
**Created:** 2026-02-04
**Approach:** Option C - Pragmatic

---

## Selected Approach

**Pragmatic API Migration** - Simple API route with `generateText()`, ReviewEvent logging, and clean client integration.

### Rationale

- Meets all requirements (FR-001 through FR-005)
- No UX changes (maintains current behavior)
- Clean migration path from client-side to server-side
- Streaming can be added later if needed
- Minimal implementation complexity

---

## Technical Architecture

```
┌─────────────────────────────────────────────────────────┐
│  Browser (EditorView.tsx)                               │
│  ┌─────────────────────────────────────────────────┐   │
│  │  [AI Translate Button]                          │   │
│  │    ↓                                            │   │
│  │  POST /api/translate { text, variant }          │   │
│  │    ↓                                            │   │
│  │  Receive { translation, provider }              │   │
│  │    ↓                                            │   │
│  │  Update bundle.target.text                      │   │
│  │    ↓                                            │   │
│  │  addReviewEvent({ type: 'generated' })          │   │
│  └─────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
                         │
                         │ HTTPS (no API key exposed)
                         ↓
┌─────────────────────────────────────────────────────────┐
│  Server (Next.js API Route)                             │
│  /app/api/translate/route.ts                            │
│  ┌─────────────────────────────────────────────────┐   │
│  │  import { google } from '@ai-sdk/google'        │   │
│  │  import { generateText } from 'ai'              │   │
│  │                                                 │   │
│  │  export async function POST(req) {              │   │
│  │    const { text, variant } = await req.json()   │   │
│  │    const { text: translation } = await          │   │
│  │      generateText({                             │   │
│  │        model: google('gemini-2.0-flash'),       │   │
│  │        system: SYSTEM_PROMPT(variant),          │   │
│  │        prompt: text,                            │   │
│  │        temperature: 0.3,                        │   │
│  │      })                                         │   │
│  │    return Response.json({ translation })        │   │
│  │  }                                              │   │
│  └─────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
                         │
                         │ GOOGLE_GENERATIVE_AI_API_KEY
                         ↓
┌─────────────────────────────────────────────────────────┐
│  Google Gemini API (gemini-2.0-flash)                   │
└─────────────────────────────────────────────────────────┘
```

---

## Implementation Phases

### Phase 1: Dependencies & API Route

1. Install packages: `ai`, `@ai-sdk/google`
2. Create `/app/api/translate/route.ts`
3. Implement POST handler with `generateText()`
4. Port system prompt from existing service

### Phase 2: Client Integration

5. Create `translationService.ts` with `translateToKriolu()`
6. Update `EditorView.tsx` to use new service
7. Add `onReviewEvent` prop and callback
8. Wire ReviewEvent creation

### Phase 3: Environment & Cleanup

9. Create `.env.example` with `GOOGLE_GENERATIVE_AI_API_KEY`
10. Update `.env.local` with server-side key
11. Remove or deprecate `geminiService.ts`
12. Test end-to-end

---

## Files to Create/Modify

| File                                                     | Action | Purpose                          |
| -------------------------------------------------------- | ------ | -------------------------------- |
| `packages/skrebe-web/src/app/api/translate/route.ts`     | CREATE | Server-side translation endpoint |
| `packages/skrebe-web/src/services/translationService.ts` | CREATE | Client service calling API route |
| `packages/skrebe-web/src/components/EditorView.tsx`      | MODIFY | Add ReviewEvent callback         |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`       | MODIFY | Pass onReviewEvent handler       |
| `packages/skrebe-web/.env.example`                       | CREATE | Document env vars                |
| `packages/skrebe-web/src/services/geminiService.ts`      | DELETE | Removed (no longer needed)       |

---

## API Contract

### POST /api/translate

**Request:**

```typescript
{
  text: string; // Source text to translate
  variant: Variant; // 'Sotavento' | 'Barlavento'
}
```

**Response (200 OK):**

```typescript
{
  translation: string; // Translated text
  provider: string; // 'google' (for future provider switching)
}
```

**Response (400 Bad Request):**

```typescript
{
  error: string; // 'No text provided'
}
```

**Response (500 Internal Server Error):**

```typescript
{
  error: string; // 'Translation failed' | 'API key not configured'
}
```

---

## Environment Variables

| Variable                       | Location    | Purpose                            |
| ------------------------------ | ----------- | ---------------------------------- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Server-only | Gemini API key (AI SDK convention) |

**Note:** Do NOT use `NEXT_PUBLIC_` prefix. Key must stay server-side.

---

## Dependencies

| Package          | Version | Purpose                |
| ---------------- | ------- | ---------------------- |
| `ai`             | ^4.0.0  | Vercel AI SDK core     |
| `@ai-sdk/google` | ^1.0.0  | Google Gemini provider |

---

## Risks & Mitigations

| Risk                           | Impact | Mitigation                                        |
| ------------------------------ | ------ | ------------------------------------------------- |
| API key exposure               | High   | Server-side only, no NEXT*PUBLIC*                 |
| Translation quality regression | Medium | Same system prompt, same model                    |
| Cold start latency             | Low    | Vercel serverless is fast                         |
| Rate limiting                  | Low    | Same as before, server-side enables caching later |

---

## Verification Checklist

- [ ] API route returns valid translation
- [ ] No API key in browser network requests
- [ ] ReviewEvent logged with `type: 'generated'`
- [ ] Variant parameter affects translation
- [ ] Markdown formatting preserved
- [ ] Error states handled gracefully
- [ ] Loading spinner shows during translation
- [ ] Bundle autosave includes generated translation
