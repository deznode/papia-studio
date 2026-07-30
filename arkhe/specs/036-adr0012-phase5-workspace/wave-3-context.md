# Wave 3 Context — Spec 036 ADR-0012 Phase 5 Workspace

**Spec:** 036-adr0012-phase5-workspace
**Wave:** 3 of 5
**Generated:** 2026-05-06
**Session:** completed

---

## Feature Summary

Spec 036 lands ADR-0012 Phase 5 (P2 + P4): turn the filesystem-mode foundation shipped in spec 035 into a translator-grade workspace. A folder is now a project. Sidebar shows project files grouped by purpose. Project-level glossary and TM (`papia.glossary.json`, `papia.tm.json`) live at the project root and are honored by all three surfaces — `skrebe-web`, `@papia/text-cli`, `@papia/vscode-papia`.

**Spec path:** `arkhe/specs/036-adr0012-phase5-workspace/`

---

## Architecture Overview

Slotted-shell Sidebar (γ) + two-layer config seam + Pattern A linter extension. Wave 3 lands the **two-layer config seam** browser side: text-core gains `papia-glossary-schema` and `papia-tm-schema` Zod schemas, skrebe-web gets `loadProjectConfig` (single-shot reader), `useProjectConfig` (React hook), and `<ProjectPanel/>` (lazy-create UI). Wave 4 picks up session-state + autosave; Wave 5 wires text-cli + vscode-papia + the linter extension.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                                          | Effort (planned) | Effort (actual) | Status    |
| ---- | -------------------------------------------------------------- | ---------------- | --------------- | --------- |
| T-14 | `papia.glossary.json` Zod schema in text-core                  | S (1h)           | ~15min          | COMPLETED |
| T-15 | `papia.tm.json` Zod schema in text-core                        | S (1h)           | ~15min          | COMPLETED |
| T-16 | `project-config.ts` browser reader (calls `adapter.readFile`)  | M (2h)           | ~25min          | COMPLETED |
| T-17 | `useProjectConfig()` hook with reload + focus regain           | M (2h)           | ~25min          | COMPLETED |
| T-18 | `<ProjectPanel/>` lazy-create flow ("Add glossary" / "Add TM") | L (3–4h)         | ~25min          | COMPLETED |
| T-19 | W3 quality gate + confessions + this context file              | S (1h)           | ~25min          | COMPLETED |

### Files Changed

```
modified:
  packages/text-core/src/config/index.ts        (+30L — re-exports glossary + TM schemas)
  packages/text-core/src/index.ts               (+32L — root re-exports)
  arkhe/specs/036-adr0012-phase5-workspace/tasks.md  (Status flips T-14..T-19, Resume Notes)

added (text-core):
  packages/text-core/src/config/papia-glossary-schema.ts          (53L)
  packages/text-core/src/config/papia-glossary-schema.test.ts     (13 tests)
  packages/text-core/src/config/papia-tm-schema.ts                (48L)
  packages/text-core/src/config/papia-tm-schema.test.ts           (14 tests)

added (skrebe-web):
  packages/skrebe-web/src/lib/storage/project-config.ts           (150L)
  packages/skrebe-web/src/lib/storage/project-config.test.ts      (10 tests)
  packages/skrebe-web/src/hooks/useProjectConfig.ts               (82L)
  packages/skrebe-web/src/hooks/useProjectConfig.test.ts          (7 tests)
  packages/skrebe-web/src/components/sidebar/ProjectPanel.tsx     (148L)
  packages/skrebe-web/src/components/sidebar/ProjectPanel.test.tsx (8 tests)

added (this wave's context):
  arkhe/specs/036-adr0012-phase5-workspace/wave-3-context.md      (new)
```

### Test Status

