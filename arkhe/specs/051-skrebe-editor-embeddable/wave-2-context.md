# Wave 2 Context — Move the tree + cut couplings

**Spec:** 051-skrebe-editor-embeddable · **Plan:** `plan.md` · **ADR:** ADR-0024
**Wave:** 2 of 5 · **Completed:** 2026-06-06 · **Status:** ✅ COMPLETE

---

## Feature summary

Extract Skrebe's open-document editing surface into a publishable
`@papia/skrebe-editor` React package (controlled mode, v0.1). The host
(`skrebe-web`) keeps the filesystem/workspace shell and consumes the editor in
controlled mode for both IDB and FS.

## Architecture (this wave's slice)

Wave 2 relocates the **component tree + CM6 extension layer** into the package
and cuts every skrebe-web coupling the reuse matrix flagged, so the package's
open-document surface resolves entirely within itself (`@codemirror/*` +
`@papia/text-core` + siblings). No controller yet — that's W3.

**Load-bearing strategy decision — COPY, not `git mv`.** The wave is a
_strangler_ extraction: source files are **copied** into the package, and the
host keeps its working copies so `skrebe-web` stays green through W2–W3. W4/T-17
deletes the orphaned host copies when `page.tsx` is rewired to `<SkrebeEditor>`.
This was forced by two facts the matrix surfaced mid-wave:

- `useIsMobile` is used app-wide in the host (Header, UserMenu, Marketplace,
  Dictionary…) — it cannot be moved out, only copied in.
- `lib/proofread/` is **shared**: `stale-detector` / `accept-all` / `rule-labels`
  / `types` are also imported by host-retained proofread-rail components
  (`ProofreadPopover`, `ProposalCard`, `ProposalRail`, `ProposalSheet`) + `page.tsx`,
  which are NOT part of the embeddable editor.

Copy keeps every wave boundary a working repo and matches the plan's risk
posture (the `build:web` gate lives in W4, not W2). The W2 gate is "the
**package** builds/typechecks", which it does.

## Completed tasks

| Task | Title                                                            | Effort | Evidence                                                                                                                                                                                                                  |
| ---- | ---------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-06 | Move `Editor.tsx` + pure CM6 extensions                          | M      | `src/components/Editor.tsx` + `src/editor/{extensions,segment-decorations,glossary-decorations,glossary-completion,glossary-gaps,tm-gutter,proofread-overlay,proofread-apply,proofread-events}.ts`; `tsc --noEmit` exit 0 |
| T-07 | Break `lint-decorations ↔ AnnotationTooltip` circular ref        | M      | Extracted `src/editor/suggestion-bridge.ts`; `AnnotationTooltip` imports `../editor/suggestion-bridge` (NOT lint-decorations); graph is a DAG                                                                             |
| T-08 | Relocate `proofread-overlay` + `lib/proofread` subtree           | M      | `src/editor/proofread-overlay.ts` + `src/proofread/{stale-detector,types}.ts`; local `ProofreadProposal` keeps `.` graph llm-core-free; tsc clean                                                                         |
| T-09 | `SplitView`/`EditorView` inject services + co-move `useIsMobile` | M      | `EditorView` imports **0** skrebe-web services (`onAutoTranslate` seam); `SplitView` resolves `../hooks/useIsMobile`; residual `@/` grep → NONE                                                                           |
| T-10 | Move panels (+ children + `ui/`)                                 | M      | 18 component files incl. `SaveIndicator` (prop-driven `{ status }`, REUSE), hook-owned types co-moved to `src/lib/types.ts`; tsc clean                                                                                    |
| T-11 | Confirm `SettingsContext` stays in host                          | S      | `! grep -rE "useSettings\|SettingsContext" src` → no matches                                                                                                                                                              |
| T-12 | Ship self-contained `styles.css`                                 | S      | `@tailwindcss/cli` compiles `src/styles.css` → `dist/styles.css` (37.9 KB): `.skrebe-editor`-scoped tokens + `@theme` mapping + CM6 component CSS + utilities, **no preflight**                                           |

