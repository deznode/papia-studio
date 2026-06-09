# Wave 4 Context — Re-integrate skrebe-web (controlled mode)

**Spec:** 051-skrebe-editor-embeddable · **Plan:** `plan.md` · **ADR:** ADR-0024
**Wave:** 4 of 5 · **Completed:** 2026-06-06 · **Status:** ✅ COMPLETE

---

## Feature summary

Extract Skrebe's open-document editing surface into a publishable
`@papia/skrebe-editor` React package (controlled mode, v0.1). The host
(`skrebe-web`) keeps the filesystem/workspace shell and consumes the editor in
controlled mode for both IDB and FS.

## Architecture (this wave's slice)

Wave 4 wires the host to the package. **Re-integration approach (user
decision):** the host **consumes `useSkrebeController` directly** and keeps all
its own chrome (EditorView, panels, proofread rail, glossary modals, mobile
BottomSheet, Header, FS file tree, keyboard shortcuts), rather than rendering
`<SkrebeEditor>`. This is the lowest-risk path for FR-008 parity and matches the
design doc's "lift the open-document state slice into the hook." `<SkrebeEditor>`
remains the external-embedder entry point (proven by the W3 mount tests).

The host's `editor/[id]/page.tsx` open-document **state** (annotations, segments,
review log, version history, TM ingestion + the review-event/functional-updater
plumbing) is now produced by **one `useSkrebeController()` call**, aliased back to
the existing local binding names so every downstream reference is unchanged. The
host **retains**: `useAutosave` (autosave loop), `useProofread`, `useSuggestions`
(+ `translateOptions` AI-draft), `useEffectiveGlossary`, all FS hooks
(`useProjectConfig`/`useExternalEditDetection`/`useAutosaveOnSwitch`/
`useStorageAdapter`), `useSettings`, and `handleVariantChange`.

## Completed tasks

| Task | Title                                           | Effort | Evidence                                                                                                                                                                                                                                                                                                                                                                             |
| ---- | ----------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T-17 | Replace open-document slice of `page.tsx`       | L      | One `useSkrebeController` call + aliases replaces 5 hooks (`useAnnotations`/`useSegments`/`useReviewLog`/`useVersionHistory`/`useTMIngestion`) + `handleReviewEvent` + `handleBundleUpdate`; **net −21 lines** in page.tsx (72+/93−); FS hooks + autosave + `useEffectiveGlossary` retained; **`pnpm build:web` exit 0**                                                             |
| T-18 | Wire translate/suggest to `/api/*` via adapters | S      | Under the chosen approach the host keeps its **native** AI wiring (`useSuggestions` → `/api/suggest`; `translateOptions` → `/api/translate`), so AI translate/suggest work end-to-end unchanged (build + tests). The W1 `createTranslate/SuggestAdapter` factories remain the **external-embedder** seam (exercised by the W3 `SkrebeEditor` AI-presence tests).                     |
| T-19 | Verify parity (IDB + FS)                        | M      | `pnpm test:web` **1390 passed**; `pnpm test:core` **936 passed**; package suite **50 passed**; `tsc --noEmit` + `eslint` clean; `build:web` exit 0. FS external-edit detection + autosave-on-switch untouched (host-owned). **Live IDB+FS browser smoke is the residual manual step** (FS folder mode needs the File System Access API directory picker — not headless-automatable). |

## Quality gates (fresh evidence)

| Gate                  | Result | Evidence                                                                                                       |
| --------------------- | ------ | -------------------------------------------------------------------------------------------------------------- |
| 1 Task completion     | ✅     | tasks.md: T-17..T-19 `COMPLETED`                                                                               |
| 2 File evidence       | ✅     | `git diff --cached --stat`: page.tsx (72+/93−), skrebe-web/package.json (+dep), controller extensions          |
| 3 Tests green         | ✅     | **test:web 1390 ✓**, **test:core 936 ✓**, **package 50 ✓**; `tsc --noEmit` ✓; `eslint` ✓                       |
| 4 No placeholders     | ✅     | no TODO/FIXME added in the swapped region                                                                      |
| 5 Acceptance criteria | ✅     | FR-008 ("existing tests pass unchanged") met (1390 unchanged); build:web ✓; FS/autosave/glossary host-retained |
| 6 Confessions         | ✅     | below                                                                                                          |

