# Reuse Matrix — `@papia/skrebe-editor` Extraction (Phase 0)

**Spec:** 051-skrebe-editor-embeddable
**Generated:** 2026-06-05 (code-explorer pass, evidence-based)
**Status:** Resolves spec Open Question Q1 (reuse matrix with line citations)

> Classifications: **REUSE** (move verbatim) · **ENHANCE** (move + modify to cut a coupling) ·
> **MOVE** (mechanical relocation) · **CREATE** (new). All citations are real `file:line` refs.

---

## ⚠️ Key divergences from the spec's assumptions

1. **`page.tsx` is ~2961 lines, not ~780.** The orchestrator surface (Wave 3 risk) is ~4× larger than the spec estimated. The `useSkrebeController` extraction is materially bigger.
2. **`page.tsx` owns FS-mode (folder storage) orchestration** the spec never mentioned: `useProjectConfig` (l.232), `useExternalEditDetection` (l.387), `useAutosaveOnSwitch` (l.527), `activeFilePath` (l.265), `adapter.loadByPath` (l.337). **Scope decision needed:** is FS mode part of the embeddable editor, or does it stay as host chrome? Folding it in expands the seam well beyond `BundleStore`.
3. **Q3 (glossary) — the design doc's plan needs correction.** `useEffectiveGlossary` reaches into Dexie directly via `useLiveQuery` (`db.installedPresets`, `db.globalGlossary`, `settingsService`) at `useEffectiveGlossary.ts:154-166`. Adding an `override` param to the _hook_ does not decouple it. Recommended instead: **export the pure merge functions** (`mergeGlossaries` l.107, `orderPresets` l.80) into the package; **keep the live `useEffectiveGlossary` hook in skrebe-web.** Self-contained mode then needs its own glossary-loading story through `BundleStore`.
4. **Q6 partially negative.** `BundleListItem` is NOT in `@papia/text-core` — it's in `skrebe-web/src/types.ts:15`. `SuggestionResult` does not exist as a named export anywhere (closest: `SuggestionCandidate`, `text-core/src/index.ts:48`). The package must redefine/move these.
5. **Build precedent:** prefer **tsup** (as `text-cli` uses, `text-cli/tsup.config.ts`) over `tsc` because the package ships React/JSX, not plain TS.

---

## Summary table

| File                                 | Class   | Blockers | Key citation                                                             |
| ------------------------------------ | ------- | -------- | ------------------------------------------------------------------------ |
| `Editor.tsx`                         | REUSE   | 0        | clean: `@codemirror/*` + `@papia/text-core` only                         |
| `SplitView.tsx`                      | ENHANCE | 1        | `useIsMobile` from `@/hooks/useIsMobile:13` → co-move                    |
| `EditorView.tsx`                     | ENHANCE | 3        | `translationService:20`, `TranslationMemoryService:22`, `quota-store:23` |
| `IssuesPanel.tsx`                    | REUSE   | 0        | prop-driven; `@papia/text-core` types only                               |
| `IssueRow.tsx`                       | REUSE   | 0        | leaf                                                                     |
| `ReviewLogPanel.tsx`                 | REUSE   | 1(type)  | `FilterValue`/`ReviewLogStats` from `useReviewLog:5` (travels with hook) |
| `ReviewEventRow.tsx`                 | REUSE   | 0        | pure display                                                             |
| `GlossaryPanel.tsx`                  | ENHANCE | 1(type)  | `EffectiveGlossaryEntry`/`EntryOrigin` from `useEffectiveGlossary:7`     |
| `GlossaryEntryForm.tsx`              | REUSE   | 0        | `@papia/text-core` + `nanoid`                                            |
| `VersionHistoryPanel.tsx`            | ENHANCE | 1(type)  | `DiffSegment` from `useVersionHistory:6`                                 |
| `SaveIndicator.tsx`                  | REUSE   | 0        | self-contained                                                           |
| `lib/editor/extensions.ts`           | REUSE   | 0        | pure CodeMirror                                                          |
| `lib/editor/lint-decorations.ts`     | ENHANCE | 1        | circular: imports `components/AnnotationTooltip:23`                      |
| `lib/editor/segment-decorations.ts`  | REUSE   | 0        | pure CM6                                                                 |
| `lib/editor/glossary-decorations.ts` | REUSE   | 0        | pure CM6                                                                 |
| `lib/editor/glossary-completion.ts`  | REUSE   | 0        | pure CM6                                                                 |
| `lib/editor/glossary-gaps.ts`        | REUSE   | 0        | pure logic                                                               |
| `lib/editor/tm-gutter.ts`            | REUSE   | 0        | pure CM6                                                                 |
| `lib/editor/proofread-overlay.ts`    | ENHANCE | 1        | pulls `lib/proofread/` subtree (`stale-detector`)                        |
| `lib/editor/proofread-apply.ts`      | REUSE   | 0        | siblings only                                                            |
| `lib/editor/proofread-events.ts`     | REUSE   | 0        | pure constants                                                           |
| `hooks/useAnnotations.ts`            | REUSE   | 0        | fully parameterized                                                      |
| `hooks/useSegments.ts`               | REUSE   | 0        | bundle + callbacks as params                                             |
| `hooks/useReviewLog.ts`              | REUSE   | 0        | reviewLog array as param                                                 |
| `hooks/useVersionHistory.ts`         | ENHANCE | 1        | `lib/storage/versions:12-13` helpers (pure, relocate)                    |
| `hooks/useEffectiveGlossary.ts`      | ENHANCE | 2        | direct `db` + `settingsService`; **keep hook in web, export pure fns**   |
| `hooks/useAutosave.ts`               | REUSE   | 0        | generic `<T>`, onSave injected                                           |
| `hooks/useTMIngestion.ts`            | ENHANCE | 1        | `TranslationMemoryService:6` (Dexie) → inject callbacks                  |
| `hooks/useProofread.ts`              | ENHANCE | 1        | `proofreadService` default `:467` → require injection                    |
| `hooks/useSuggestions.ts`            | ENHANCE | 2        | `fetchAISuggestions:11` + module-global `suggestionBridge:13`            |

