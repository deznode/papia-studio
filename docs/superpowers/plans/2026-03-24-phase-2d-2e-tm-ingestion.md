# Phase 2D-2E: TM Ingestion Hook + Paragraph Mismatch Warning

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a user approves a segment, silently store the source-target pair in Translation Memory. When they unapprove, delete it. Show a warning when paragraph counts don't match (TM ingestion is skipped).

**Architecture:** A `useTMIngestion` React hook that exposes `handleApproval` / `handleUnapproval` callbacks. The editor page wires these into the existing `handleReviewEvent` flow (event-driven, not reactive). A small inline warning appears in the footer status bar when source/target paragraph counts differ.

**Tech Stack:** React 19 hooks, `@papia/text-core` (`deriveSegments`, `normalizeText`, `LANGUAGE`), `TranslationMemoryService` (Dexie), Vitest for unit tests.

**Spec:** `arkhe/roadmap/theme1-tm-eval-harness.md` Phase 2D-2E

---

## File Structure

| File                                               | Action | Responsibility                                    |
| -------------------------------------------------- | ------ | ------------------------------------------------- |
| `packages/skrebe-web/src/hooks/useTMIngestion.ts`  | Create | Hook: handleApproval, handleUnapproval, isAligned |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx` | Modify | Wire hook + mismatch warning                      |

---

### Task 1: Create useTMIngestion hook

**Files:**

- Create: `packages/skrebe-web/src/hooks/useTMIngestion.ts`

- [ ] **Step 1: Create the hook file**

```typescript
"use client";

import { useCallback, useMemo, useRef } from "react";
import type { DocumentBundle } from "@papia/text-core";
import { deriveSegments, normalizeText, LANGUAGE } from "@papia/text-core";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";

export interface UseTMIngestionResult {
  /** Call from handleReviewEvent when type === 'approved' */
  handleApproval: (segmentId: string) => void;
  /** Call when unapproving or when reconciler demotes approved→edited */
  handleUnapproval: (segmentId: string) => void;
  /** False when source/target paragraph counts differ */
  isAligned: boolean;
}

/**
 * Hook for TM ingestion on segment approval/unapproval.
 *
 * Event-driven: the editor page calls handleApproval/handleUnapproval
 * directly from the review event handler, not via useEffect diffing.
 *
 * Uses a ref for bundle to keep callbacks stable (avoids cascading
 * re-renders through handleReviewEvent → useSegments → EditorView).
 */