**FR-008 parity:** all 1390 skrebe-web tests pass **unchanged** — the swap is
behaviorally transparent. The independent reviewer traced all five parity risks
(null-bundle load behavior, TM approve/unapprove, variant tracking, review-event
id, aliasing) and found **no regressions**.

---

## Controller extensions this wave (to make the host swap mechanical)

To let the host swap be a near 1:1 rename, `useSkrebeController` gained:

- `isChecking` + `runChecks` (surfaced from the internal `useAnnotations`) — the
  Header's check spinner + ⟳ control need them.
- `getSegmentAtPosition` (surfaced from `useSegments`) — the Cmd+Shift+A
  approve/unapprove keyboard shortcut needs it.
- `glossary` input **widened** to `GlossaryEntry[]` (was `EffectiveGlossaryEntry[]`)
  so the host can pass its `resolveEffectiveGlossary` output (FS project-file
  override yields plain `GlossaryEntry[]`) directly.
- `unapproveSegment` action now **also runs TM cleanup** (`handleUnapproval`) —
  `useSegments.unapproveSegment` emits no review event, so the old host keyboard
  path called `handleTMUnapproval` separately; the controller centralizes it.
- `variant` is now **controlled-by-prop** (was an uncontrolled fallback that
  froze when no `onVariantChange` was passed — a latent bug that also affected
  `<SkrebeEditor>`). The prop is always the source of truth.

All package gates stayed green after these (50 tests, tsc, eslint, build).

---

## Confessions — Wave 4

### T-17: Replace open-document slice

- **Shortcuts**: The swap uses **alias bindings** (`const annotations =
editorController.annotations`, etc.) rather than renaming all ~60 downstream
  references — keeps the diff small and the change reviewable, at the cost of a
  ~25-line alias block.
- **Assumptions**: A module-level `EMPTY_BUNDLE` (no source/target) is fed to the
  controller while the host `bundle` is `null` (loading). This reproduces the old
  `useAnnotations(null)` → `[]` and `useSegments(bundle:null)` → no-reconcile
  behavior exactly (verified: `useSegments` early-returns on `targetText ===
undefined`, so no write-back on the null→real transition). The host still gates
  its editor JSX on its own `bundle`, so `EMPTY_BUNDLE` is never rendered.
- **Uncertainties**: The review-event id scheme differs (controller `withMeta`
  uses `Date.now()+random`; host `addReviewEvent` used `nanoid`). No downstream
  code parses/sorts by id (sort is by ISO `timestamp`), and all 1390 tests pass —
  no impact, but noted.
- **Deviations**: **Did NOT delete the orphaned host hooks** this wave (the W2/W3
  confessions anticipated W4 deleting "orphaned copies"). Reality under the chosen
  approach: the host kept its **components** (EditorView/SplitView/panels/Editor),
  so those are NOT orphaned. Only `useAnnotations`/`useSegments`/`useTMIngestion`
  are fully orphaned; `useReviewLog`/`useVersionHistory` are still imported by host
  components for their **types** (`FilterValue`/`ReviewLogStats`/`DiffSegment`).
  Deleting the three orphans would drop their (passing) test coverage with the
  package copies untested — a net regression. **Deferred to W5** (point the host
  components at the package's type exports, then delete the orphans + port the
  tests). Flagged in the W5 notes below.

### T-18: AI adapters

