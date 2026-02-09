# Skrebe MVP Status Review & Next Steps Plan

## Summary

**Key Finding:** The Translate Button (Task 8-9) is **partially implemented** with Gemini only. The original plan called for a provider-agnostic abstraction that was never built.

---

## Translation Button Analysis

### What Exists Today

| Aspect | Current State | Original Plan |
|--------|---------------|---------------|
| **Location** | `packages/skrebe-web/src/services/geminiService.ts` | `packages/skrebe-web/src/lib/llm/` |
| **Language** | TypeScript (client-side) | TypeScript (API route) |
| **Provider** | Google Gemini only | Claude + OpenAI + abstraction |
| **Model** | `gemini-2.0-flash` | Provider-configurable |
| **API Key** | `NEXT_PUBLIC_GEMINI_API_KEY` (client-exposed) | Server-side env vars |
| **UI Button** | ✅ Integrated in `EditorView.tsx` | Same |
| **Loading State** | ✅ Spinner + "Translating..." | Same |
| **ReviewEvent** | ❌ Not created on translate | ✅ Required |
| **Error Handling** | Returns error string | Toast notification |

### Current Implementation Details

```typescript
// geminiService.ts - Current approach
export const getKrioluTranslation = async (text: string, variant: Variant) => {
  const client = new GoogleGenAI({ apiKey: process.env.NEXT_PUBLIC_GEMINI_API_KEY });
  const response = await client.models.generateContent({
    model: "gemini-2.0-flash",
    contents: text,
    config: {
      systemInstruction: "You are a professional translator...",
      temperature: 0.3,
      topP: 0.95,
    },
  });
  return response.text;
};
```

### Issues with Current Implementation

1. **No Provider Abstraction**: Hardcoded to Gemini; can't switch to Claude/OpenAI
2. **Client-Side API Key**: `NEXT_PUBLIC_*` exposes key in browser (security concern)
3. **No ReviewEvent**: Translation doesn't create audit trail entry
4. **No Error Toast**: Errors return as text, not proper UI notification
5. **No Retry Logic**: Single attempt, no backoff
6. **No Rate Limiting**: Could hit API limits without protection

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
> - TM (fuzzy match suggestions)
> - RAG (reference-backed)
> - fine-tuned model

### Glossary Enforcement (Separate from Translation)

The glossary is enforced **post-translation** via the Checks Pipeline, not during generation:
- `glossary_check`: must/avoid matches and misses
- Runs after translation produces initial draft
- Highlights violations for user to fix manually or via suggestions

### Current Prompt (geminiService.ts)

```
You are a professional translator specializing in Cape Verdean Kriolu (Kabverdianu).
Translate the provided English/Portuguese text into ${variant} Kriolu.
Follow the ALUPEC orthography standards where applicable.
Maintain the markdown formatting of the original text.
Only provide the translation, no extra commentary.
```

**Assessment**: This prompt is reasonable for MVP but could be enhanced with:
- Examples of correct ALUPEC spellings
- Explicit glossary terms to use/avoid (if small set)
- Few-shot examples of good translations

### Recommended Architecture (per execution plan)