export function useTMIngestion(
  bundle: DocumentBundle | null
): UseTMIngestionResult {
  // Ref keeps callbacks stable — bundle changes don't recreate them
  const bundleRef = useRef(bundle);
  bundleRef.current = bundle;

  const isAligned = useMemo(() => {
    if (!bundle) return true;
    const sourceParas = deriveSegments(bundle.source.text);
    const targetParas = deriveSegments(bundle.target.text);
    return sourceParas.length === targetParas.length;
  }, [bundle?.source.text, bundle?.target.text]);

  const handleApproval = useCallback(
    (segmentId: string) => {
      const b = bundleRef.current;
      if (!b) return;

      const sourceParas = deriveSegments(b.source.text);
      const targetParas = deriveSegments(b.target.text);

      // Guard: paragraph counts must match
      if (sourceParas.length !== targetParas.length) {
        console.warn(
          `[TM] Skipping ingestion: source has ${sourceParas.length} paragraphs, target has ${targetParas.length}. Counts must match.`
        );
        return;
      }

      // Find the segment's index in stored segments
      const storedSegments = b.target.segments ?? [];
      const segmentIndex = storedSegments.findIndex((s) => s.id === segmentId);
      if (segmentIndex === -1) {
        console.warn(`[TM] Segment ${segmentId} not found in bundle`);
        return;
      }

      // Use positional alignment: segment index → paragraph index
      const sourcePara = sourceParas[segmentIndex];
      const targetPara = targetParas[segmentIndex];
      if (!sourcePara || !targetPara) {
        console.warn(`[TM] Paragraph at index ${segmentIndex} not found`);
        return;
      }

      // Normalize and store
      TranslationMemoryService.upsert({
        sourceText: sourcePara.text,
        targetText: targetPara.text,
        sourceNormalized: normalizeText(sourcePara.text),
        confidence: 1.0,
        approved: true,
        bundleId: b.meta.id,
        segmentId,
        sourceLanguage: LANGUAGE.ENGLISH,
        targetLanguage: LANGUAGE.KRIOLU,
      }).catch((err) => {
        console.error("[TM] Failed to store entry:", err);
      });
    },
    [] // stable — reads from bundleRef
  );

  const handleUnapproval = useCallback(
    (segmentId: string) => {
      const b = bundleRef.current;
      if (!b) return;

      TranslationMemoryService.deleteBySegment(b.meta.id, segmentId).catch(
        (err) => {
          console.error("[TM] Failed to delete entry:", err);
        }
      );
    },
    [] // stable — reads from bundleRef
  );

  return { handleApproval, handleUnapproval, isAligned };
}
```

- [ ] **Step 2: Verify build**

Run: `cd packages/skrebe-web && npx tsc --noEmit 2>&1 | grep -v "e2e/" | head -10`
Expected: No new errors (ignore pre-existing e2e type errors)

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/hooks/useTMIngestion.ts
git commit -m "$(cat <<'EOF'
feat(skrebe-web): add useTMIngestion hook for segment approval TM

Event-driven: handleApproval stores source-target pair in TM,
handleUnapproval deletes it. Guards on paragraph count alignment.
Phase 2D of Theme 1.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

### Task 2: Wire useTMIngestion into editor page + add mismatch warning

**Files:**

- Modify: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

This is the most delicate task — the editor page is 1200+ lines. We make three targeted changes:

1. Import and call `useTMIngestion(bundle)`
2. Modify `handleReviewEvent` to call `tmIngestion.handleApproval` on approval
3. Wrap `unapproveSegment` calls to also call `tmIngestion.handleUnapproval`
4. Add mismatch warning in the footer status bar

- [ ] **Step 1: Read the editor page**

Read `packages/skrebe-web/src/app/editor/[id]/page.tsx` to locate the exact insertion points. Key locations:

- Imports section (top of file)
- After `useSegments` hook call (~line 412)
- `handleReviewEvent` callback (~line 386)
- Keyboard handler where `unapproveSegment` is called (~line 953)
- Footer status bar with `approvedCount` display (~line 1248-1257)

- [ ] **Step 2: Add import**

Add to the imports section of the editor page (after the existing hook imports):

```typescript
import { useTMIngestion } from "@/hooks/useTMIngestion";
```

- [ ] **Step 3: Add useTMIngestion hook call**

After the `useSegments` destructuring block (after ~line 416), add:

```typescript
// Translation Memory ingestion on segment approval/unapproval
const tmIngestion = useTMIngestion(bundle);
```

- [ ] **Step 4: Modify handleReviewEvent to trigger TM ingestion on approval**

The current `handleReviewEvent` (lines 386-394) is:

```typescript
const handleReviewEvent = useCallback(
  (event: Omit<ReviewEvent, "id" | "timestamp">) => {
    setBundle((prev) => {
      if (!prev) return prev;
      return addReviewEvent(prev, event);
    });
  },
  []
);
```

Replace with:

```typescript
const handleReviewEvent = useCallback(
  (event: Omit<ReviewEvent, "id" | "timestamp">) => {
    setBundle((prev) => {
      if (!prev) return prev;
      return addReviewEvent(prev, event);
    });
    // TM ingestion: store approved segment as translation pair
    if (event.type === "approved" && event.segmentId) {
      tmIngestion.handleApproval(event.segmentId);
    }
    // TM cleanup: remove entry when reconciler demotes approved → edited
    if (
      event.type === "edited" &&
      event.segmentId &&
      (event.data as Record<string, unknown>)?.from === "approved"
    ) {
      tmIngestion.handleUnapproval(event.segmentId);
    }
  },
  [tmIngestion]
);
```

Note: `tmIngestion.handleApproval` and `tmIngestion.handleUnapproval` are stable (empty deps via ref pattern), so `[tmIngestion]` is effectively stable too. The `handleReviewEvent` dependency array will not cause re-render cascades.

- [ ] **Step 5: Add TM unapproval to keyboard shortcut handler**

In the keyboard handler (~line 952-953), the current code is:

```typescript
            if (seg.status === "approved") {
              unapproveSegment(seg.id);
```

Replace with:

```typescript
            if (seg.status === "approved") {
              unapproveSegment(seg.id);
              tmIngestion.handleUnapproval(seg.id);
```

- [ ] **Step 6: Add paragraph mismatch warning in footer**

Find the approved count display in the footer (~line 1248-1257):

```typescript
              {totalCount > 0 && (
                <>
                  <span className="h-3 w-px bg-border"></span>
                  <span
                    className={`flex items-center gap-1.5 font-bold tracking-wider uppercase ${approvedCount === totalCount ? "text-success" : ""}`}
                  >
                    {approvedCount}/{totalCount} approved
                  </span>
                </>
              )}
```

Replace with:

```typescript
              {totalCount > 0 && (
                <>
                  <span className="h-3 w-px bg-border"></span>
                  <span
                    className={`flex items-center gap-1.5 font-bold tracking-wider uppercase ${approvedCount === totalCount ? "text-success" : ""}`}
                  >
                    {approvedCount}/{totalCount} approved
                  </span>
                </>
              )}
              {!tmIngestion.isAligned && totalCount > 0 && (
                <span className="text-warning text-[10px] tracking-wider uppercase" title="Source and target have different paragraph counts — TM will not record approvals until aligned.">
                  TM paused
                </span>
              )}
```

- [ ] **Step 7: Verify build**

Run: `cd packages/skrebe-web && npx tsc --noEmit 2>&1 | grep -v "e2e/" | head -10`
Expected: No new errors

- [ ] **Step 8: Verify all tests pass**

Run: `pnpm test:web`
Expected: All tests PASS

- [ ] **Step 9: Commit**

```bash
git add packages/skrebe-web/src/app/editor/[id]/page.tsx
git commit -m "$(cat <<'EOF'
feat(skrebe-web): wire TM ingestion into editor + mismatch warning

- handleReviewEvent triggers TM storage on segment approval
- Cmd+Shift+A unapproval also deletes TM entry
- Footer shows "TM paused" warning when paragraph counts differ
Phase 2D-2E of Theme 1.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Verification

After all tasks are complete:

1. `pnpm test:web` — all skrebe-web tests pass
2. `pnpm build:core && cd packages/skrebe-web && npx tsc --noEmit` — build succeeds
3. **Manual test** (dev server running):
   - Open editor, paste English text, translate, approve a segment via Cmd+Shift+A
   - Check browser DevTools → Application → IndexedDB → `skrebe` → `translationMemory` → entry appears
   - Unapprove the segment → entry disappears
   - Edit target text to have different paragraph count than source → footer shows "TM paused" in warning color
   - Fix paragraph count → warning disappears, approvals store to TM again