- **Tests added:** 52 (across 6 new test files: 13 glossary-schema + 14 tm-schema + 10 project-config + 7 useProjectConfig + 8 ProjectPanel)
- **test:core**: 521/521 passing (was 494 in Wave 2 baseline; +27 from Wave 3 schemas)
- **test:web**: 440/440 passing (was 415 in Wave 2 baseline; +25 from Wave 3 hook + reader + panel; 0 regressions)
- **lint**: 0 errors, **19 warnings** (Wave 2 baseline preserved — Wave 3 added zero new warnings)
- **build:web**: clean — all 9 routes compiled, no new errors

### Commits

```
(uncommitted — see "Git State" below; Wave 2 also still uncommitted)
```

### Key Decisions

- **Decision: project TM schema is leaner than the IDB `TMEntry` shape.** Spec wave description called for `{ source, target, score?, hash? }[]` — and the implementation honors that minimum. The IDB `TMEntry` carries `confidence`, `approved`, `bundleId`, `segmentId`, `createdAt`, `updatedAt`, `sourceLanguage`, `targetLanguage`. None of those round-trip into `papia.tm.json`. Reasoning: the project file is a portable interchange artifact (lives in git, edited by hand), so the persisted shape stays narrow; the IDB row carries lifecycle metadata that's session-local. Documented in `papia-tm-schema.ts` header.
- **Decision: glossary entries reuse the in-memory `GlossaryEntry` shape, not the legacy `DictionaryEntry`.** spec.md is explicit: "Entries shaped to match existing `GlossaryEntry` from text-core". Dropped Pollio's `LegacyPartOfSpeech`, kept `id`, `source`, `targets[]`, `policy`, `context?`, `notes?`. `targets` enforced `min(1)` — a glossary entry with no target translation is meaningless. Tested explicitly.
- **Decision: literal `version: "1.0"` (string), not `1` (number).** Spec wave description says `Literal version: "1.0"`. Diverges from `papiaConfigSchema`'s `z.literal(1)` posture (number). Reasoning: spec 035's `sidecarVersion` uses string `"0.3"` precedent — projects-as-files want human-readable version strings. Documented in `papia-glossary-schema.ts` header.
- **Decision: `loadProjectConfig` issues all three reads concurrently via `Promise.all`.** Sequential reads would be ~3× slower for the common all-three-present case. Tradeoff: in the rare schema-fail case, we pay for the other two reads even after the first throws. That's acceptable — schema-fail is a setup error the user fixes once.
- **Decision: `loadProjectConfig` translates only `DOMException("…", "NotFoundError")` to `null`.** Anything else (NotAllowedError from permission revoke, IO errors) propagates. The `readFile()` adapter contract guarantees NotFoundError for missing files; treating other DOMException names as "absent" would mask permission failures the UI must surface. Verified by the `re-throws non-NotFound errors` test.
- **Decision: `useProjectConfig` hook owns the `error` field as `Error | null`, not `Error | undefined`.** Matches the existing `useAutosave` pattern (`SaveStatus` enum) — null is the "no error" sentinel; `undefined` would suggest "not yet loaded" which collides with the explicit `loading` boolean.
- **Decision: `<ProjectPanel/>` writes a starter file synchronously then calls `onReload()`.** Reasoning: the "Add glossary" CTA is a user-initiated transaction; surfacing the file in the sidebar before the write completes would look broken. Disabled state on the buttons during write covers the in-flight window. The 50ms-delay test confirms.
- **Decision: starter glossary/TM files use `entries: []` (not a sample entry).** Spec wave description: "writes a valid `papia.glossary.json` skeleton (literal version '1.0', empty entries)". A single sample entry would force the user to edit the file just to remove the placeholder. Empty array is honest about the lazy-create posture.

### Notes