## Quality gates (fresh evidence)

| Gate                  | Result | Evidence                                                                                                             |
| --------------------- | ------ | -------------------------------------------------------------------------------------------------------------------- |
| 1 Task completion     | ✅     | tasks.md: T-06..T-12 `COMPLETED` (table + per-task)                                                                  |
| 2 File evidence       | ✅     | 35 new `src/` files; 4 modified (eslint.config.js, package.json, styles.css, tsup.config.ts) + pnpm-lock             |
| 3 Tests green         | ✅     | `vitest run`: **2 files, 23 tests passed** (exit 0); `tsc --noEmit` exit 0; `eslint src` exit 0; `pnpm build` exit 0 |
| 4 No placeholders     | ✅     | `grep -rnE "TODO\|FIXME\|NotImplementedError\|XXX" src` → none                                                       |
| 5 Acceptance criteria | ✅     | per-task evidence above                                                                                              |
| 6 Confessions         | ✅     | below                                                                                                                |

**NFR-1 (build-graph):** `dist/index.js` has **0** `@papia/llm-core` imports;
`dist/adapters/ai.js` imports `toGlossaryContext` from `@papia/llm-core` (the
only seam). The proofread chain reachable from `.` uses a package-local
`ProofreadProposal` type, so even type-position llm-core is absent from `.`.

**New dependencies:** runtime — `fast-diff@^1.3.0` (proofread-overlay),
`lucide-react@^1.16.0` + `sonner@^2.0.7` (EditorView/SaveIndicator/IssueRow);
dev — `@tailwindcss/cli` + `tailwindcss@^4.1.18` (styles compile),
`eslint-plugin-react-hooks@^7.0.1` (package now ships React).

---

## Confessions — Wave 2

### T-06: Move Editor + CM6 extensions

- **Shortcuts**: Relocated via `cp` + scripted import rewrites rather than hand
  re-authoring; verified by `tsc --noEmit` resolving every import + `eslint`.
- **Assumptions**: The package mirrors skrebe-web's `editor/`↔`proofread/`
  sibling layout, so `extensions.ts`'s `../proofread/stale-detector` import
  survives the move unchanged.
- **Uncertainties**: None — pure CM6 + text-core.
- **Deviations**: **COPY, not move** (see Architecture). The host's
  `lib/editor/*` + `components/Editor.tsx` are untouched and still consumed by
  `page.tsx`; W4 deletes them. `verbatimModuleSyntax: true` (stricter than
  skrebe-web) forced `type`-only modifiers on `DecorationSet` imports in 3 files.

### T-07: Break the circular ref

- **Shortcuts**: None.
- **Assumptions**: `suggestionBridge` stays a module-global mutated by the host
  `useSuggestions` hook; W3/T-15 removes the global via injection. Extraction is
  purely structural — runtime contract unchanged.
- **Uncertainties**: None.
- **Deviations**: None. Cycle broken by hoisting `suggestionBridge` into a leaf
  module (`editor/suggestion-bridge.ts`); both `lint-decorations` and
  `AnnotationTooltip` now import _down_ into it (DAG).

### T-08: Relocate proofread overlay + subtree

- **Shortcuts**: Copied only the slice the `.` graph needs —
  `proofread-overlay` + `stale-detector` + a **minimal local** `proofread/types.ts`.
  `accept-all` / `rule-labels` and the full reducer-state surface were **not**
  copied; they belong to the host proofread rail + the W3 `useProofread` hook.
  The host's `lib/proofread/__tests__` were not ported.
- **Assumptions**: A package-local `ProofreadProposal` / `ProofreadCategory`
  (hand-declared, structurally identical to llm-core's
  `z.infer<typeof proofreadProposalSchema>`) is acceptable to keep the `.` graph
  free of `@papia/llm-core` even in type position (NFR-1).
- **Uncertainties**: **Type drift risk** — if llm-core's schema gains a field the
  overlay needs, the local copy must be updated by hand. Flagged for W3/W5.