```
packages/skrebe-web/src/
├── lib/
│   └── llm/
│       ├── types.ts          # TranslationProvider interface
│       ├── gemini.ts         # Gemini adapter (move existing code)
│       ├── claude.ts         # Claude adapter (new)
│       ├── openai.ts         # OpenAI adapter (new)
│       └── index.ts          # Factory/provider selection
└── app/
    └── api/
        └── translate/
            └── route.ts      # Server-side proxy (hides API keys)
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

### Phase 2: Intelligence 🟡 PARTIALLY COMPLETE

| Feature | Status | Notes |
|---------|--------|-------|
| Translate Button | ✅ **DONE** | `geminiService.ts` + UI in `EditorView.tsx` |
| Suggestions Interface | 🟡 **PARTIAL** | Tooltip exists with "Apply fix" button, but full inline popover not built |
| Review Log | 🟡 **SCHEMA ONLY** | `ReviewEvent[]` in bundle schema, no UI/event capture |
| Annotation Display | ✅ **DONE** | Highlights render in CodeMirror via lint-decorations.ts |

---

## Documentation Sync Issues

The following need documentation updates:

1. **`next-steps.md`**: Mark Phase 2 "Translate button" as complete
2. **`execution-plan.md`**: Add note that Tasks 8-9 are complete (Gemini implementation)
3. **`execution-plan.md` Task 8**: Note that provider abstraction (Claude/OpenAI) was not implemented; Gemini is the sole provider

---

## Recommended Next Feature: **Suggestions Interface Enhancement**

### Why This Feature?

1. **MVP Acceptance Criterion F8**: "Apply suggestion, text updates, highlight clears" - partially works but not polished
2. **Unlocks Review Log**: Applying fixes should create `ReviewEvent` entries
3. **Foundation exists**: `AnnotationTooltip.tsx` has "Apply fix" button wired up

### Current State

- **Tooltip shows**: severity, rule name, message, suggestion text
- **"Apply fix" button**: exists but needs to be wired through CodeMirror transactions
- **Missing**: Multiple candidates (2-3 alternatives per span), inline popover (not just hover tooltip)

### Scope Options

**Option A: Polish Existing (Small)**
- Wire "Apply fix" button to actually update editor text
- Create `ReviewEvent` on apply
- Update tooltip styling
- ~4-6 hours

**Option B: Full Inline Popover (Medium)**
- Replace hover tooltip with click-triggered inline popover
- Show 2-3 alternative suggestions per issue
- Accept/reject buttons with keyboard shortcuts
- Create `ReviewEvent` on each action
- ~2-3 days

**Option C: Review Log Priority (Alternative)**
- Build Review Log UI first
- Track all edit events (generate, edit, accept, reject)
- Enable future training data collection
- ~2-3 days

---

## Other Pending Work

### Should Update Documentation
- [ ] Mark Translate Button as complete in `next-steps.md`
- [ ] Add `.env.example` with `NEXT_PUBLIC_GEMINI_API_KEY` placeholder
- [ ] Update README with Gemini API setup instructions

### Future Phases (Not MVP)
- Provider abstraction (Claude/OpenAI adapters) - deferred
- Cloud ASR deployment (Modal) - Phase 2 of Papia ASR
- Segment approval workflow - Phase 3

---

## Files to Modify (for Suggestions Enhancement)

| File | Purpose |
|------|---------|
| `packages/skrebe-web/src/components/AnnotationTooltip.tsx` | Apply fix logic |
| `packages/skrebe-web/src/lib/editor/lint-decorations.ts` | Wire onApplyFix callback |
| `packages/skrebe-web/src/components/Editor.tsx` | Handle fix application |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx` | Create ReviewEvent |
| `packages/text-core/src/bundle/types.ts` | Verify ReviewEvent type |

---

## Recommended Next Step: Refactor Translation to Best Practices

### Phase 1: Server-Side API Route (Secure Key Handling)

**Goal**: Move API key to server-side, add proper error handling

**Files to create/modify**:
- `packages/skrebe-web/src/app/api/translate/route.ts` (new)
- `packages/skrebe-web/src/services/geminiService.ts` → refactor to call API route
- `.env.local` → use `GEMINI_API_KEY` (not `NEXT_PUBLIC_`)

**Why**: API keys should never be in client-side code. Next.js API routes run server-side.

### Phase 2: Provider Abstraction (Optional but Recommended)

**Goal**: Enable switching between Gemini, Claude, OpenAI

**Files to create**:
- `packages/skrebe-web/src/lib/llm/types.ts` - `TranslationProvider` interface
- `packages/skrebe-web/src/lib/llm/gemini.ts` - Gemini adapter
- `packages/skrebe-web/src/lib/llm/claude.ts` - Claude adapter (future)
- `packages/skrebe-web/src/lib/llm/openai.ts` - OpenAI adapter (future)

**Why**: Enables A/B testing providers, fallback if one fails, user preference.

### Phase 3: ReviewEvent Integration

**Goal**: Create audit trail when translation is generated

**Files to modify**:
- `packages/skrebe-web/src/components/EditorView.tsx` - Add ReviewEvent creation
- `packages/skrebe-web/src/app/editor/[id]/page.tsx` - Pass createReviewEvent handler

