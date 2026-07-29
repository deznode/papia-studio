# Theme 6: ASR → Skrebe Handoff Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an "Open in Editor" button to the Papia ASR `TranscriptPanel` that creates a target-only `.papia.json` bundle from the transcript and navigates to `/editor/[id]`.

**Architecture:** A pure helper builds the `CreateBundleInput` (transcript → `target`, derived title, `provenance: "asr"`). The storage adapter contract gains an optional `provenance` field that both adapters pass through to `meta.source`. `TranscriptPanel` exposes an optional `onOpenInEditor` prop; `RecordingInterface` wires the handler with adapter + Next router.

**Tech Stack:** TypeScript, Next.js 15 App Router, React 19, Vitest, Testing Library, Tailwind, lucide icons. No new dependencies. No new packages.

**Spec:** [`docs/superpowers/specs/2026-05-06-theme-6-asr-skrebe-handoff-design.md`](../specs/2026-05-06-theme-6-asr-skrebe-handoff-design.md)

---

## File Structure

| File                                                                          | Type               | Responsibility                                             |
| ----------------------------------------------------------------------------- | ------------------ | ---------------------------------------------------------- |
| `packages/skrebe-web/src/lib/papia/transcript-to-bundle.ts`                   | new                | Pure helper: transcript → `CreateBundleInput`.             |
| `packages/skrebe-web/src/lib/papia/__tests__/transcript-to-bundle.test.ts`    | new                | Unit tests for the helper.                                 |
| `packages/skrebe-web/src/lib/storage/adapter.ts`                              | edit               | Add `provenance?: "asr"` to `CreateBundleInput`.           |
| `packages/skrebe-web/src/lib/storage/idb-adapter.ts`                          | edit               | Pass `input.provenance` into `meta.source` in `create()`.  |
| `packages/skrebe-web/src/lib/storage/fs-adapter.ts`                           | edit               | Same pass-through in `create()`.                           |
| `packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts`           | edit               | One new case: provenance round-trip.                       |
| `packages/skrebe-web/src/components/papia/TranscriptPanel.tsx`                | edit               | Add `onOpenInEditor` prop + primary button at row start.   |
| `packages/skrebe-web/src/components/papia/__tests__/TranscriptPanel.test.tsx` | new                | Component tests for the new button.                        |
| `packages/skrebe-web/src/components/papia/RecordingInterface.tsx`             | edit               | Wire handler, navigation, error toast, double-click guard. |
| `packages/skrebe-web/src/components/papia/index.ts`                           | (no change needed) | TranscriptPanel already exported.                          |

---

## Project Context (read-once before starting)

- Existing `CreateBundleInput`: `packages/skrebe-web/src/lib/storage/adapter.ts:64-68`.
- Existing `IndexedDBStorageAdapter.create()`: `packages/skrebe-web/src/lib/storage/idb-adapter.ts:162-197`.
- Existing `FilesystemStorageAdapter.create()`: `packages/skrebe-web/src/lib/storage/fs-adapter.ts:424-465`.
- Existing `BundleMeta.source` field (already optional): `packages/text-core/src/bundle/types.ts:58-59`.
- `useStorageAdapter()` hook: `packages/skrebe-web/src/components/storage/StorageModeProvider.tsx:106`.
- Toast pattern (sonner): `import { toast } from "sonner"` — used in `app/page.tsx:115`.
- Nav pattern: `useRouter` from `next/navigation` + `router.push("/editor/" + bundle.meta.id)` (see `app/page.tsx:91-94`).

**Existing TranscriptPanel action row** (lines 99-140): `Copy` | `Download Audio` | `Try again` (all ghost buttons). New primary "Open in Editor" goes BEFORE these (Option A from visual brainstorm).

**Run tests via:** `pnpm -C packages/skrebe-web test:web -- <pattern>` for filtered runs; `pnpm test:web` for the full skrebe-web suite. The `text-cli` and `text-core` suites are unaffected by this work.

**Commit style:** Conventional commits, lowercase scope. Examples in repo: `feat(workspace): ...`, `feat(scripts): ...`. Use `feat(asr): ...` for this work since the touched code lives under `components/papia/` and `lib/papia/`.

---

## Task 1: Pure helper `buildTranscriptBundleInput`

**Files:**