- **Shortcuts/Deviations**: Under the chosen integration approach the host keeps
  its **own** AI wiring (`useSuggestions` + `translateOptions`), so **no adapter
  was built into page.tsx** — building `createTranslate/SuggestAdapter` here would
  duplicate the host's working `/api/*` paths. The factories stay the
  external-consumer seam. The literal T-18 task text ("build skrebe-web's
  adapters") was premised on the host rendering `<SkrebeEditor>` (Option B); the
  user chose Option A, so the acceptance ("AI translate/suggest still work
  end-to-end") is met by retention, not new wiring.
- **Assumptions**: AI translate/suggest correctness is covered by the unchanged
  1390 web tests (incl. suggest/translate route + IssuesPanel tests).

### T-19: Parity verification

- **Shortcuts**: Verified via the automated suites (web 1390 + core 936 + package 50) + `build:web`, **not** a live browser session.
- **Uncertainties**: The **live IDB+FS browser smoke** was not run in this
  session. IDB mode is partially covered by jsdom component tests; **FS folder
  mode cannot be smoked headlessly** (the File System Access API directory picker
  requires a real user gesture). This is the one acceptance line not closed by
  automation — recommended as a manual pre-release check.
- **Deviations**: None.

### Wave-wide

- `@papia/skrebe-editor` added as a `workspace:*` dependency of `skrebe-web`.

---

## Wave Review Result

**Mode:** independent critic subagent (Critic-Actor) on the W4 host-integration
diff — warranted by this being a high-risk wave (slice replacement in a
~2960-line file).

**Stage 1 — Spec compliance:** PASS. FR-008 met (1390 web tests unchanged;
build:web ✓; FS orchestration + autosave loop + `useEffectiveGlossary` +
`StorageAdapter` all retained in the host; `SettingsContext` host-only). No
out-of-scope edits (host components/chrome untouched).

**Stage 2 — Code quality / behavioral parity:** PASS, **no findings ≥ 80
confidence**. The reviewer traced all five risk areas and confirmed parity:
(1) EMPTY_BUNDLE preserves the old null-bundle load behavior, and the
`useEffect` latestRef sync cannot be raced before a user event; (2) TM approve
(via review event) + keyboard-unapprove (via controller's `unapproveSegment`)
ingest exactly once each — no double/missing ingestion; (3) variant
controlled-by-prop tracks host changes correctly (strictly more correct than the
old freeze); (4) review-event id format change is inert; (5) all aliases match.

**Verdict:** APPROVED (no fixes required).

---

## Git state

- **Branch:** `feat/051-skrebe-editor-embeddable`
- **Last commit:** `347d382` — **W1–W4 code all remain uncommitted**.
- **W4 changes:** `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`
  (open-document slice → controller + aliases + EMPTY_BUNDLE; −21 net lines),
  `packages/skrebe-web/package.json` (+`@papia/skrebe-editor` dep),
  `packages/skrebe-editor/src/controller/useSkrebeController.ts` (host-enabling
  extensions), `pnpm-lock.yaml`.

> No commit was made — per repo convention, commit only on explicit request.

---

## Next wave — Wave 5 (Packaging & distribution)

Depends on W4. SELECTED tasks:

| Task | Title                                              | Effort |
| ---- | -------------------------------------------------- | ------ |
| T-20 | Finalize tsup output/exports/`sideEffects`         | M      |
| T-21 | Wordlist delivery (eager v0.1)                     | S      |
| T-22 | README + examples (lint-only, controlled, FS-host) | M      |
| T-23 | Release ceremony (`skrebe-editor-v0.1.0`)          | S      |

**W5 carry-forward items:**

- **Orphan cleanup (from T-17):** point the host's `ReviewLogPanel` /
  `VersionHistoryPanel` / `InlineDiff` / `ProposalCard` at the package's type
  exports (`FilterValue`/`ReviewLogStats`/`DiffSegment`), then delete the
  orphaned host hooks (`useAnnotations`, `useSegments`, `useTMIngestion`,
  `useReviewLog`, `useVersionHistory`) — porting `useAnnotations.test.ts` into the
  package first so coverage doesn't regress.
- **Live IDB+FS smoke (from T-19):** manual pre-release check (FS picker can't be
  headless).
- Proofread reducer **type-drift** watch (host `lib/proofread/types` vs package
  `proofread/types`) — W3 flag.
- `/ai` is the only entry pulling `@papia/llm-core`; confirm `sideEffects` so JS
  tree-shakes (T-20).

## Resume

```
/core:develop @arkhe/specs/051-skrebe-editor-embeddable/
```