**Why**: MVP requirement F9 requires all generate/edit/accept events to be logged.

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

| Pros | Cons |
|------|------|
| **Same codebase** - No separate server to deploy | Limited ML capabilities |
| **Vercel deployment** - Automatic serverless scaling | No LangChain/vector DB |
| **Vercel AI SDK** - Streaming, middleware, provider switching | Cold start on serverless |
| **Bundle integration** - Direct access to types/schema | |
| **Provider abstraction built-in** - AI SDK supports multiple providers | |

### Option 2: Python (FastAPI)

| Pros | Cons |
|------|------|
| **ML ecosystem** - LangChain, transformers, embeddings | **Extra deployment** - Separate service |
| **RAG-ready** - Vector DB, reranking, hybrid retrieval | **Latency** - Extra network hop |
| **Existing server** - `packages/inference` for ASR | **Type mismatch** - Bundle types in TS |
| **GPU access** - Local models, fine-tuning | **Complexity** - Two codebases |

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
MVP (Now):
Next.js Frontend → Next.js API Route → Gemini API
                   (Vercel AI SDK)

Post-MVP (RAG):
Next.js Frontend → Next.js API Route → FastAPI Python → Gemini + Vector DB
                   (thin proxy)         (LangChain RAG)

Post-MVP (Local Models):
Next.js Frontend → FastAPI Python → Local Whisper/LLaMA + Vector DB
                   (replaces API routes for ML-heavy tasks)
```

---

## Recommended Approach: Option B (Best Practice)

Based on the roadmap analysis, the recommended approach is **Option B (TypeScript)**:

1. **Move API call to server-side** (security fix)
2. **Add ReviewEvent logging** (meets MVP criteria F9)
3. **Keep Gemini as sole provider** (works, don't over-engineer)
4. **Defer RAG/dictionary context** (not MVP scope)

### Implementation Steps

#### Step 1: Install Vercel AI SDK (Provider Abstraction)

```bash
cd packages/skrebe-web
pnpm add ai @ai-sdk/google
# Future: pnpm add @ai-sdk/anthropic @ai-sdk/openai
```

**Why AI SDK**: Provides provider abstraction, streaming, and middleware support out of the box.

#### Step 2: Create API Route (Server-Side with AI SDK)

**File**: `packages/skrebe-web/src/app/api/translate/route.ts`

```typescript
import { google } from '@ai-sdk/google';
import { generateText } from 'ai';
import { NextRequest, NextResponse } from 'next/server';

const SYSTEM_PROMPT = (variant: string) => `You are a professional translator specializing in Cape Verdean Kriolu (Kabverdianu).
Translate the provided English/Portuguese text into ${variant} Kriolu.
Follow the ALUPEC orthography standards where applicable.
Maintain the markdown formatting of the original text.
Only provide the translation, no extra commentary.`;

export async function POST(req: NextRequest) {
  const { text, variant = 'Sotavento' } = await req.json();

  if (!text?.trim()) {
    return NextResponse.json({ error: 'No text provided' }, { status: 400 });
  }

  try {
    const { text: translation } = await generateText({
      model: google('gemini-2.0-flash'),  // Swap provider here
      system: SYSTEM_PROMPT(variant),
      prompt: text,
      temperature: 0.3,
    });

    return NextResponse.json({ translation, provider: 'google' });
  } catch (error) {
    console.error('Translation error:', error);
    return NextResponse.json({ error: 'Translation failed' }, { status: 500 });
  }
}
```

**Extensibility**: To switch providers, change one line:
```typescript
// model: google('gemini-2.0-flash'),
model: anthropic('claude-3-5-sonnet'),  // or
model: openai('gpt-4o'),
```

#### Step 3: Refactor Client Service

**File**: `packages/skrebe-web/src/services/translationService.ts` (renamed from geminiService.ts)

```typescript
import { Variant } from '../types';

export interface TranslationResult {
  translation: string;
  provider: string;
}

export const translateToKriolu = async (
  text: string,
  variant: Variant = 'Sotavento'
): Promise<TranslationResult> => {
  if (!text.trim()) {
    return { translation: '', provider: 'none' };
  }

  const res = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, variant }),
  });

  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || 'Translation failed');
  }

  return res.json();
};