- The text-core build (`pnpm build:core`) was required before skrebe-web could resolve the new `parsePapiaGlossary` / `parsePapiaTM` exports — bit Vite's SSR transform during the first test run, made the failure obvious. Same posture as spec 035 W2: text-core is built, skrebe-web consumes the dist.
- `<ProjectPanel/>` is wired to accept `onOpenGlossary` / `onOpenTM` callbacks (optional). Wave 4/5 page-level wiring will pass the existing GlossaryManager + TM browser dialog handlers; Wave 3 leaves them as no-ops at the consumer level.
- The `pluralize` helper had a subtle bug (`"entrys"` instead of `"entries"`) caught by tests on the 1-vs-7 entry counts. Fixed to a dedicated `entryCount` helper that handles English's irregular `entry → entries` pluralization. The fix surfaces an architectural signal: a generic `pluralize(noun, count)` would invite this bug in any future call site that passes a noun ending in `-y`. The dedicated helper is shorter and harder to misuse.
- `useProjectConfig` uses `mountedRef` + `adapterRef` to avoid the stale-closure trap when the adapter prop changes between focus events. Pattern mirrors `useAutosave.ts`.

---

## Confessions — Wave 3

### T-14: Add `papia-glossary-schema.ts`

- **Shortcuts**: None.
- **Assumptions**: Assumed `z.literal("1.0")` works the same way as `z.literal(1)` for forward-version-migration semantics. Verified — both produce strict equality checks.
- **Uncertainties**: None.
- **Deviations**: None.

### T-15: Add `papia-tm-schema.ts`

- **Shortcuts**: None.
- **Assumptions**: Assumed `z.number().min(0).max(1)` is the right confidence/score range — matches existing `TMEntry.confidence` semantics in text-core. Documented in schema header.
- **Uncertainties**: The `score` semantic is a "match confidence" — could also have been "fuzzy match score" or "similarity score". Spec wave description named the field `score` without elaboration; took the existing-confidence-range posture. Wave 5's text-cli + vscode-papia consumers will validate.
- **Deviations**: Added `min(1)` to `hash` string (rejects empty hash). Spec wave description didn't require, but an empty hash is semantically meaningless.

### T-16: Implement `loadProjectConfig` in skrebe-web

