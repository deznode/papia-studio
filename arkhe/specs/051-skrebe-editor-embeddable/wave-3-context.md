# Wave 3 Context — Controller extraction (highest risk)

**Spec:** 051-skrebe-editor-embeddable · **Plan:** `plan.md` · **ADR:** ADR-0024
**Wave:** 3 of 5 · **Completed:** 2026-06-06 · **Status:** ✅ COMPLETE

---

## Feature summary

Extract Skrebe's open-document editing surface into a publishable
`@papia/skrebe-editor` React package (controlled mode, v0.1). The host
(`skrebe-web`) keeps the filesystem/workspace shell and consumes the editor in
controlled mode for both IDB and FS.

## Architecture (this wave's slice)

Wave 3 lifts the **open-document state slice** of `page.tsx` into a headless
`useSkrebeController` hook and wraps it in the top-level `<SkrebeEditor>`
component with the imperative view-state ref + feature-flag/AI gating. The
open-document hooks the controller needs are relocated into the package with
their skrebe-web service/Dexie couplings cut (injected instead). Per the rev. 2
design doc the controller is **controlled-only and near-pure derivation** over a
host-owned bundle — no internal bundle state, no autosave loop, no Dexie.

**Strangler COPY continues (W2 decision).** The host's hooks are **copied** into
the package, not moved; `skrebe-web` keeps its working copies and stays green
through W3. W4/T-17 deletes the orphaned host copies when `page.tsx` is rewired
to `<SkrebeEditor>`. Confirmed: `git status` shows **only** `packages/skrebe-editor`

- lockfile changed this wave — the host is untouched.

## Completed tasks

| Task | Title                                               | Effort | Evidence                                                                                                                                                                                                                                                                                                     |
| ---- | --------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T-13 | Extract `useSkrebeController` (open-document state) | L      | `src/controller/useSkrebeController.ts`; controlled (`updateBundle → onBundleChange`, no internal bundle state); **latestRef multi-mutation test** + version-action no-clobber test (FR-002); dev-error guard on v0.2 `store`/`bundleId`; no Dexie/`@/` imports (FR-005)                                     |
| T-14 | Imperative ref `get/setViewState`                   | M      | `src/SkrebeEditor.tsx` forwards `SkrebeEditorHandle`; `src/controller/view-state.ts` reads `view.state.selection.main.head` + `view.scrollDOM.scrollTop` (Q8); **round-trip no-op test** (FR-003)                                                                                                            |
| T-15 | Inject services into open-document hooks            | L      | `hooks/{useAnnotations,useSegments,useReviewLog,useVersionHistory,useTMIngestion,useSuggestions,useProofread}.ts` relocated; `lib/versions.ts` relocated; TM sink + AI fetcher + proofread service all **injected**; `useSuggestions` bridge **injected** (default = package-local sibling); NFR-1 preserved |
| T-16 | Feature-flag gating + AI presence                   | M      | `normalizeFeatures` (gating matrix tested); `<SkrebeEditor>` gates panels + lint extension; AI-draft seam + suggest fetcher built **only when the matching adapter is present** (FR-006); lint-only + full-editor + AI-presence mount tests                                                                  |

## Quality gates (fresh evidence)

| Gate                  | Result | Evidence                                                                                                                   |
| --------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------- |
| 1 Task completion     | ✅     | tasks.md: T-13..T-16 `COMPLETED` (summary table + per-task)                                                                |
| 2 File evidence       | ✅     | `git diff --cached --stat`: 22 files, **+3615/-3** (17 new `src/` files incl. 4 tests; vitest.setup.ts; package.json deps) |
| 3 Tests green         | ✅     | `vitest run`: **6 files, 50 tests passed** (exit 0); `tsc --noEmit` exit 0; `eslint src` exit 0; `tsup` build exit 0       |
| 4 No placeholders     | ✅     | `grep -rnE "TODO\|FIXME\|NotImplementedError\|XXX" src` → none                                                             |
| 5 Acceptance criteria | ✅     | per-task evidence above; FR-002/003/004/005/006 each has a test or grep                                                    |
| 6 Confessions         | ✅     | below                                                                                                                      |

**NFR-1 (build-graph):** `dist/index.js` has **0** `@papia/llm-core` imports;
`dist/adapters/ai.js` has **1** (the only seam). The proofread reducer types +
service contract were re-declared **package-locally** (`proofread/types.ts`,
`proofread/service.ts`) so `useProofread` — reachable from `.` — stays
llm-core-free even in type position.

**FR-005:** `grep -nE "dexie|@/" src/controller/useSkrebeController.ts` → none.

**Decoupling:** the only `@/…` / `dexie` / `next` strings left in package `src`
are inside **JSDoc comments** documenting what each ENHANCE decoupled — zero
real imports.

**New dependencies:** dev — `jsdom@^28`, `@testing-library/react@^16.3.2`,
`@testing-library/dom@^10.4.1` (component + controller tests; vitest env flipped
`node → jsdom` with a CM6/matchMedia setup file).

---

## Confessions — Wave 3

### T-13: useSkrebeController

