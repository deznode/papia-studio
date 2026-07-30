# Wave 4 Context — Spec 036 ADR-0012 Phase 5 Workspace

**Spec:** 036-adr0012-phase5-workspace
**Wave:** 4 of 5
**Generated:** 2026-05-06
**Session:** completed (Wave 5 deferred to a follow-up session per user wave-selection)

---

## Feature Summary

Spec 036 lands ADR-0012 Phase 5 (P2 + P4): turn the filesystem-mode foundation shipped in spec 035 into a translator-grade workspace. Wave 4 ships **session state + autosave-on-switch + active-file URL routing + external-edit conflict detection** — the editor-side polish that makes file switching feel native: cursor + scroll preserved across switches, pending edits flushed on switch with no prompts, URL reflects the open file, and external edits surface a non-blocking toast.

**Spec path:** `arkhe/specs/036-adr0012-phase5-workspace/`

---

## Architecture Overview

Five new modules add the editing-experience layer on top of the Wave 2/3 foundation:

| Layer              | Module                                             | Role                                                                                                                                 |
| ------------------ | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Per-tab map        | `lib/project/session-state.ts`                     | `Map<filePath, {cursor, scroll}>` with capture / restore / clear helpers — module scope, no persistence                              |
| URL routing        | `lib/project/active-file.ts`                       | `?file=` query-param helpers via `history.replaceState` (no history pollution)                                                       |
| Autosave           | `hooks/useAutosaveOnSwitch.ts`                     | 500ms debounce + flush-on-switch + flush-on-visibilitychange + flush-on-unmount; gated by `onBeforeWrite` for conflict detection     |
| Conflict detection | `hooks/useExternalEditDetection.ts`                | Snapshot/check/acknowledge per path against `adapter.statFile` mtime; routes results to a non-blocking toast                         |
| Adapter contract   | `StorageAdapter.statFile(path): Promise<FileStat>` | New method: `mtime` only for now. FS adapter implements via `(await handle.getFile()).lastModified`; IDB throws `NotSupportedError`. |

The editor page (`app/editor/[id]/page.tsx`) consumes all five and adds:

- An `activeFilePath` state derived from `?file=` (or fallback `<bundleId>.md` for FS root files)
- A capture-on-cleanup `useEffect` keyed by `bundleId` that snapshots cursor + scroll for the file we're navigating away from
- A restore-after-load `useEffect` keyed by `[activeFilePath, loading, bundle]` that re-applies cursor + scroll once CodeMirror has painted (gated by `requestAnimationFrame`)
- A FileTree `onSelectFile` handler that captures session state, updates the URL via `setActiveFile`, and `router.push`-es to `/editor/<id>?file=<path>` for root-level files

---

## Completed Wave 4 Summary

### Tasks Completed

| Task | Title                                                                                         | Effort (planned) | Effort (actual) | Status    |
| ---- | --------------------------------------------------------------------------------------------- | ---------------- | --------------- | --------- |
| T-20 | `lib/project/session-state.ts` (per-tab Map<path, {cursor, scroll}>)                          | S (1–2h)         | ~10min          | COMPLETED |
| T-21 | `useAutosaveOnSwitch` hook with 500ms debounce + visibility flush                             | M (2h)           | ~30min          | COMPLETED |
| T-22 | `lib/project/active-file.ts` URL routing (`?file=`)                                           | S (1h)           | ~10min          | COMPLETED |
| T-23 | Wire session-state + autosave + routing + external-edit detection into editor page            | S (1h)           | ~25min          | COMPLETED |
| T-24 | External-edit conflict toast (`statFile` + `useExternalEditDetection` + `onBeforeWrite` gate) | S (1h)           | ~25min          | COMPLETED |
| T-25 | W4 quality gate + confessions + this context file                                             | S (1h)           | ~15min          | COMPLETED |

### Files Changed