---

## page.tsx state inventory (W3-1/W3-2 surface)

**Next.js / routing (STAYS in skrebe-web):** `useParams`/`useRouter` (l.4, 128-130).

**Core document state (→ `useSkrebeController`):** `bundle` (l.140), `variant` (l.141), `loading` (l.144), `error` (l.145), `activeRightPanel` (l.148), `activeAnnotationId`/`currentIssueIndex` (l.157-160), `targetViewEpoch` (l.258), dirty-tracking refs (l.272-282), `pendingPaneRemoval`/`pendingModeConvert` (l.285-296), `sourceView` pref (l.648-656), proofread run options (l.673-674), `popoverAnchor` (l.2107-2112). Editor refs: `sourceEditorRef`/`targetEditorRef` (l.249), `proofreadBridgeHandlersRef` (l.1808-1815).

**FS-mode state (SCOPE DECISION — host chrome vs. package):** `activeFilePath` (l.265), `activeFilePathRef` (l.268), `useProjectConfig` (l.232), `useExternalEditDetection` (l.387), `useAutosaveOnSwitch` (l.527).

**Sub-hooks called:** `useEffectiveGlossary` (l.227), `useAutosave` (l.569), `useAnnotations` (l.593), `useProofread` (l.675), `useDictionaryContext` (l.695), `useSuggestions` (l.706), `useVersionHistory` (l.722), `useReviewLog` (l.734), `useTMIngestion` (l.1015), `useSegments` (l.1047).

**Direct storage (host responsibility / through BundleStore):** `db` (l.52), `UserWordService` (l.53), `addReviewEvent` (l.55), `pruneVersions` (l.56), `exportMarkdown` (l.57), `GlobalGlossaryService` (l.87), `useStorageAdapter` (l.135), `adapter.load/save/rename` (l.337-346, 571-578, 835-839).

**No direct `/api/*` fetch in page.tsx** — all through `translationService`/`suggestService`/`proofreadService`. Settings arrive via `useSettings` (l.93,133) and flow to children as props only.

---

## SettingsContext map

Defined `context/SettingsContext.tsx:37`; provider at `app/(app)/layout.tsx`. **`page.tsx:93,133` is the ONLY consumer among the moved surface.** No moved component/hook calls `useSettings()` directly — all settings reach them as props/params already. **`SettingsContext` stays entirely in skrebe-web.** Values used: `autosaveInterval`, `alupecEnabled`/`glossaryEnabled`/`strictSpec`, `aiProvider`/`aiModel`, `tmFuzzyThreshold`, `lineNumbers`.

---

## Q3 — useEffectiveGlossary (detailed)

Signature `useEffectiveGlossary(bundleGlossary):EffectiveGlossaryEntry[]` (l.151-153). The merge (`mergeGlossaries`, l.107) layers: **(1) installed presets** `db.installedPresets.toArray()` (l.155) → **(2) global glossary** `db.globalGlossary.toArray()` (l.156) → **(3) per-bundle** `bundleGlossary` (l.165); preset priority via `settingsService.getPresetPriorityOrder()` (l.157) is an intra-preset tie-break, not a 4th layer. Direct Dexie imports: `dexie-react-hooks`/`db` (l.25-26), `settingsService` (l.27).
**Resolution:** export pure `mergeGlossaries` + `orderPresets` + types from package; keep the live hook in skrebe-web. Self-contained mode loads its glossary layers via `BundleStore` (new method) and calls the exported pure merge.

---

## Q6 — type exports (ground truth)

- `DocumentBundle` ✅ `text-core/src/index.ts:9`
- `GlossaryEntry`/`GlossaryPolicy` ✅ `text-core/src/index.ts:57-64`
- `DialectPreference` ✅ `text-core/src/index.ts:78`
- `BundleListItem` ❌ not in text-core — `skrebe-web/src/types.ts:15`
- `SuggestionResult` ❌ does not exist; closest `SuggestionCandidate` `text-core/src/index.ts:48`

---

## Build manifest precedent

`text-cli/tsup.config.ts`: tsup, esm, `noExternal:[/^@papia\//]`, `publishConfig.access:public`. `text-core`/`llm-core`: plain `tsc`, `type:module`, dual exports, `private:true`.
**For skrebe-editor:** tsup with `jsx:react-jsx` + d.ts; `react`/`react-dom`/`@codemirror/*`/`@uiw/react-codemirror` as **peerDeps**; `@papia/text-core` as dep; `@papia/llm-core` as dep of `/ai` subpath; `dexie` optional peer for `/dexie`.