- **Shortcuts**: `withMeta` stamps review-event ids with a `Date.now()`+random
  scheme rather than importing the host's id helper (kept the package
  dependency-light). `dismissAnnotation`/`applyFix`/`addToGlossary` are
  implemented as concrete bundle mutations (review event / range replace /
  glossary append) rather than mirroring the host page's full handlers.
- **Assumptions**: The public `variant` prop is the **text-core
  `DialectPreference`** (lowercase), so it's passed straight to the linter's
  `dialect` param with no conversion (the W2-flagged `Variant` casing mismatch is
  reconciled in `<SkrebeEditor>`, which converts to capitalized `Variant` for the
  editor surface via `preferenceToVariant`). Linter settings (`userWords`,
  `alupecEnabled`, `glossaryEnabled`, `strictSpec`) are an **optional
  `linterOptions` seam** — NOT yet public `SkrebeEditorProps` — so v0.1 defaults
  apply until W4 threads the host's settings/userWords through. `userWords` is
  therefore empty by default; ALUPEC suppression parity is a **W4 wiring item**.
- **Uncertainties**: `latestRef` is synced via `useEffect` rather than the design
  doc's render-time write (forced by the `react-hooks/refs` lint **error**). This
  is runtime-safe for FR-002 because every `updateBundle` caller fires after
  commit (confirmed by the reviewer); the only theoretical gap is a
  concurrent-mode tear that never commits, which v0.1 does not hit.
- **Deviations**: `useAutosave` was **NOT** relocated (the spec lists it among
  "moves into the package"). In v0.1 controlled mode the host owns the autosave
  loop and `saveStatus` is a passthrough input, so moving `useAutosave` now would
  ship dead code. Deferred to v0.2 (self-contained mode), where it computes
  `saveStatus`.

### T-14: Imperative ref get/setViewState

- **Shortcuts**: None.
- **Assumptions**: Per Q8 the view state is per-pane `{ cursor, scrollTop }` and
  **proofread-overlay state is excluded** (re-derives on remount). `writePaneViewState`
  clamps the cursor to the live doc length so a restore after an external edit
  can't throw, and skips the dispatch when the selection already matches (keeps
  the round-trip a true no-op).
- **Uncertainties**: None — the round-trip invariant is unit-tested against a
  fake view; full CM6 fidelity is exercised by the mount test + the host suite in W4.
- **Deviations**: The read/write helpers were **extracted** to
  `controller/view-state.ts` (not inlined in the component) so FR-003 is testable
  without a CodeMirror mount.

### T-15: Inject services into open-document hooks

- **Shortcuts**: `useProofread` ships a `noProofreadService` default that
  **rejects with a clear error** rather than requiring the service at the type
  level — keeps a lint-only consumer (which never proofreads) able to call the
  hook without passing a service.
- **Assumptions**: `useSuggestions`'s injected request fields (`glossary` /
  `userWords` / `provider` / `modelId`) are **opaque** to the package (typed
  `readonly unknown[]` / `string`) and forwarded verbatim to the host-injected
  fetcher — this is what keeps the `.` graph llm-core-free while preserving the
  real payload. Same posture for `ProofreadOptions` in `proofread/service.ts`.
- **Uncertainties**: The package-local proofread **reducer types** are a port of
  the host's `lib/proofread/types.ts`; if the host's reducer evolves, the two can
  drift (same type-drift risk W2 flagged for `ProofreadProposal`). Flagged for W5.
- **Deviations**: **`useVersionHistory` signature diverged** from the host's
  verbatim copy — its `onBundleChange` is now a **functional updater**
  (`(prev) => next`) instead of a direct value. This was a **review fix** (see
  Wave Review): the original `(next) => updateBundle(() => next)` wiring bypassed
  the `latestRef` accumulator and would clobber a version action fired in the same
  tick as another mutation (FR-002). `useSuggestions` keeps a **package-local
  module-global bridge** as the default injection target — the literal "no
  module-global bridge" is satisfied by making the bridge an **injected param**
  (default = the package sibling), since the vanilla-DOM CM6 tooltip must reach a
  stable reference outside React.

### T-16: Feature-flag gating + AI presence

- **Shortcuts**: The gated **side panels** are wired from controller data with
  real read paths; the **glossary add/edit/import/export** modals and
  **add-to-wordlist** are documented no-op stubs — those are host-owned (file IO,
  Dexie, the `GlossaryEntryForm` modal) and are wired in W4/T-17. `onNavigateToIssue`
  and `onApplyCandidate` ARE real (CM6 view dispatch + `applyCandidateInEditor`).
- **Assumptions**: `normalizeFeatures` reads FR-004 as: `features` omitted
  entirely → full editor; a provided object → each omitted flag off, `lint`
  defaults true regardless; `ai` additionally requires ≥1 adapter (FR-006). This
  makes `features={{ lint: true }}` render lint only (tested).
- **Uncertainties**: The proofread inline overlay is **not** wired into
  `<SkrebeEditor>` in v0.1 (there is no proofread adapter on `SkrebeEditorProps`).
  `useProofread` is **exported** as composable public API for the host/W4 and
  external consumers, so it is not dead code.