- **Deviations**: `proofread-overlay`'s `.cm-proofread-*` styling ships with the
  JS via `EditorView.baseTheme` (not external CSS), so T-12 did not need to
  re-home those rules.

### T-09: SplitView/EditorView inject services

- **Shortcuts**: None.
- **Assumptions**: The "AI Draft" orchestration (TM lookup + LLM + quota) is a
  **host** responsibility in controlled mode, so it is injected as a single
  high-level `onAutoTranslate(sourceText, variant) => Promise<AutoTranslateResult>`
  callback rather than three low-level service functions. Quota-set moved into
  the host callback; `translateOptions` / `tmFuzzyThreshold` props dropped (the
  host closes over them).
- **Uncertainties**: `onAutoTranslate` is a **richer** seam than the public
  `TranslateAdapter` (T-02), which returns a plain string. The two AI-translate
  shapes must be reconciled in W3/T-16 (presence-gating) + W4/T-18 (adapter
  wiring). `EditorView`'s `variant` uses the package-local `Variant`
  (`"Sotavento"|"Barlavento"`), NOT the public `DialectPreference`
  (`"sotavento"|"barlavento"|"general"`) — casing differs; reconciliation is a
  W3 controller concern.
- **Deviations**: More opinionated than the matrix's literal "inject
  translationService/TMService/quota-store", but cleaner and controlled-mode
  correct. The host page (untouched) still uses the old `EditorView` until W4.
  Affordances are now **presence-driven** (`onAutoTranslate` absent → no AI-draft
  button/CTA), an early down-payment on FR-006.

### T-10: Move panels

- **Shortcuts**: None — the transitive closure was followed (panels pulled in
  `IssuesBadge`, `VersionRow`, `InlineDiff`, `RestoreDialog`, `ui/Modal`,
  `ui/ConfirmDialog` beyond the matrix's named list).
- **Assumptions**: Hook-owned types (`FilterValue`/`ReviewLogStats`/`DiffSegment`)
  live in a neutral `src/lib/types.ts` so they have a single home across the move;
  W3 hooks will import them from there rather than redefining. `GlossaryPanel`'s
  `EffectiveGlossaryEntry`/`EntryOrigin` reuse the W1 `glossary/merge.ts` exports.
- **Uncertainties**: None.
- **Deviations**: `SaveIndicator` kept verbatim (REUSE) with its own inline
  `"idle"|"saving"|"saved"|"error"` status type; it renders nothing for the
  public `"host-managed"` value (documented, FR-007).

### T-11: SettingsContext stays in host

- **Shortcuts/Assumptions/Uncertainties/Deviations**: None. Verification-only;
  grep confirms zero `useSettings`/`SettingsContext` references in the package.

### T-12: Self-contained styles.css

- **Shortcuts**: Tokens + `@theme` mapping + CM6 component CSS were extracted
  programmatically from `skrebe-web/globals.css` (lines 15–76, 81–120, 288–334,
  395–880), not hand-retyped.
- **Assumptions**: For an embedded widget the right reading of Q4
  ("root-class-scoped utilities + token defaults") is: scope the **token values**
  to `.skrebe-editor` (host-overridable), **omit Tailwind preflight** (never reset
  the host DOM), and ship **global utility class names** whose resolved values
  come from the scoped tokens via `@theme inline`. Literal per-utility selector
  prefixing is impractical with bare classNames in Tailwind v4.
- **Uncertainties**: Full FR-009 ("a bare consumer renders styled") can only be
  end-to-end verified once the `SkrebeEditor` wrapper (which adds the
  `.skrebe-editor` root) exists in **W3 (T-14/T-16)**. Verified so far by
  compiled-output inspection: `dist/styles.css` contains `.skrebe-editor`
  scoped light+dark tokens, `--color-*` theme mapping, `.flex`/`.text-primary`
  utilities, the `no-scrollbar` custom utility, the `.cm-*` component CSS, and
  **no** global `*` preflight reset.
- **Deviations**: tsup `onSuccess` changed from `cp src/styles.css dist/styles.css`
  to a real `tailwindcss` compile.

### Wave-wide

- **No new unit tests.** W2 is mechanical relocation + import-cutting; coverage
  is `tsc --noEmit` resolving all imports + the 23 W1 tests staying green.
  Component tests (jsdom + `@testing-library/react`) land in **W3** with the
  controller, per the W1 setup note. The one genuine logic change —
  `EditorView`'s `onAutoTranslate` seam — is **not** unit-tested yet (flagged for
  W3/W4). `vitest.config.ts` remains `node` env (no `*.test.tsx` yet).