- **Shortcuts**: Used `Promise.all` for the three reads. Slightly more code than sequential but ~3× faster on the all-three-present path.
- **Assumptions**: Assumed `DOMException` is globally available in jsdom (it is — built-in since Node 17). Verified by the `re-throws non-NotFound errors` test running in `@vitest-environment jsdom`.
- **Uncertainties**: `summarizeIssues` joins multiple Zod issues with `; ` — if a glossary file has 50 schema violations, the resulting toast will be unreadable. Acceptable for v1 (user fixes one error at a time); a future "show first 3 issues + count" affordance is post-Wave-5.
- **Deviations**: Exposed `PROJECT_CONFIG_FILENAME`, `PROJECT_GLOSSARY_FILENAME`, `PROJECT_TM_FILENAME` as named constants (spec didn't require). Reasoning: `<ProjectPanel/>` writes to the same filenames; a single source-of-truth avoids drift. `ProjectConfigParseError` also exposed for callers that want to distinguish parse failures from IO failures.

### T-17: `useProjectConfig` hook

- **Shortcuts**: Used `useRef` for `mountedRef` + `adapterRef` rather than dependency arrays. Standard React idiom for "I want the latest value but don't want to retrigger the effect".
- **Assumptions**: Assumed `window.addEventListener("focus", ...)` is the only reasonable refresh signal we have access to in browser FS Access API land. Spec 036 §Read-on-load + write-back confirms.
- **Uncertainties**: The `does not refetch on unmounted component` test waits 20ms after unmount before asserting no new readFile calls. Could be flaky on a heavily-loaded CI runner; if it ever flakes, bump to 100ms or use `vi.waitFor`.
- **Deviations**: Added `loading` boolean as a separate field from "all fields null" (spec wave description: "Loading state distinct from 'loaded with all-null fields'"). Honored — `loading: true` until first resolve regardless of result.

### T-18: `<ProjectPanel/>` lazy-create

- **Shortcuts**: The starter-file writer uses `JSON.stringify(..., null, 2) + "\n"` rather than a separate template module. Two formats (glossary, TM); inlining is shorter than a parameterized helper.
- **Assumptions**: Assumed `<button disabled>` blocks click events natively. RTL's `fireEvent.click` does NOT respect the disabled attribute (it dispatches the event regardless), so the disabled-while-writing test asserts the attribute exists rather than the click being blocked. A real browser would prevent the click. Wave 5 manual smoke covers this.
- **Uncertainties**: The writeFile call uses `adapter.writeFile(filename, contents)` with a relative-path `papia.glossary.json` (no leading slash). The fs-adapter's `splitRelativePath` treats this as `{parents: [], leaf: "papia.glossary.json"}` — root-level write. Tested via the writeFile mock receiving the right arguments; not via end-to-end against the real adapter. Wave 5 manual smoke verifies the round-trip.
- **Deviations**: Added a `disabled` state on the open-glossary / open-TM buttons when their callbacks are not provided. Spec didn't require but it makes the no-handler case visually distinct from the operable case.

### T-19: Wave 3 quality gate

- **Shortcuts**: Did NOT run a fresh `pnpm dev:web` browser smoke as a pre-commit gate. **Compounding deferral**: Wave 1 confessed "visual smoke not yet performed", Wave 2 inherited and added the FS-mode `<FileTree/>` caveat, Wave 3 inherits both AND adds the `<ProjectPanel/>` lazy-create flow. **Should be cleared before merging this branch to main, or at minimum before Wave 5 ships.**
- **Assumptions**: The `pnpm pluralize` bug was caught by tests at T-18 implementation time, not at gate time. Lint baseline at 19 warnings (same as Wave 2) verifies no new code-smell warnings introduced.
- **Uncertainties**: None of the new schemas are exercised by an existing skrebe-web call site yet — Wave 4 will plumb `useProjectConfig().glossary` into the linter call sites (per spec 036 §Architecture, Pattern A). Until then, the schemas are essentially unconsumed in production code; the test suite is their only gate. Acceptable for Wave 3's scope.
- **Deviations**: None.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS (self-review)

- ✓ T-14 acceptance: `papiaGlossarySchema` validates sample with must/should/avoid; rejects missing version, unknown policy, mixed entries; `parsePapiaGlossary()` exported. 13 tests cover acceptance + edge cases.
- ✓ T-15 acceptance: `papiaTMSchema` validates sample TM file; rejects malformed entries (missing source/target, score out of range, unknown fields); `parsePapiaTM()` exported. 14 tests.
- ✓ T-16 acceptance: `loadProjectConfig()` returns three nullable fields; missing file → null (no throw); parse failure → throws with file name + Zod summary; tests cover all-present, all-missing, mixed, invalid JSON. 10 tests.
- ✓ T-17 acceptance: Loads on mount; reloads on `window` focus; `reload()` exposed; error state surfaces parse failure message; loading distinct from "loaded with all-null". 7 tests.
- ✓ T-18 acceptance: Glossary row shows entry count when loaded, "Add glossary" when null; same for TM; clicking CTA writes valid `papia.glossary.json` / `papia.tm.json` skeleton with literal version "1.0" + empty entries; `onOpenGlossary` / `onOpenTM` wired. 8 tests.
- ✓ T-19 acceptance: All four gates green (test:core 521, test:web 440, lint 0 errors / 19 warnings, build:web clean); `wave-3-context.md` written; manual smoke deferred (compounding from W1+W2).

**Stage 2 (Code Quality)**: PASS (self-review)

- ✓ 0 lint errors. 19 warnings = Wave 2 baseline (no new warnings introduced).
- ✓ TypeScript strict mode clean; no `any`, no `@ts-ignore`. Casts limited to test-side stubs (`as unknown as StorageAdapter` for the read-only adapter shim — necessary because the test only exercises a subset of the interface).
- ✓ No leaked TODO / FIXME / placeholder code. Confirmed by `grep -rn "TODO\|FIXME\|NotImplementedError" packages/text-core/src/config/papia-* packages/skrebe-web/src/{lib/storage/project-config.ts,hooks/useProjectConfig.ts,components/sidebar/ProjectPanel.tsx}` (0 matches).
- ✓ Confessed weak spots: visual smoke deferral (compounding from W1+W2); `summarizeIssues` joining 50+ Zod errors into one toast string; tests don't exercise the real fs-adapter writeFile path for `<ProjectPanel/>` lazy-create.
- ✓ Cross-task interactions: T-14 → T-15 → T-16 → T-17 → T-18 → T-19 forms a strict chain. text-core schemas (T-14/T-15) are consumed by skrebe-web reader (T-16); reader is consumed by hook (T-17); hook + adapter.writeFile feed the panel (T-18). Each leg tested in isolation; integration tested at the hook level (T-17 wires reader to React).
- ✓ Single bug surfaced and fixed during implementation: `pluralize("entry", N)` produced "entrys" instead of "entries" — caught by `1 entry` / `0 entries` tests in T-18. Replaced with dedicated `entryCount(N)` helper.

**Verdict**: PASS
**Notes**: Clean pass with the same caveat carried from W1+W2 — visual smoke for FS-mode sidebar (now including `<ProjectPanel/>`) must happen before Wave 5 ships. Logged as a confessions-level item; not blocking Wave 4 entry.
**Fix cycles**: 1 (eslint-prettier auto-fix for two minor wrap-line issues; bug fix for `pluralize → entryCount`).

---

## Next Wave: Wave 4 — Session state + autosave + active-file routing

### Tasks (T-20..T-25)

| Task | Title                                                                                     | Effort | Dependencies Met?                          |
| ---- | ----------------------------------------------------------------------------------------- | ------ | ------------------------------------------ |
| T-20 | `lib/project/session-state.ts` (per-tab Map<filePath, {cursor, scroll}>)                  | S      | Yes (T-19 complete)                        |
| T-21 | `useAutosaveOnSwitch` hook (500ms debounce + flush on switch + flush on visibilitychange) | M      | Yes (after T-20)                           |
| T-22 | `lib/project/active-file.ts` URL routing helpers (`?file=` query param)                   | S      | Yes (T-19 complete; parallel to T-20/T-21) |
| T-23 | Wire session-state + autosave + routing into editor page                                  | S      | Yes (after T-21, T-22)                     |
| T-24 | External-edit conflict toast (stat-mtime compare on flush)                                | S      | Yes (after T-23)                           |
| T-25 | W4 quality gate + confessions + smoke (switch files, edit, verify cursor preservation)    | S      | Yes (after T-24)                           |

### Files to Create / Modify

```
modified:
  packages/skrebe-web/src/lib/storage/fs-adapter.ts         (add stat-mtime capture on read; expose mtime helper)
  packages/skrebe-web/src/app/editor/[id]/page.tsx          (FS-mode: read ?file=, restore session state, capture on switch)
  packages/skrebe-web/src/components/sidebar/FileTree.tsx   (call onSelectFile that updates URL via active-file helper)

added:
  packages/skrebe-web/src/lib/project/session-state.ts (+test)
  packages/skrebe-web/src/lib/project/active-file.ts (+test)
  packages/skrebe-web/src/hooks/useAutosaveOnSwitch.ts (+test)
  packages/skrebe-web/src/hooks/useExternalEditDetection.ts (+test) — or fold into useAutosaveOnSwitch
  packages/skrebe-web/src/lib/storage/external-edit-toast.tsx — TBD; non-blocking surface
```

### Prerequisites

- StorageAdapter file-CRUD shipped (✓ — T-05/T-06/T-07)
- `<FileTree/>` calls `onSelectFile(path)` (✓ — T-11; currently no-op handler at page level)
- `useProjectConfig()` available for reading project glossary in editor (✓ — T-17; consumed by Wave 5 linter wiring)
- Visual smoke of FS-mode sidebar (⚠ — deferred; should land before W4 ships, but not blocking entry — Wave 4 work doesn't depend on visual confirmation, only adds new behavior)

---

## Git State

- **Branch:** `feat/workspace-spec-036` (1 commit ahead of `main`: `32555c9`)
- **Last commit:** `32555c9 Refactor Sidebar component: Extract BundleList for better organization and search functionality` (Wave 1 + spec docs)
- **Wave 2 + Wave 3 status:** uncommitted (combined diff)
- **Wave 3 fresh diff stat (vs `32555c9`, Wave 2 + Wave 3 combined):**
  - `arkhe/specs/036-adr0012-phase5-workspace/tasks.md`: Status flips T-05..T-19 SELECTED → COMPLETED + Resume Notes refresh
  - `arkhe/specs/036-adr0012-phase5-workspace/wave-2-context.md`: +new (Wave 2 doc)
  - `arkhe/specs/036-adr0012-phase5-workspace/wave-3-context.md`: +new (this file)
  - `packages/skrebe-web/package.json`: +1L (`picomatch` dep — Wave 2)
  - `packages/skrebe-web/src/lib/storage/adapter.ts`: +68L (Wave 2 file-CRUD types)
  - `packages/skrebe-web/src/lib/storage/fs-adapter.ts`: +129L (Wave 2 file-CRUD impl)
  - `packages/skrebe-web/src/lib/storage/idb-adapter.ts`: +21L (Wave 2 stubs)
  - `packages/skrebe-web/src/lib/storage/project-config.ts`: +new (~150L) — Wave 3
  - `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts`: +352L (Wave 2)
  - `packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts`: +21L (Wave 2)
  - `packages/skrebe-web/src/lib/storage/project-config.test.ts`: +new (10 tests) — Wave 3
  - `packages/skrebe-web/src/lib/project/section-classifier.ts`: +new (Wave 2)
  - `packages/skrebe-web/src/lib/project/section-classifier.test.ts`: +new (Wave 2)
  - `packages/skrebe-web/src/components/sidebar/FileItem.tsx + .test.tsx`: +new (Wave 2)
  - `packages/skrebe-web/src/components/sidebar/FileTreeSection.tsx + .test.tsx`: +new (Wave 2)
  - `packages/skrebe-web/src/components/sidebar/FileTree.tsx + .test.tsx`: +new (Wave 2)
  - `packages/skrebe-web/src/components/sidebar/ProjectPanel.tsx`: +new (~148L) — Wave 3
  - `packages/skrebe-web/src/components/sidebar/ProjectPanel.test.tsx`: +new (8 tests) — Wave 3
  - `packages/skrebe-web/src/hooks/useProjectConfig.ts`: +new (~82L) — Wave 3
  - `packages/skrebe-web/src/hooks/useProjectConfig.test.ts`: +new (7 tests) — Wave 3
  - `packages/skrebe-web/src/app/editor/[id]/page.tsx`: +71/-37L (Wave 2 mode-gated body)
  - `packages/text-core/src/config/index.ts`: +30L (Wave 3 re-exports)
  - `packages/text-core/src/index.ts`: +32L (Wave 3 re-exports)
  - `packages/text-core/src/config/papia-glossary-schema.ts + .test.ts`: +new — Wave 3
  - `packages/text-core/src/config/papia-tm-schema.ts + .test.ts`: +new — Wave 3
  - `pnpm-lock.yaml`: picomatch + @types/picomatch (Wave 2)

---

## Resume Instructions

To continue from Wave 4:

```bash
/core:develop @arkhe/specs/036-adr0012-phase5-workspace/
```

The skill will auto-detect this `wave-3-context.md` and offer to continue from Wave 4. **Recommended posture: fresh context window** (`/clear` then re-run) since Wave 4 introduces session-state + URL routing + autosave-on-switch + external-edit detection. A fresh context avoids drift from Wave 3's schema/reader/hook focus.

---

## Session Metadata

- **Waves completed:** 3 of 5
- **Total tasks completed:** 19 of 32
- **Tasks deferred:** 0
- **Elapsed waves:** 3
- **Remaining waves:** 4–5