// Legacy alias for backward compatibility
export const getKrioluTranslation = async (text: string, variant: Variant) => {
  const result = await translateToKriolu(text, variant);
  return result.translation;
};
```

#### Step 3: Add ReviewEvent on Translate

**File**: `packages/skrebe-web/src/components/EditorView.tsx`

After successful translation, create a ReviewEvent:

```typescript
const handleAutoTranslate = async () => {
  setIsTranslating(true);
  try {
    const translation = await getKrioluTranslation(bundle.source.text, variant);
    onTargetChange(translation);

    // Create ReviewEvent
    const event: ReviewEvent = {
      ts: new Date().toISOString(),
      event: 'translate',
      payload: { before: bundle.target.text, after: translation }
    };
    onReviewEvent?.(event); // New prop
  } finally {
    setIsTranslating(false);
  }
};
```

#### Step 4: Update Environment Variables

**File**: `.env.local`

```
# Server-side only (NOT exposed to browser)
GEMINI_API_KEY=your-api-key-here

# Remove or comment out:
# NEXT_PUBLIC_GEMINI_API_KEY=...
```

### Files to Modify

| File | Change |
|------|--------|
| `packages/skrebe-web/package.json` | Add `ai` and `@ai-sdk/google` dependencies |
| `packages/skrebe-web/src/app/api/translate/route.ts` | **NEW** - Server route with AI SDK |
| `packages/skrebe-web/src/services/translationService.ts` | **NEW** - Renamed from geminiService.ts |
| `packages/skrebe-web/src/services/geminiService.ts` | **DELETE** or keep as re-export |
| `packages/skrebe-web/src/components/EditorView.tsx` | Add ReviewEvent creation |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx` | Pass onReviewEvent handler |
| `packages/skrebe-web/.env.example` | **NEW** - Document required env vars |

### Environment Variables

**File**: `packages/skrebe-web/.env.local`

```bash
# Google Gemini (AI SDK uses this automatically)
GOOGLE_GENERATIVE_AI_API_KEY=your-gemini-api-key

# Future providers (uncomment when needed):
# ANTHROPIC_API_KEY=your-anthropic-api-key
# OPENAI_API_KEY=your-openai-api-key
```

**Note**: The Vercel AI SDK auto-discovers these env vars by convention.

---

## Verification Steps

1. **Install dependencies**: `cd packages/skrebe-web && pnpm add ai @ai-sdk/google`
2. **Set environment variable**: `GOOGLE_GENERATIVE_AI_API_KEY` in `.env.local`
3. **Start dev server**: `pnpm dev:web`
4. **Test translation**:
   - Create or open a bundle
   - Paste English text in source pane
   - Click "AI Translate" button
   - Verify Kriolu translation appears in target pane
5. **Verify API key is hidden**: Check browser Network tab - request goes to `/api/translate`, not directly to Google
6. **Verify ReviewEvent**: After translation, export bundle and check `review_log` array contains `translate` event
7. **Test provider info**: Response should include `provider: 'google'` for future provider switching

## Not In Scope (Deferred to Post-MVP)

- RAG with dictionary/glossary context during translation
- Adding Claude/OpenAI adapters (architecture supports it, just not implementing now)
- Streaming translation responses
- Translation memory lookup
- Prompt versioning/A-B testing
- Python FastAPI backend (only needed when RAG is implemented)

---

## Summary

**What we're doing:**
1. Refactoring translation to use Vercel AI SDK (industry best practice)
2. Moving API key to server-side (security fix)
3. Adding ReviewEvent logging (MVP requirement)
4. Creating extensible architecture for future provider switching and RAG

**Why TypeScript over Python for MVP:**
- Simple LLM call doesn't need Python ML ecosystem
- Vercel AI SDK provides provider abstraction out of the box
- Same codebase, simpler deployment
- Python FastAPI can be added later specifically for RAG pipeline

**Architecture is future-proof because:**
- Provider switching is one-line change via AI SDK
- RAG middleware pattern is built into AI SDK
- Python FastAPI can be added as a separate service when needed
- Types stay in `@papia/text-core`, shared across both languages