- Create: `packages/skrebe-web/src/lib/papia/transcript-to-bundle.ts`
- Test: `packages/skrebe-web/src/lib/papia/__tests__/transcript-to-bundle.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `packages/skrebe-web/src/lib/papia/__tests__/transcript-to-bundle.test.ts`:

```typescript
import { describe, expect, it } from "vitest";
import { buildTranscriptBundleInput } from "../transcript-to-bundle";

describe("buildTranscriptBundleInput", () => {
  const NOW = new Date("2026-05-06T10:32:00");

  it("returns target equal to trimmed transcript", () => {
    const result = buildTranscriptBundleInput(
      "  Mi sta papia di Brava.  ",
      NOW
    );
    expect(result.target).toBe("Mi sta papia di Brava.");
  });

  it("always sets provenance to asr", () => {
    expect(
      buildTranscriptBundleInput("anything at all here", NOW).provenance
    ).toBe("asr");
  });

  it("uses first ~60 chars of transcript as title for normal-length input", () => {
    const text = "Mi sta papia di Brava ko nha avó di prata.";
    const result = buildTranscriptBundleInput(text, NOW);
    expect(result.title).toBe(text);
  });

  it("truncates long transcripts to 60 chars with ellipsis", () => {
    const text = "a".repeat(120);
    const result = buildTranscriptBundleInput(text, NOW);
    expect(result.title).toHaveLength(60);
    expect(result.title?.endsWith("…")).toBe(true);
    expect(result.title?.startsWith("a".repeat(59))).toBe(true);
  });

  it("falls back to 'Transcript HH:MM' when transcript is < 10 chars after trim", () => {
    const result = buildTranscriptBundleInput("  sin  ", NOW);
    expect(result.title).toBe("Transcript 10:32");
  });

  it("zero-pads single-digit hours and minutes in fallback", () => {
    const result = buildTranscriptBundleInput(
      "hi",
      new Date("2026-05-06T03:07:00")
    );
    expect(result.title).toBe("Transcript 03:07");
  });

  it("does not set source field on the input (target-only bundle)", () => {
    const result = buildTranscriptBundleInput(
      "normal length transcript here",
      NOW
    );
    expect(result.source).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm -C packages/skrebe-web test:web -- transcript-to-bundle`
Expected: FAIL with "Cannot find module" or "buildTranscriptBundleInput is not defined".

- [ ] **Step 3: Write the implementation**

Create `packages/skrebe-web/src/lib/papia/transcript-to-bundle.ts`:

```typescript
import type { CreateBundleInput } from "../storage/adapter";

const TITLE_MAX = 60;
const MIN_TRANSCRIPT_FOR_TITLE = 10;

/**
 * Build a {@link CreateBundleInput} from an ASR transcript.
 *
 * Produces a target-only (Kriolu) bundle with a sentence-style title derived
 * from the first ~60 chars of the transcript, falling back to
 * `Transcript HH:MM` for inputs too short to make a useful title (< 10 chars
 * after trim — typically accidental "sin"-style noise).
 *
 * `provenance: "asr"` is always set; the storage adapter writes it through
 * to `bundle.meta.source` for future audio-attach / re-transcribe features.
 */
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

Note: this references `provenance` on `CreateBundleInput` — the test will still fail at the type level until Task 2 lands. That's expected; `pnpm test:web` runs Vitest in non-strict mode and will pass on the runtime behavior. Lint/typecheck will surface the gap until Task 2.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm -C packages/skrebe-web test:web -- transcript-to-bundle`
Expected: 7 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/lib/papia/transcript-to-bundle.ts \
        packages/skrebe-web/src/lib/papia/__tests__/transcript-to-bundle.test.ts
git commit -m "feat(asr): add buildTranscriptBundleInput helper for handoff"
```

---

## Task 2: Extend `CreateBundleInput` with `provenance` field

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/adapter.ts:64-68`

- [ ] **Step 1: Add the field**

In `packages/skrebe-web/src/lib/storage/adapter.ts`, replace the existing `CreateBundleInput`:

```typescript
/**
 * Input for creating a new bundle.
 * Zero-arg defaults to a Kriolu-only single-pane bundle (matches `createBundle()`).
 */
export interface CreateBundleInput {
  source?: string;
  target?: string;
  title?: string;
  /**
   * Optional provenance written through to `meta.source`. Currently the only
   * value is `"asr"` (set by the Papia transcript handoff). Widen the union
   * if more provenance kinds emerge.
   */
  provenance?: "asr";
}
```

- [ ] **Step 2: Run typecheck to confirm Task 1's helper now compiles cleanly**

Run: `pnpm -C packages/skrebe-web build` (build does a full typecheck)
Expected: Build succeeds. If you see any TS errors related to `provenance`, the field placement is off — re-check.

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/lib/storage/adapter.ts
git commit -m "feat(storage): add optional provenance to CreateBundleInput"
```

---

## Task 3: Pass `provenance` through in `IndexedDBStorageAdapter.create()`

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/idb-adapter.ts:171-181`
- Modify: `packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts` (add one test)

- [ ] **Step 1: Write the failing test**

Append to `packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts` inside the existing top-level `describe` block (look for the `create()` cases or add a new `describe` near the bottom of the file):

```typescript
describe("IndexedDBStorageAdapter — create() with provenance", () => {
  it("writes provenance through to meta.source", async () => {
    const bundle = await adapter.create({
      target: "Mi sta papia di Brava.",
      title: "Test transcript",
      provenance: "asr",
    });
    expect(bundle.meta.source).toBe("asr");
    expect(bundle.meta.targetLanguage).toBe("kea");
    expect(bundle.meta.sourceLanguage).toBeUndefined();
    expect(bundle.target?.text).toBe("Mi sta papia di Brava.");
    expect(bundle.source).toBeUndefined();
  });

  it("omits meta.source when provenance not provided", async () => {
    const bundle = await adapter.create({ title: "Manual" });
    expect(bundle.meta.source).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web test:web -- idb-adapter`
Expected: The "writes provenance through" test FAILS — `bundle.meta.source` is `undefined`. The "omits meta.source" test passes (no regression yet).

- [ ] **Step 3: Add the pass-through line**

In `packages/skrebe-web/src/lib/storage/idb-adapter.ts`, update the `create()` method's `meta` block (around line 173-181):

```typescript
    const bundle: DocumentBundle = {
      version: BUNDLE_VERSION,
      meta: {
        id: bundleId,
        title,
        createdAt: now,
        updatedAt: now,
        ...(hasSource && { sourceLanguage: LANGUAGE.ENGLISH }),
        ...(hasTarget && { targetLanguage: LANGUAGE.KRIOLU }),
        ...(input.provenance && { source: input.provenance }),
        dialect_preference: "general",
      },
```

The new line is: `...(input.provenance && { source: input.provenance }),` — placed after the `targetLanguage` spread and before `dialect_preference`.

- [ ] **Step 4: Run tests to verify**

Run: `pnpm -C packages/skrebe-web test:web -- idb-adapter`
Expected: All idb-adapter tests PASS, including the two new ones.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/lib/storage/idb-adapter.ts \
        packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts
git commit -m "feat(storage): wire provenance into idb-adapter.create()"
```

---

## Task 4: Pass `provenance` through in `FilesystemStorageAdapter.create()`

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/fs-adapter.ts:438-449`

The fs-adapter has a near-identical `create()` shape to the idb-adapter. Mirror the same one-line change. Sidecar round-trip already covers `meta.source` because the sidecar schema serializes the full `BundleMeta`.

- [ ] **Step 1: Add the pass-through line**

In `packages/skrebe-web/src/lib/storage/fs-adapter.ts`, update the `create()` method's `meta` block (around line 440-449):

```typescript
    const bundle: DocumentBundle = {
      version: BUNDLE_VERSION,
      meta: {
        id: bundleId,
        title: title ?? bundleId,
        createdAt: now,
        updatedAt: now,
        ...(hasSource && { sourceLanguage: LANGUAGE.ENGLISH }),
        ...(hasTarget && { targetLanguage: LANGUAGE.KRIOLU }),
        ...(input.provenance && { source: input.provenance }),
        dialect_preference: "general",
        fileExtension: "md",
      },
```

The new line is the same as Task 3, inserted between `targetLanguage` and `dialect_preference`.

- [ ] **Step 2: Run skrebe-web full suite + lint to verify no regression**

Run: `pnpm -C packages/skrebe-web test:web && pnpm -C packages/skrebe-web lint`
Expected: All tests PASS. No lint errors.

(No new fs-adapter test — the adapter's tests use mocked `FileSystemDirectoryHandle` and would require a non-trivial fixture for one extra line. The provenance round-trip is exercised end-to-end via the manual smoke in Task 8.)

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/lib/storage/fs-adapter.ts
git commit -m "feat(storage): wire provenance into fs-adapter.create()"
```

---

## Task 5: Add `onOpenInEditor` prop + button to TranscriptPanel

**Files:**

- Modify: `packages/skrebe-web/src/components/papia/TranscriptPanel.tsx`
- Create: `packages/skrebe-web/src/components/papia/__tests__/TranscriptPanel.test.tsx`

- [ ] **Step 1: Write the failing component tests**

Create `packages/skrebe-web/src/components/papia/__tests__/TranscriptPanel.test.tsx`:

```typescript
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TranscriptPanel } from "../TranscriptPanel";

describe("TranscriptPanel — Open in Editor button", () => {
  it("does not render the button when onOpenInEditor is undefined", () => {
    render(
      <TranscriptPanel
        transcript="Hello world"
        audioBlob={null}
        onTryAgain={() => {}}
      />
    );
    expect(screen.queryByRole("button", { name: /open in editor/i })).toBeNull();
  });

  it("does not render the button when transcript is null", () => {
    render(
      <TranscriptPanel
        transcript={null}
        audioBlob={null}
        onTryAgain={() => {}}
        onOpenInEditor={() => {}}
        isEmpty
      />
    );
    expect(screen.queryByRole("button", { name: /open in editor/i })).toBeNull();
  });

  it("renders the button when transcript and onOpenInEditor are both provided", () => {
    render(
      <TranscriptPanel
        transcript="Hello world"
        audioBlob={null}
        onTryAgain={() => {}}
        onOpenInEditor={() => {}}
      />
    );
    expect(
      screen.getByRole("button", { name: /open in editor/i })
    ).toBeInTheDocument();
  });

  it("calls onOpenInEditor when clicked", async () => {
    const user = userEvent.setup();
    const handler = vi.fn();
    render(
      <TranscriptPanel
        transcript="Hello world"
        audioBlob={null}
        onTryAgain={() => {}}
        onOpenInEditor={handler}
      />
    );
    await user.click(screen.getByRole("button", { name: /open in editor/i }));
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm -C packages/skrebe-web test:web -- TranscriptPanel`
Expected: 4 tests, 3 fail with "Unable to find an element with the role 'button' and name `/open in editor/i`" and one fails because the prop type is rejected. (Type error may show up at the test-runner level depending on transpile mode.)

- [ ] **Step 3: Update the component**

Edit `packages/skrebe-web/src/components/papia/TranscriptPanel.tsx`. Three small changes:

**Change 1 — add the import (top of file):**

```typescript
import { Copy, Download, RotateCcw, Check, FileText } from "lucide-react";
```

(adds `FileText`)

**Change 2 — extend the props interface (around line 10-20):**

```typescript
interface TranscriptPanelProps {
  /** The transcribed text */
  transcript: string | null;
  /** The audio blob for download */
  audioBlob: Blob | null;
  /** Callback when user wants to record again */
  onTryAgain: () => void;
  /** Callback to create a bundle from the transcript and open it in the editor */
  onOpenInEditor?: () => void;
  /** Whether to show empty state */
  isEmpty?: boolean;
  className?: string;
}
```

**Change 3 — destructure the prop and render the button at the start of the action row.**

Update the function signature destructure (around line 32-38):

```typescript
export function TranscriptPanel({
  transcript,
  audioBlob,
  onTryAgain,
  onOpenInEditor,
  isEmpty = false,
  className,
}: TranscriptPanelProps): React.JSX.Element | null {
```

In the action row JSX (around lines 99-140), insert the new button as the FIRST child of the `<div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">` block — before the existing `<Button>` for Copy:

```tsx
      {/* Action buttons */}
      {transcript && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {onOpenInEditor && (
            <Button
              variant="default"
              size="sm"
              onClick={onOpenInEditor}
              aria-label="Open transcript in editor"
            >
              <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
              Open in Editor
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            disabled={copied}
            ...
```

(Leave the rest of the row — Copy, Download Audio, Try again — unchanged.)

`variant="default"` on the existing `Button` component renders as the primary blue style; the other buttons keep `variant="ghost"`. If your `Button` component does not have a `variant="default"` (rare), use `variant="primary"` — check `packages/skrebe-web/src/components/ui/Button.tsx` for the exact name and align.

- [ ] **Step 4: Verify the variant exists**

Run: `grep -n "variant" packages/skrebe-web/src/components/ui/Button.tsx | head -10`
Expected: see the available variant names. Use whichever matches "primary blue" — likely `default` or `primary`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm -C packages/skrebe-web test:web -- TranscriptPanel`
Expected: 4 tests PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/components/papia/TranscriptPanel.tsx \
        packages/skrebe-web/src/components/papia/__tests__/TranscriptPanel.test.tsx
git commit -m "feat(asr): add Open in Editor button to TranscriptPanel"
```

---

## Task 6: Wire the handler in `RecordingInterface`

**Files:**

- Modify: `packages/skrebe-web/src/components/papia/RecordingInterface.tsx`

This task has no test (the orchestrator has zero tests today — adding scaffolding is out of scope). Manual browser smoke in Task 8 covers it.

- [ ] **Step 1: Add imports at the top of the file**

In `packages/skrebe-web/src/components/papia/RecordingInterface.tsx`, add these to the existing imports (the order doesn't matter, but group with peers):

```typescript
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useStorageAdapter } from "@/components/storage/StorageModeProvider";
import { buildTranscriptBundleInput } from "@/lib/papia/transcript-to-bundle";
```

- [ ] **Step 2: Add hook calls + state inside the component**

After the existing `useState` calls (around line 65-66), add:

```typescript
const router = useRouter();
const adapter = useStorageAdapter();
const [isOpening, setIsOpening] = React.useState(false);
```

- [ ] **Step 3: Add the handler**

After the existing `resetState` callback (around line 76), add:

```typescript
/** Create a target-only bundle from the transcript and navigate to the editor. */
const handleOpenInEditor = React.useCallback(async () => {
  if (!transcript?.text || isOpening) return;
  setIsOpening(true);
  try {
    const input = buildTranscriptBundleInput(transcript.text);
    const bundle = await adapter.create(input);
    router.push(`/editor/${bundle.meta.id}`);
    // Don't reset isOpening — the route is changing, component will unmount.
  } catch (err) {
    console.error("Open in Editor failed:", err);
    toast.error("Couldn't create bundle. Try again.");
    setIsOpening(false);
  }
}, [adapter, router, transcript?.text, isOpening]);
```

- [ ] **Step 4: Pass the handler to TranscriptPanel**

Update the TranscriptPanel JSX (around lines 250-257):

```tsx
{
  /* Transcript panel */
}
{
  !showError && (
    <TranscriptPanel
      transcript={transcript?.text ?? null}
      audioBlob={audioBlob}
      onTryAgain={handleButtonClick}
      onOpenInEditor={handleOpenInEditor}
      isEmpty={recordingState === "initial"}
    />
  );
}
```

- [ ] **Step 5: Run typecheck + lint + tests to confirm no regression**

```bash
pnpm -C packages/skrebe-web build
pnpm -C packages/skrebe-web lint
pnpm -C packages/skrebe-web test:web
```

Expected: Build succeeds. No lint errors. All tests pass.

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/components/papia/RecordingInterface.tsx
git commit -m "feat(asr): wire Open in Editor handler in RecordingInterface"
```

---

## Task 7: Repo-wide gates

- [ ] **Step 1: Run full skrebe-web suite**

Run: `pnpm -C packages/skrebe-web test:web`
Expected: All tests PASS. Note any failures and fix before continuing.

- [ ] **Step 2: Run repo-wide gates**

```bash
pnpm lint
pnpm test:core
pnpm build:core
pnpm build:web
```

Expected: All four commands succeed. text-cli and inference suites are unaffected; skip them unless lint includes them automatically.

- [ ] **Step 3: No commit needed for this task** unless a gate uncovered a fix.

---

## Task 8: Manual browser smoke

This validates the end-to-end flow in a real browser. Follow each numbered check; jot down anything unexpected.

- [ ] **Step 1: Start dev server**

```bash
pnpm dev:web
```

Wait until the server reports `ready` on `localhost:3001`.

- [ ] **Step 2: Smoke check 1 — happy path (IDB mode)**

1. Open `http://localhost:3001/papia` in Chrome (or any modern browser).
2. Click the record button (or press Space). Speak a short phrase in Kriolu (or any language — the API uses `pt` token).
3. Click stop (or press Space).
4. Wait for transcription to complete. Verify the TranscriptPanel shows: **[Open in Editor] [Copy] [Download Audio] [Try again]** in that order, with "Open in Editor" rendered as a primary blue button.
5. Click "Open in Editor". Browser should navigate to `/editor/<some-id>`.
6. Verify the editor loads with the Kriolu pane (target) populated with the transcript text.
7. Open the sidebar — verify a new bundle entry appears with a sentence-style title (the first ~60 chars of the transcript).

- [ ] **Step 3: Smoke check 2 — short transcript fallback**

Repeat steps 1-3 from Smoke check 1 but record only a single short word (e.g. "sin"). After clicking "Open in Editor", verify the sidebar entry title reads `Transcript HH:MM` matching the current local time.

- [ ] **Step 4: Smoke check 3 — error path (optional)**

Open DevTools > Application > IndexedDB. With a successful transcript visible, manually corrupt or close the IndexedDB connection (one approach: in DevTools console run `indexedDB.deleteDatabase("skrebe")` then click "Open in Editor" before the page reloads). Expected: error toast appears with "Couldn't create bundle. Try again." and the user stays on `/papia` with the transcript still in scope. (This step is best-effort — if you can't reliably trigger the error, skip and document.)

- [ ] **Step 5: Smoke check 4 — FS-mode provenance round-trip (optional, Chromium only)**

1. From the home page, click "Open Folder" and grant access to a scratch directory.
2. Navigate to `/papia`, record + transcribe.
3. Click "Open in Editor". Editor loads.
4. Look in the chosen folder on disk. Find the new file `<slug>.papia.json` (sidecar). Open it. Verify `meta.source === "asr"`.

- [ ] **Step 6: Stop dev server**

`Ctrl-C` the `pnpm dev:web` process.

- [ ] **Step 7: No commit unless a smoke check uncovered a fix.**

---

## Task 9: CHANGELOG entry

- [ ] **Step 1: Add an entry under `[Unreleased]`**

Edit `CHANGELOG.md`. Under the existing `## [Unreleased]` section, add (or append to) an `### Added` subsection:

```markdown
### Added

- **ASR → Skrebe handoff** — New "Open in Editor" button on the Papia ASR transcript panel creates a target-only `.papia.json` bundle from the transcript and navigates to the editor. Bundles created this way carry `meta.source = "asr"` for future audio-attach features. Audio blob is discarded in v1 (the existing "Download Audio" button still works). Closes Papia ASR backlog Theme 6.
```

If `### Added` already exists under `[Unreleased]`, just append the bullet to the existing list.

- [ ] **Step 2: Commit**

```bash
git add CHANGELOG.md
git commit -m "docs(changelog): note ASR Open-in-Editor handoff (Theme 6)"
```

---

## Self-review

Before declaring the plan done, verify against the spec:

| Spec section                            | Plan task                                                           |
| --------------------------------------- | ------------------------------------------------------------------- |
| Architecture diagram                    | Task 1 (helper), Task 5 (button), Task 6 (handler + nav)            |
| Component 1: helper                     | Task 1                                                              |
| Component 2: adapter contract           | Task 2                                                              |
| Component 3: idb-adapter pass-through   | Task 3                                                              |
| Component 4: fs-adapter pass-through    | Task 4                                                              |
| Component 5: TranscriptPanel button     | Task 5                                                              |
| Component 6: RecordingInterface handler | Task 6                                                              |
| Component 7: audio handling (discard)   | Task 6 (handler does not read `audioBlob`)                          |
| Data flow                               | Tasks 5+6 covered end-to-end + Task 8 smoke                         |
| Error handling: empty/whitespace        | Task 1 (helper trims), Task 5 (render guard), Task 6 (handler bail) |
| Error handling: adapter rejection       | Task 6 (try/catch + toast)                                          |
| Error handling: double-click            | Task 6 (`isOpening` flag)                                           |
| Testing: unit (pure fn)                 | Task 1                                                              |
| Testing: unit (adapter)                 | Task 3                                                              |
| Testing: component                      | Task 5                                                              |
| Testing: browser smoke                  | Task 8                                                              |
| Out of scope                            | Documented in spec; not addressed here.                             |

No placeholders. No "TBD". Every task has exact paths, complete code, and an expected test outcome. Type names (`CreateBundleInput`, `buildTranscriptBundleInput`, `handleOpenInEditor`, `provenance`, `meta.source`) are consistent across tasks.

---

## Verification checklist (post-implementation)

Run after Task 9 commit:

```bash
pnpm lint                                        # no new lint errors
pnpm test:core                                   # text-core green
pnpm -C packages/skrebe-web test:web             # skrebe-web green incl. 7 + 4 + 2 new tests
pnpm build:core                                  # text-core builds
pnpm build:web                                   # skrebe-web builds
```

All five must pass before opening the PR.