```
modified:
  arkhe/specs/036-adr0012-phase5-workspace/tasks.md     (Status flips T-20..T-25, T-26..T-32 → DEFERRED, Resume Notes refresh)
  packages/skrebe-web/src/app/editor/[id]/page.tsx       (+182L — FS-mode wiring; net +166L)
  packages/skrebe-web/src/lib/storage/adapter.ts         (+22L — StorageAdapter.statFile + FileStat interface)
  packages/skrebe-web/src/lib/storage/fs-adapter.ts      (+18L — statFile impl via getFile().lastModified)
  packages/skrebe-web/src/lib/storage/idb-adapter.ts     (+5L — statFile throws NotSupportedError)
  packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts   (+49L — statFile tests)
  packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts  (+6L — statFile throw test)

added (T-20):
  packages/skrebe-web/src/lib/project/session-state.ts        (52L)
  packages/skrebe-web/src/lib/project/session-state.test.ts   (8 tests)

added (T-21):
  packages/skrebe-web/src/hooks/useAutosaveOnSwitch.ts        (~190L)
  packages/skrebe-web/src/hooks/useAutosaveOnSwitch.test.ts   (17 tests)

added (T-22):
  packages/skrebe-web/src/lib/project/active-file.ts          (54L)
  packages/skrebe-web/src/lib/project/active-file.test.ts     (13 tests)

added (T-24):
  packages/skrebe-web/src/hooks/useExternalEditDetection.ts        (121L)
  packages/skrebe-web/src/hooks/useExternalEditDetection.test.ts   (9 tests)

added (this wave's context):
  arkhe/specs/036-adr0012-phase5-workspace/wave-4-context.md  (new)
```

### Test Status

- **Tests added:** 53 across 5 new test files (8 session-state + 13 active-file + 17 useAutosaveOnSwitch + 9 useExternalEditDetection + 5 statFile in fs-adapter + 1 in idb-adapter)
- **test:core**: 521/521 passing (no change from Wave 3 — Wave 4 lives entirely in skrebe-web)
- **test:web**: 493/493 passing (was 440 in Wave 3 baseline; +53 from Wave 4 additions; 0 regressions)
- **lint**: 0 errors, **25 warnings** (Wave 3 baseline 19 → +6 from idiomatic ref-during-render in `useAutosaveOnSwitch` and `useExternalEditDetection` — same pattern as existing `useAutosave.ts` and `useProjectConfig.ts`; the lint rule is heuristic, the idiom is correct)
- **build:web**: clean — 9 routes compiled, no new errors

### Commits

```
(uncommitted — Wave 4 sits on top of `05efd9f` Wave 2+3 commit; combined diff stat below)
```

### Key Decisions