- **Deviations**: The package's open-document hooks (`useSkrebeController` +
  the seven hooks) are **exported from `index.ts`** as public composable API —
  beyond just rendering `<SkrebeEditor>` — which is what keeps the injected hooks
  meaningfully consumed in v0.1.

### Wave-wide

- **Test env flipped to jsdom** (`vitest.config.ts`) with a `vitest.setup.ts`
  shimming `matchMedia` (for `useIsMobile`) and `Range` rects (for CodeMirror).
  Pure helper tests (`view-state`, `useProofread` reducer) opt back to `node` via
  a `// @vitest-environment node` docblock. CodeMirror mounts cleanly in jsdom
  with the shims.

---

## Wave Review Result

**Mode:** independent critic subagent (Critic-Actor) on the W3 diff — warranted
by this being the highest-risk wave (two L tasks).

**Stage 1 — Spec compliance:** PASS. FR-002 (latestRef, now incl. version
actions), FR-003 (round-trip), FR-004/FR-006 (gating + AI presence), FR-005
(controller Dexie-free), NFR-1 (build-graph) all have test or grep evidence. No
out-of-scope work (no host-page edits; proofread overlay correctly deferred).

**Stage 2 — Code quality:** PASS after one fix.

- **Critical (conf 92) — FIXED:** `useVersionHistory` was wired as
  `(next) => updateBundle(() => next)`, bypassing the `latestRef` accumulator —
  a same-tick version action would clobber concurrent mutations (FR-002). Fix:
  gave `useVersionHistory.onBundleChange` a **functional-updater** contract
  (composes on `prev`), moved the `hasContentChanged` guard inside the updater,
  and wired the controller to `onBundleChange: updateBundle` directly. Locked
  with a new regression test (snapshot fired in the same tick as a target edit —
  both survive). 50/50 tests green after the fix.
- **Important (conf 80) — addressed:** the reviewer preferred the design doc's
  render-time `latestRef` write over the `useEffect` sync. Kept the `useEffect`
  (the `react-hooks/refs` lint rule **errors** on render-time ref writes, a hard
  gate; the reviewer conceded it's runtime-safe). Comment rewritten to cite the
  lint rule accurately.

**Verdict:** APPROVED (Critical fixed + regression-tested; Important reconciled
against the lint gate).

---

## Git state

- **Branch:** `feat/051-skrebe-editor-embeddable`
- **Last commit:** `347d382` (W2 docs/code) — **W1+W2+W3 code remain uncommitted**.
- **New files (17 under `src/`):** `SkrebeEditor.tsx`, `controller/` (3 +
  test = `useSkrebeController.ts`/`.test.tsx`, `view-state.ts`/`.test.ts`),
  `hooks/` (7: useAnnotations, useSegments, useReviewLog, useVersionHistory,
  useTMIngestion, useSuggestions, useProofread + `useProofread.test.ts`),
  `lib/versions.ts`, `proofread/service.ts`, `globals.d.ts`, `SkrebeEditor.test.tsx`.
- **Modified:** `src/index.ts` (public exports), `src/proofread/types.ts`
  (+reducer surface), `vitest.config.ts` (jsdom), `package.json` (test devDeps),
  `vitest.setup.ts` (new).

> No commit was made — per repo convention, commit only on explicit request.

---

## Next wave — Wave 4 (Re-integrate skrebe-web on controlled mode)

Depends on W3. SELECTED tasks:

| Task | Title                                                                           | Effort |
| ---- | ------------------------------------------------------------------------------- | ------ |
| T-17 | Replace the open-document slice of `editor/[id]/page.tsx` with `<SkrebeEditor>` | L      |
| T-18 | Wire translate/suggest to `/api/*` via the W1 adapters                          | S      |
| T-19 | Verify parity (IDB + FS)                                                        | M      |

**W4 setup notes (carried from W3):**

- Thread the host's settings + `userWords` into the controller via the
  `linterOptions` seam (currently defaulted) for ALUPEC-suppression parity.
- Wire the glossary **add/edit/import/export** + **add-to-wordlist** callbacks
  (no-op stubs in W3) to the host's modals / file IO / Dexie.
- Build `tmService` from the host's `TranslationMemoryService` and pass it to
  `<SkrebeEditor tmService>`; build `fetchAISuggestions` + `onRateLimit` from the
  host's `/api/suggest` + `quota-store`.
- Reconcile the rich `onAutoTranslate` (TM + LLM + quota) with the string
  `TranslateAdapter` — W3 wraps the adapter into the seam; W4 decides whether the
  host injects the **richer** TM-aware `onAutoTranslate` directly (the public
  `TranslateAdapter` drops TM band metadata).
- Delete the orphaned host copies of the moved hooks/components once `page.tsx`
  renders `<SkrebeEditor>` (strangler cleanup).
- `useProofread`/proofread overlay wiring for monolingual mode (host injects its
  `proofreadService`).

## Resume

```
/core:develop @arkhe/specs/051-skrebe-editor-embeddable/
```