---

## Wave Review Result

**Mode:** inline self-review (Step 4.1e is Tier 2; wave is mechanical moves +
import-cutting, package-scoped).

**Stage 1 — Spec compliance:** PASS. Every W2 task's acceptance criteria has
file:line + command evidence above. FR-007 (`SaveIndicator` prop-driven, REUSE)
and FR-009 (self-contained styles, no host Tailwind config) are met at the
package level; FR-009's "bare consumer renders styled" is gated on the W3
wrapper (confessed). NFR-1 verified by build-graph grep. No out-of-scope work
(no controller, no host-page changes — correctly deferred to W3/W4).

**Stage 2 — Code quality:** PASS with notes carried forward. (1) `EditorView`'s
`onAutoTranslate` is richer than the public `TranslateAdapter` — reconcile in
W3/T-16 + W4/T-18. (2) Local `ProofreadProposal` can drift from llm-core's
schema — keep an eye in W3/W5. (3) `Variant` vs `DialectPreference` casing
mismatch must be reconciled by the controller (W3). Lint clean (react-hooks
plugin added); the 23 existing tests are meaningful and green.

**Verdict:** APPROVED (with the three W3/W4 carry-forward notes).

---

## Git state

- **Branch:** `feat/051-skrebe-editor-embeddable`
- **Last commit:** `13689f6` (docs only — **W1 and W2 code are both uncommitted**)
- **New files (35 under `src/`):** `components/` (16 + `ui/Modal`, `ui/ConfirmDialog`),
  `editor/` (11 incl. new `suggestion-bridge.ts`), `proofread/` (`stale-detector.ts`,
  new `types.ts`), `hooks/useIsMobile.ts`, `lib/` (`suggestion-source.ts`,
  `utils.ts`, new `types.ts`).
- **Modified:** `package.json` (deps + `build:css`), `tsup.config.ts` (Tailwind
  compile), `eslint.config.js` (react-hooks), `src/styles.css` (stub → real
  source), `pnpm-lock.yaml`.

> No commit was made — per repo convention, commit only on explicit request.

---

## Next wave — Wave 3 (Controller extraction — highest risk)

Depends on W2. SELECTED tasks:

| Task | Title                                                                | Effort |
| ---- | -------------------------------------------------------------------- | ------ |
| T-13 | Extract `useSkrebeController` (open-document state, latestRef guard) | L      |
| T-14 | Imperative ref `get/setViewState`                                    | M      |
| T-15 | Inject services into open-document hooks (kill module-global bridge) | L      |
| T-16 | Feature-flag gating + AI presence rendering                          | M      |

**W3 setup notes:**

- Switch `vitest.config.ts` env `node → jsdom`; add `jsdom` +
  `@testing-library/react` devDeps (component + controller tests arrive now).
- Reconcile `Variant` ↔ `DialectPreference` at the controller boundary.
- Reconcile `onAutoTranslate` (rich) ↔ `TranslateAdapter` (string) under T-16.
- T-15 removes the `suggestionBridge` module-global (extracted in T-07) via
  injection; bring in the REUSE hooks (`useAnnotations`/`useSegments`/`useReviewLog`/
  `useAutosave`) + `lib/proofread/accept-all`,`rule-labels` if the controller needs them.

## Resume

```
/core:develop @arkhe/specs/051-skrebe-editor-embeddable/
```