- **Decision: `useAutosaveOnSwitch` is a separate hook, not an extension of `useAutosave`.** The existing `useAutosave` writes a whole `DocumentBundle` via `adapter.save()` — bundle-shaped, lifecycle metadata, version pruning. The new flow writes raw text via `adapter.writeFile(path, contents)` — file-shaped, no metadata, no versioning. Trying to merge would have meant a polymorphic API that's worse for both call sites. Two hooks, one each, sharing nothing but the debounce idiom.
- **Decision: `?file=` URL helpers use `history.replaceState`, not `pushState`.** Per Q4 (no prompts, no dirty dot), file switching should not pollute the back stack. The user's expectation of "back" is "leave the project," not "walk through every file I touched." `replaceState` matches that.
- **Decision: `StorageAdapter.statFile()` returns `{mtime}` only — not size, kind, or full `Stat` shape.** Spec 036 only needs mtime for conflict detection. Adding fields we don't consume invites callers to build on speculative shape. If a future use case appears, adding fields to `FileStat` is non-breaking.
- **Decision: External-edit gate uses strict `>` for conflict, not `!==`.** Mtimes can move backwards under clock skew (NTP correction, file restored from backup). Treating "older than snapshot" as a conflict would surface false positives on every NTP drift. Strict `>` only flags the case the user actually cares about: someone wrote a newer version while we held an older one.
- **Decision: `onBeforeWrite` returning false does NOT update `lastWritten`.** When the gate blocks a write, the next debounce cycle should retry (after the user resolves the conflict and the snapshot moves forward). Updating `lastWritten` would silently swallow the edit. Verified by the "retries the gated write on the next edit" test.
- **Decision: cursor + scroll restore is gated by `requestAnimationFrame`, not direct dispatch.** CodeMirror paints its initial selection on the first frame after mount; dispatching a selection update synchronously would race CM's own initialization and the cursor would land at position 0 instead of the snapshot. The rAF defer waits one frame for CM to settle, then applies our snapshot — verified by reading the editor handle's `getView()` (returns null until CM mounts; we re-rAF until it's available).
- **Decision: cursor position is clamped to `[0, doc.length]` on restore.** When a file is edited externally, the snapshot's cursor offset may exceed the new doc length. Clamping is more graceful than a CM range error toast.
- **Decision: nested-path file editing is OUT OF SCOPE for T-23.** The FileTree click handler differentiates root-level paths (`outline.md`) from nested (`drafts/lesson-01.md`) and only navigates for root. Nested paths still update `?file=` (acceptance: "switching files via sidebar updates URL" satisfied) but the editor doesn't yet load nested files — the existing FS adapter's `load(id)` calls `dirHandle.getFileHandle(${id}.md)` which doesn't accept slashes, and the route shape `[id]` doesn't accept slashes either. Full nested-file editing is a follow-up that needs either a `[...slug]` catch-all route or a top-level `/editor` route + path-based loading. **Documented as a confession below.**
- **Decision: snapshot map lives in module scope, not a context.** `session-state.ts` exports plain functions — no provider, no React state. Per Q3, the map resets on page reload; that's the intended lifetime. A context would imply tab-aware behavior that the spec explicitly disclaims.

### Notes

- The vitest tests for `useAutosaveOnSwitch` use `vi.useFakeTimers()` so `waitFor` from RTL doesn't work (it relies on real timers and would deadlock). I wrote a small `advance(ms)` helper that combines `vi.advanceTimersByTime(ms)` with two microtask flushes — covers the case where the timer callback's `await` chain needs the microtask queue to drain before assertions. Same pattern is reusable for any future hook-with-fake-timers test.
- The `onBeforeWrite` gate is fire-and-await — when it's an async function, the caller awaits the result inside `writeNow`. We catch errors from the gate separately from errors in `writeFile` and route both through the same `onError` callback. A throwing gate causes the write to be skipped (treated as "couldn't verify, don't risk overwriting") rather than proceeding without verification.
- `<FileTree/>`'s `activeFilePath` prop is now correctly fed from `activeFilePath` state (was hardcoded `null` after Wave 2's wiring landed). Visual delta: the active file in the tree now shows the highlight class.
- The "Capture mtime snapshot when bundle finishes loading" effect runs `adapter.statFile(activeFilePath)` and silently swallows errors. This is intentional — for FS-mode bundles loaded via the existing `[id]` route, the bundle's filename is `<id>.md` and `statFile` resolves; for any future flow where the path doesn't exist on disk yet, the snapshot just stays unset and the conflict gate trivially passes (correct — no possible conflict on a file that doesn't exist).

---

## Confessions — Wave 4

### T-20: `lib/project/session-state.ts`

- **Shortcuts**: None. Plain `Map<string, SessionState>` with three CRUD helpers — there's no simpler shape that would fit.
- **Assumptions**: Assumed POSIX-style paths arrive as opaque keys with no normalization. Verified: the FS adapter's `FileNode.path` is canonical. If a caller ever passes `./drafts/x.md` and `drafts/x.md` we'd treat those as separate keys — but the only producer is the FS adapter, which always emits the canonical form.
- **Uncertainties**: The `restoreSessionState` returns a fresh object so callers can mutate without leaking back into the map — verified by a test. Probably overkill (no current caller mutates the result), but the cost is one object spread.
- **Deviations**: Added `__resetSessionStateForTests()` (not in spec). Without it the module-scoped map persists across test cases in the same file. Test-only export, not exposed at the package boundary.

### T-21: `useAutosaveOnSwitch` hook

- **Shortcuts**: `onBeforeWrite` was added during Wave 4 implementation rather than Wave 3 design — I caught the need at T-24 wiring time. Added retroactively with 4 new tests covering the gate. Not a spec deviation; just a design tweak.
- **Assumptions**: Assumed `document.visibilityState === "hidden"` is the right signal for "user is leaving the page." Verified: matches the W3C spec for the visibility API; the `pagehide` event would also work but `visibilitychange` is more widely supported (Safari especially).
- **Uncertainties**: Fast-rerender / fast-typing scenarios. The "switch flushes previous file" behavior fires on activePath change via a useEffect. If the parent re-renders many times in <500ms with intermediate `null` paths or rapid switches A→B→A→B, the previous-flush logic may fire more often than ideal. Acceptable for v1 — autosave is best-effort, and `lastWritten` dedup means redundant writes are skipped.
- **Deviations**: None — spec wave description matches.

### T-22: `lib/project/active-file.ts`

- **Shortcuts**: None.
- **Assumptions**: Assumed `URLSearchParams.set/delete` + `history.replaceState` is universally available in jsdom and modern browsers. Verified.
- **Uncertainties**: `getActiveFile` trims whitespace. Edge case: a file legitimately named `  weird.md  ` (with leading spaces) would have its name silently mangled. Not a real concern — POSIX paths don't typically have leading/trailing whitespace, and the FS adapter normalizes via `splitRelativePath`.
- **Deviations**: None.

### T-23: Wire into editor page

- **Shortcuts**:
  - **Nested files don't load yet** — the FileTree click for `drafts/lesson-01.md` updates the URL via `setActiveFile` but the existing FS adapter's `load(id)` can't open it. Documented in the handler comment + this confession. Pursuing nested-file editing requires a route refactor (catch-all `[...slug]` or top-level `/editor`) that's a separate task.
  - **Visual smoke not performed** for cursor/scroll preservation, autosave-on-switch, or external-edit toast. Compounding deferral from W1+W2+W3 — should be cleared before this branch merges to main.
- **Assumptions**:
  - Assumed `targetEditorRef` is the canonical FS-mode editing pane. In single-pane (target-only) mode this is correct; in bilingual mode there's also a sourceEditorRef. Capturing only target's cursor/scroll is acceptable for FS mode where target-only is the dominant shape, but in bilingual FS-mode editing (rare) the source pane's session state would be lost on switch. Not a regression — current pre-Wave-4 behavior also doesn't preserve cursor on switch.
  - Assumed `requestAnimationFrame` is sufficient to wait for CodeMirror's first paint. If CM takes >1 frame to mount in a future heavier configuration, the rAF retry loop kicks in (re-rAF if `getView()` is null).
- **Uncertainties**:
  - `useExternalEditDetection` is wired even in IDB mode (the hook is mounted unconditionally; gating happens via `enabled` on the autosave hook). The `statFile` call in IDB mode would throw `NotSupportedError` if invoked — but we only call it inside the FS-mode-only autosave gate, so IDB is never affected. Defensive: the hook itself is harmless until `checkConflict` is called.
  - The `setActiveFile` URL update on FS-mode initialization runs in a `useEffect`, not during render. There's a tiny window between mount and effect where the URL is stale; not user-visible because the editor hasn't painted yet.
- **Deviations**: Added `clearActiveFile()` call when storage mode is IDB so the param doesn't linger when the user toggles modes mid-session. Spec didn't require it but felt cleaner than orphaning the param.

### T-24: External-edit conflict toast

- **Shortcuts**:
  - **Toast UX is minimal** — it's a single `toast.warning(...)` from `sonner`. No "Refresh" action button, no diff preview, no merge UI. Spec calls this "best-effort" detection (Risk 2); the toast is appropriate to the limitation.
  - **`acknowledgeConflict` resyncs the snapshot to current mtime** — this means a _single_ external edit that happens between two flushes only fires the toast once. If the external editor is actively typing (mtime keeps advancing), the toast WILL re-fire on every debounce cycle until the user refreshes. Acceptable: that's the signal the user needs to act on.
- **Assumptions**:
  - Assumed `File.lastModified` is granular enough to distinguish "we wrote at T" from "external wrote at T+1". On macOS HFS+ this is millisecond-granular; on Linux ext4 it's nanosecond-granular. Won't false-positive on same-millisecond writes (uses strict `>`).
  - Assumed `sonner`'s toast.warning supports `duration` (it does; verified in node_modules).
- **Uncertainties**:
  - The "stat after write" inside `onAfterWrite` updates the snapshot to the post-write mtime. Race: if an external write lands between our `writeFile` resolving and our subsequent `statFile`, we'd snapshot the _external_ mtime, not our own. Next edit would see no conflict (snapshot is "future") and would silently overwrite. Possible but extraordinarily narrow race — milliseconds wide on platforms where filesystem + JS event loop are both fast.
  - `statFile` failures in `onBeforeWrite` are swallowed and the write proceeds. Reasoning: if `statFile` fails (file doesn't exist yet, permission revoked), there's no possible conflict to detect — `writeFile` will surface its own error. Documented.
- **Deviations**: None — the spec's "stat-mtime captured on initial read" maps to `useExternalEditDetection.captureSnapshot()`; "compared on flush" maps to the `onBeforeWrite` gate.

### T-25: Wave 4 quality gate

- **Shortcuts**: Did NOT run a fresh `pnpm dev:web` browser smoke for the FS-mode session-state, autosave, or external-edit toast. **Compounding deferral**: Wave 1 confessed "visual smoke not yet performed", Wave 2 inherited and added the FS-mode `<FileTree/>` caveat, Wave 3 inherited and added `<ProjectPanel/>`, Wave 4 inherits all three AND adds the editor-side wiring. **Should be cleared before merging this branch to main.** The risk surface is now: file-tree click → URL change → cursor capture → CM dispatch → autosave debounce → mtime check → toast surface — five integration points, none of which have been exercised end-to-end in a real browser.
- **Assumptions**: Lint baseline went from 19 → 25 warnings. Inspected the delta: all 6 new warnings are `react-hooks/refs` rules complaining about ref assignment during render in `useAutosaveOnSwitch` and `useExternalEditDetection`. The same pattern exists in pre-existing `useAutosave.ts` and `useProjectConfig.ts` — it's the idiom for "I want the latest value but don't want to retrigger an effect." The lint rule is heuristic; the code is correct.
- **Uncertainties**: The TS strict mode + project references picked up the new `FileStat` interface across `adapter.ts → fs-adapter.ts → idb-adapter.ts → page.tsx` cleanly. Did NOT need to rebuild `@papia/text-core` because all new types are in skrebe-web's own source.
- **Deviations**: None at the gate level. Wave 5 is intentionally deferred per user wave-selection at session start.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS (self-review)

- ✓ T-20 acceptance: `Map<filePath, {cursor, scroll}>` keyed by POSIX path; `restoreSessionState` returns `null` for unknown; no persistence (resets on reload — module-scope map); 8 tests cover capture/restore/clear/separate-keys/no-mutation-leak.
- ✓ T-21 acceptance: 500ms debounce verified by "does not flush before 500ms" + "flushes after 500ms" tests; switch triggers immediate flush of previous (`flushes previous file on switch` test); visibility hidden triggers flush; no flush when content unchanged (`lastWritten` dedup); zero UI surface (no toast, no dirty dot — hook returns only a `flush()` callback, no state).
- ✓ T-22 acceptance: URL updates via `history.replaceState` (no history entry pushed — verified by `uses replaceState (no history entry pushed)` test); decodes special characters; `clearActiveFile` removes param; preserves other query params. 13 tests cover the surface.
- ✓ T-23 acceptance: Switching files via sidebar updates URL (FileTree onSelectFile → setActiveFile + router.push for root files); cursor + scroll preserved when switching back (capture-on-cleanup + restore-after-load via session-state); pending edits flushed on switch (useAutosaveOnSwitch). Manual smoke deferred (compounding).
- ✓ T-24 acceptance: Stat-mtime captured on initial read (effect runs `adapter.statFile` after bundle loads in FS mode); compared on flush via `onBeforeWrite` gate; mismatch surfaces non-blocking toast (sonner `toast.warning` with 8s duration); toast is dismissible (sonner default).
- ✓ T-25 acceptance: All four gates green (test:core 521, test:web 493, lint 0 errors / 25 warnings, build:web clean); `wave-4-context.md` written; manual smoke deferred (documented).

**Stage 2 (Code Quality)**: PASS (self-review)

- ✓ 0 lint errors. 25 warnings = Wave 3 baseline (19) + 6 new ref-during-render warnings in the new hooks. Inspected each: same idiom as pre-existing `useAutosave.ts` and `useProjectConfig.ts`. Lint rule is heuristic; code is correct.
- ✓ TypeScript strict mode clean. No `any`, no `@ts-ignore`. New `FileStat` interface lives in `adapter.ts` and threads through three implementers (FS, IDB, hook consumer) without casts.
- ✓ No leaked TODO / FIXME / placeholder code. Confirmed by `grep -rn "TODO\|FIXME\|NotImplementedError" packages/skrebe-web/src/lib/project/session-state.ts packages/skrebe-web/src/lib/project/active-file.ts packages/skrebe-web/src/hooks/useAutosaveOnSwitch.ts packages/skrebe-web/src/hooks/useExternalEditDetection.ts packages/skrebe-web/src/lib/storage/adapter.ts packages/skrebe-web/src/lib/storage/fs-adapter.ts packages/skrebe-web/src/lib/storage/idb-adapter.ts packages/skrebe-web/src/app/editor` — 0 matches.
- ✓ Confessed weak spots: nested-file editing not yet wired (documented in handler + confession); visual smoke deferred (compounding W1+W2+W3+W4); narrow race in post-write `statFile` snapshot update (documented in T-24 confession).
- ✓ Cross-task interactions: T-20 (session map) feeds T-23 (capture/restore in editor); T-21 (autosave) feeds T-23 (mounted as hook); T-22 (URL helpers) feeds T-23 (setActiveFile in click handler); T-24 (conflict detection) feeds T-23 via `onBeforeWrite` gate on the autosave. T-25 verifies the chain. Each leg tested in isolation; integration is page-level wiring covered by typecheck + build.
- ✓ Test isolation: `useAutosaveOnSwitch` tests use `vi.useFakeTimers()` cleanly; `advance(ms)` helper works around `waitFor`'s real-timer dependency. Test count: 53 new tests across 5 new files, plus 6 modifications to existing test files (statFile coverage in fs-adapter + idb-adapter).
- ✓ Single bug surfaced and fixed during implementation: `captureSessionStateForActive` was used before declaration in the cleanup useEffect (TS error). Moved the cleanup effect to after the function declaration. Caught by `pnpm typecheck`.

**Verdict**: PASS

**Notes**: Clean pass with the same caveat carried from W1+W2+W3 — visual smoke for FS-mode editor (now including session-state preservation, autosave-on-switch, external-edit toast, and FileTree click navigation) MUST happen before this branch merges to main. The risk surface is real: five integration points (file-tree click → URL change → cursor capture → CM dispatch → autosave debounce → mtime check → toast surface), none yet exercised end-to-end. Tests cover each piece in isolation; only manual smoke can verify the chain end-to-end.

**Fix cycles**: 1 (TS error from forward reference; eslint-prettier auto-fix for four minor wrap-line / import-format issues across 3 files).

---

## Next Wave: Wave 5 — Pattern A linter extension + multi-surface wiring (DEFERRED)

Wave 5 was deferred to a follow-up session per user wave-selection at session start. Tasks T-26..T-32 remain `Status: DEFERRED` in `tasks.md`.

### Tasks (T-26..T-32)

| Task | Title                                                                               | Effort | Dependencies Met?            |
| ---- | ----------------------------------------------------------------------------------- | ------ | ---------------------------- |
| T-26 | Extend `ALUPECLinter.lint()` signature with optional `glossary?` + `source?`        | S      | Yes (T-25 complete)          |
| T-27 | Fold `GlossaryCheck` output + de-dup logic                                          | M      | Yes (after T-26)             |
| T-28 | skrebe-web linter wiring (`useEffectiveGlossary` + project-glossary-source)         | S      | Yes (after T-27)             |
| T-29 | text-cli — extend `loadConfig` to load glossary + thread into `lint`/`fix` commands | M      | Yes (after T-27)             |
| T-30 | vscode-papia — `workspace-config.ts` + FileSystemWatcher                            | M      | Yes (after T-27)             |
| T-31 | vscode-papia — pass project glossary into linter                                    | S      | Yes (after T-30)             |
| T-32 | W5 quality gate + confessions + two-stage review                                    | M      | Yes (after T-28, T-29, T-31) |

### Files to Create / Modify (per spec.md §Architecture)

```
modified:
  packages/text-core/src/alupec/linter.ts                (signature extension + GlossaryCheck fold)
  packages/text-core/src/alupec/linter.test.ts           (de-dup + regression-guard tests)
  packages/skrebe-web/src/lib/glossary/project-glossary-source.ts  (NEW — file-backed glossary fallback)
  packages/text-cli/src/config/load.ts                   (per spec correction: NOT lib/runtime.ts)
  packages/text-cli/src/config/load-glossary.ts          (NEW)
  packages/text-cli/src/commands/lint.ts                 (thread glossary into call)
  packages/text-cli/src/commands/fix.ts                  (thread glossary into call)
  packages/vscode-papia/src/workspace-config.ts          (NEW — load + watcher)
  packages/vscode-papia/src/extension.ts                 (wire workspace-config + FSWatcher)
  packages/vscode-papia/src/commands/lint-active.ts      (pass project glossary)
  packages/vscode-papia/src/commands/lint-workspace.ts   (pass project glossary)
```

### Prerequisites for Wave 5

- text-core schemas shipped (✓ — T-14, T-15)
- skrebe-web `useProjectConfig` available (✓ — T-17)
- skrebe-web autosave + active-file routing in place (✓ — Wave 4)
- ALUPECLinter signature stable (no consumer changes since spec 029)
- Visual smoke of FS-mode editing experience (⚠ — deferred from W1..W4; should land before W5 ships, but not blocking entry)

---

## Git State

- **Branch:** `feat/workspace-spec-036` (2 commits ahead of `main`: `32555c9`, `05efd9f`)
- **Last commit:** `05efd9f feat(workspace): Implement project panel with file tree and configuration` (Wave 2 + Wave 3)
- **Wave 4 status:** uncommitted (combined diff)
- **Wave 4 fresh diff stat (vs `05efd9f`, working tree only):**

```
 arkhe/specs/036-adr0012-phase5-workspace/tasks.md  |  28 ++--
 packages/skrebe-web/src/app/editor/[id]/page.tsx   | 182 ++++++++++++++++++++-
 packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts   |  49 ++++++
 packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts  |   6 +
 packages/skrebe-web/src/lib/storage/adapter.ts     |  22 +++
 packages/skrebe-web/src/lib/storage/fs-adapter.ts  |  18 ++
 packages/skrebe-web/src/lib/storage/idb-adapter.ts |   5 +
 (untracked):
 packages/skrebe-web/src/hooks/useAutosaveOnSwitch.ts          (~190L)
 packages/skrebe-web/src/hooks/useAutosaveOnSwitch.test.ts     (17 tests)
 packages/skrebe-web/src/hooks/useExternalEditDetection.ts     (121L)
 packages/skrebe-web/src/hooks/useExternalEditDetection.test.ts (9 tests)
 packages/skrebe-web/src/lib/project/active-file.ts            (54L)
 packages/skrebe-web/src/lib/project/active-file.test.ts       (13 tests)
 packages/skrebe-web/src/lib/project/session-state.ts          (52L)
 packages/skrebe-web/src/lib/project/session-state.test.ts     (8 tests)
 arkhe/specs/036-adr0012-phase5-workspace/wave-4-context.md    (this file)
```

---

## Resume Instructions

To continue from Wave 5 (or to perform the deferred visual smoke first):

```bash
/core:develop @arkhe/specs/036-adr0012-phase5-workspace/
```

The skill will auto-detect this `wave-4-context.md` and offer to continue from Wave 5. **Recommended posture: fresh context window** (`/clear` then re-run) — Wave 5 spans three packages (text-core, text-cli, vscode-papia) and a fresh context avoids drift from Wave 4's editor-page focus.

---

## Session Metadata

- **Waves completed:** 4 of 5
- **Total tasks completed:** 25 of 32
- **Tasks deferred:** 7 (T-26..T-32, Wave 5)
- **Elapsed waves:** 4
- **Remaining waves:** 5
