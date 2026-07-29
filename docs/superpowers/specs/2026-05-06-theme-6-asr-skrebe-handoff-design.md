# Theme 6: ASR → Skrebe Handoff — Design

**Date:** 2026-05-06
**Status:** Approved (brainstorming complete; ready for implementation plan)
**Source backlog:** [`docs/papia-asr/10-product/backlog.md#theme-6-asr-skrebe-handoff`](../../papia-asr/10-product/backlog.md#theme-6-asr-skrebe-handoff)
**Sized in:** [`arkhe/roadmap/next-actions.md`](../../../arkhe/roadmap/next-actions.md) (~3–5h, 2026-05-05)

---

## Context

Today the `/papia` ASR route and the `/editor/[id]` Skrebe route are disconnected. After a successful transcription, the user can copy the text or download the audio, but the only way to bring the transcript into the editor is manual paste. This contradicts the original "separate products, shared platform" vision (`docs/skrebe/90-archive/merger-v0.md`) and makes ASR feel like a side-tool rather than the front of a speak-then-edit workflow.

The fix is small. Spec 029 (P0.5) made `.papia.json` v0.3 bundles support optional `source`/`target` sides — a target-only Kriolu bundle is already valid. Spec 036 wired project-root glossary precedence into the editor at render time, so a freshly-created bundle inherits the project glossary automatically. The plumbing is in place; we just need a button.

**Outcome:** One click on the TranscriptPanel creates a target-only `.papia.json` bundle from the transcript, navigates to `/editor/[id]`, and lets the user polish in the existing Skrebe editor.

**Non-goals:** Audio attach (bundle schema has no audio field today), cloud Modal endpoint (separate ASR-2/3 work), source-side population, multi-transcript merge, provenance-aware UI chrome.

---

## Architecture

```
TranscriptPanel  ──onOpenInEditor()─►  RecordingInterface  ──┐
                                                              │
                                       buildTranscriptBundleInput() ◄─┤
                                                              │
                                       adapter.create(...) ◄──┤
                                                              │
                                       router.push("/editor/[id]")
```

One pure helper, one new prop on `TranscriptPanel`, one new handler in `RecordingInterface`, and a one-line provenance pass-through in both storage adapters. No new dependencies.

---

## Components

### 1. New helper: `packages/skrebe-web/src/lib/papia/transcript-to-bundle.ts`

Pure function. No IO, no React. Trivial to unit-test.

```ts
import type { CreateBundleInput } from "../storage/adapter";

const TITLE_MAX = 60;
const MIN_TRANSCRIPT_FOR_TITLE = 10;

export function buildTranscriptBundleInput(
  transcript: string,
  now: Date = new Date()
): CreateBundleInput {
  const trimmed = transcript.trim();
  const title =
    trimmed.length < MIN_TRANSCRIPT_FOR_TITLE
      ? `Transcript ${formatHHMM(now)}`
      : truncate(trimmed, TITLE_MAX);
  return { target: trimmed, title, provenance: "asr" };
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max - 1).trimEnd() + "…";
}

function formatHHMM(d: Date): string {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}
```

**Title strategy:** First ~60 chars of trimmed transcript with ellipsis on overflow. Falls back to `Transcript HH:MM` only when transcript is `< 10` chars (e.g. accidental "sin" recording). The sidebar stays uniform with manually-created bundles; provenance lives on `meta.source`, not in the title.

### 2. Storage adapter contract change

**File:** `packages/skrebe-web/src/lib/storage/adapter.ts`

```diff
 export interface CreateBundleInput {
   source?: string;
   target?: string;
   title?: string;
+  provenance?: "asr"; // narrow union; widen if more provenance kinds emerge
 }
```

### 3. IDB adapter pass-through

**File:** `packages/skrebe-web/src/lib/storage/idb-adapter.ts`

In the `create()` method's `meta` block:

```diff
   meta: {
     id: bundleId,
     title,
     createdAt: now,
     updatedAt: now,
     ...(hasSource && { sourceLanguage: LANGUAGE.ENGLISH }),
     ...(hasTarget && { targetLanguage: LANGUAGE.KRIOLU }),
+    ...(input.provenance && { source: input.provenance }),
     dialect_preference: "general",
   },
```

### 4. FS adapter pass-through (mirror)

**File:** `packages/skrebe-web/src/lib/storage/fs-adapter.ts`

Same one-line addition. Sidecar round-trip already works because `meta.source` is part of `BundleMeta` (sidecar schema includes the full `meta` object).

### 5. TranscriptPanel button

**File:** `packages/skrebe-web/src/components/papia/TranscriptPanel.tsx`

Add an optional `onOpenInEditor` prop and render a primary-styled button at the front of the action row (Option A from visual brainstorm):

```diff
 interface TranscriptPanelProps {
   transcript: string | null;
   audioBlob: Blob | null;
   onTryAgain: () => void;
+  onOpenInEditor?: () => void;
   isEmpty?: boolean;
   className?: string;
 }
```

```tsx
{
  onOpenInEditor && transcript && (
    <button
      type="button"
      onClick={onOpenInEditor}
      className="bg-primary text-primary-foreground hover:bg-primary-hover px-4 py-2 rounded-md font-medium"
    >
      Open in Editor
    </button>
  );
}
{
  /* existing Copy / Download Audio / Try Again unchanged */
}
```

The prop is optional so the component remains usable in tests / future contexts without forcing a router and adapter into scope.

### 6. RecordingInterface handler

**File:** `packages/skrebe-web/src/components/papia/RecordingInterface.tsx`

```tsx
const adapter = useStorageAdapter();
const router = useRouter();
const [isOpening, setIsOpening] = useState(false);

const handleOpenInEditor = useCallback(async () => {
  if (!transcript?.text || isOpening) return;
  setIsOpening(true);
  try {
    const input = buildTranscriptBundleInput(transcript.text);
    const bundle = await adapter.create(input);
    router.push(`/editor/${bundle.meta.id}`);
  } catch (err) {
    toast.error("Couldn't create bundle. Try again.");
    setIsOpening(false);
  }
}, [adapter, router, transcript?.text, isOpening]);
```

Pass `onOpenInEditor={handleOpenInEditor}` to `TranscriptPanel`. Disable the button while `isOpening` is true to prevent duplicate bundles. Don't reset `isOpening` on success — the route is already changing.

---

## Data flow

1. User finishes recording → `useTranscribe()` resolves → `transcript` is non-null in `RecordingInterface`.
2. `TranscriptPanel` renders the action row with the new primary button.
3. User clicks → `handleOpenInEditor` fires.
4. `buildTranscriptBundleInput(transcript.text)` returns `{ target, title, provenance: "asr" }`.
5. `adapter.create(input)` writes to IndexedDB (or FS-mode sidecar) and returns the new `DocumentBundle` with a fresh nanoid `meta.id`.
6. `router.push("/editor/" + bundle.meta.id)` navigates.
7. Editor mounts: `useProjectConfig()` resolves project glossary at render time (spec 036 W5 behavior); `useEffectiveGlossary` falls back to bundle's empty `glossary: []` if no project file.
8. User polishes the Kriolu target in the existing single-pane editor. Audio is gone.

---

## Error handling

| Scenario                                                      | Behavior                                                                                                                                                                                                              |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Transcript empty/whitespace-only                              | Button hidden via render guard (`onOpenInEditor && transcript`). The handler also bails on `!transcript?.text`, so a whitespace-only transcript (unlikely from `useTranscribe`) is a no-op even if the guard matches. |
| `adapter.create()` rejects (IDB quota, FS permission revoked) | Toast: "Couldn't create bundle. Try again." User stays on `/papia` with transcript intact. Reuses the existing `sonner` `toast.error(...)` pattern (see `app/page.tsx:115`).                                          |
| Double-click                                                  | `isOpening` flag disables button after first click; only one bundle created.                                                                                                                                          |
| FS-mode without an open folder                                | Cannot occur — `useStorageAdapter()` returns the active-mode adapter, and unattached FS-mode forces the user back to the home page (existing spec 035 behavior).                                                      |
| Project glossary present                                      | No special handling. Editor resolves at render via spec 036 W5; new bundle ships with empty `glossary: []` and project file precedence wins automatically.                                                            |
| Existing `last-active-file` for editor                        | `router.push` overrides; editor's session-state hook updates `last-active-file` to new bundle id on mount (spec 036 W4).                                                                                              |

---

## Testing

| Layer          | File                                                                                  | Coverage                                                                                                                                                                                                                           |
| -------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit (pure fn) | `packages/skrebe-web/src/lib/papia/__tests__/transcript-to-bundle.test.ts` _(new)_    | Title truncation at 60 chars with ellipsis; `< 10` chars → `Transcript HH:MM` fallback; whitespace-trim before length check; `provenance: "asr"` always set; `target` equals trimmed transcript.                                   |
| Unit (adapter) | `packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts` _(extend)_        | One new case: `create({ target, title, provenance: "asr" })` produces bundle with `meta.source === "asr"` and `meta.targetLanguage === LANGUAGE.KRIOLU`.                                                                           |
| Component      | `packages/skrebe-web/src/components/papia/__tests__/TranscriptPanel.test.tsx` _(new)_ | Button absent when `onOpenInEditor` undefined or `transcript` null; present + clickable when both supplied; click fires callback exactly once.                                                                                     |
| Browser smoke  | Manual via `playwright:playwright-cli` skill                                          | (1) Record/transcribe → click "Open in Editor" → land on `/editor/[id]` with target pre-populated. (2) New bundle in sidebar with truncated title. (3) FS-mode: read `*.meta.json` after save and confirm `meta.source === "asr"`. |

No new E2E test in v1 — `RecordingInterface` has zero orchestration tests today; adding them is separate scope. Unit + component layers cover the new contract.

---

## Out of scope (v1)

Captured to prevent scope drift:

1. **Audio attach.** Bundle schema v0.3 has no audio field. v1 discards. Follow-up: separate mini-spec for `meta.audio` shape + FS sibling-file vs IDB blob-table decision.
2. **"Smart routing".** No auto-redirect after transcription completes. Always explicit user click.
3. **Multi-transcript merge.** Each click creates a fresh bundle; no append flow.
4. **Cloud Modal handoff.** Orthogonal to Theme 6. Tracked separately as ASR-2/ASR-3 in next-actions.md.
5. **Source-side population.** Transcript becomes `target` only. "Kriolu speech → English target" is a different feature.
6. **Provenance-aware UI chrome.** Sidebar/editor doesn't visually differentiate ASR-origin bundles. `meta.source` is metadata for future features, not v1 polish.

---

## File changes summary

| File                                                                          | Type | Change                                                     |
| ----------------------------------------------------------------------------- | ---- | ---------------------------------------------------------- |
| `packages/skrebe-web/src/lib/papia/transcript-to-bundle.ts`                   | new  | Pure helper `buildTranscriptBundleInput()`.                |
| `packages/skrebe-web/src/lib/papia/__tests__/transcript-to-bundle.test.ts`    | new  | Unit tests for the helper.                                 |
| `packages/skrebe-web/src/lib/storage/adapter.ts`                              | edit | Add optional `provenance?: "asr"` to `CreateBundleInput`.  |
| `packages/skrebe-web/src/lib/storage/idb-adapter.ts`                          | edit | Pass `input.provenance` into `meta.source`.                |
| `packages/skrebe-web/src/lib/storage/fs-adapter.ts`                           | edit | Same pass-through.                                         |
| `packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts`           | edit | Add provenance round-trip test.                            |
| `packages/skrebe-web/src/components/papia/TranscriptPanel.tsx`                | edit | Add `onOpenInEditor` prop + primary button at row start.   |
| `packages/skrebe-web/src/components/papia/__tests__/TranscriptPanel.test.tsx` | new  | Component tests.                                           |
| `packages/skrebe-web/src/components/papia/RecordingInterface.tsx`             | edit | Wire handler, navigation, error toast, double-click guard. |

Estimated effort: ~3–5h, matching the next-actions.md sizing.

---

## Verification

After implementation:

```bash
pnpm test:web                       # all unit + component tests pass
pnpm lint                           # no new lint errors
pnpm dev:web                        # then manual smoke:
                                    #   /papia → record → transcribe → "Open in Editor" → editor loads
                                    #   sidebar shows new bundle with truncated title
                                    #   (FS-mode) sidecar .meta.json has source: "asr"
```

No CHANGELOG bump for this single feature — it'll fold into the next umbrella release alongside other small additions.
