# Kriolu Proofread Mode — Component Reuse Matrix

**Spec:** 050-proofread-mode
**Analysis Date:** 2026-06-01

---

## Summary

| Decision | Count | Components                                                                                                                                                                                                                                                                          |
| -------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 9     | `InlineDiff`, `WorkbenchShell`, `Modal` (fullscreen variant), `BottomSheet`, `lint()` + `Annotation`, `useEffectiveGlossary`, `resolveEffectiveGlossary`, `useDictionaryContext`, `model-factory.getModel()`                                                                        |
| ENHANCE  | 6     | `useWorkbenchShortcuts` (add y/n/j/k), `applyCandidateInEditor` (paragraph-hash staleness), `useSuggestions` cache pattern (per-paragraph), `editor/[id]/page.tsx` (monolingual branch), `DocumentBundle` (`mode` field), `IssuesPanel` ("Proofread paragraph" CTA)                 |
| CREATE   | 9     | `proofread-prompt.ts`, `proofread-schema.ts`, `/api/proofread/route.ts`, `useProofread` reducer, `ProposalRail` + `ProposalCard`, `ProofreadToolbar`, `proofread-overlay.ts` (CM6 inline diff), `segment-paragraphs.ts` + `paragraph-hash.ts`, `eval/proofread/runner-proofread.ts` |

Spec 050 is **a new editor mode + a new AI surface**, not a data-model change. ADR-0021 prompt-cache invariance is preserved because the proofread route follows the same XML-envelope discipline as `/api/translate`. The monolingual mode is detected/derived rather than a schema migration — `DocumentBundle.source` is already optional, so an additive `mode?: "monolingual" | "bilingual"` flag covers the explicit-opt-in case without breaking existing bundles.

---

## REUSE — Use Existing As-Is

### `InlineDiff`

**Location:** `packages/skrebe-web/src/components/InlineDiff.tsx:18-61`
**Current Purpose:** Renders char-level diff segments (`fast-diff` output) as `<del>` + `<ins>` + neutral spans. Used by `VersionHistoryPanel` for translation history.
**Why Reuse:** Same visual primitive needed inside each `ProposalCard`. Accepts `DiffSegment[]` directly; no API change required.

### `WorkbenchShell`

**Location:** `packages/skrebe-web/src/components/workbench/WorkbenchShell.tsx:1-48`
**Current Purpose:** Generic `[toolbar][sidebar 236][list 360][detail 1fr]` layout. Already used by Dictionary (spec 047/048) and Glossary (spec 049) workbenches.
**Why Reuse:** Desktop proofread review is an exact list+detail pattern — Editor mounts in `detail`, `ProposalRail` mounts where the sidebar+list normally live (or rendered as an `aside` overlay; see plan.md).

### `Modal` (variant=`fullscreen`)

**Location:** `packages/skrebe-web/src/components/ui/Modal.tsx:1-149`
**Current Purpose:** Focus-trap modal with `card` and `fullscreen` variants; spec 047 W1 extraction.
**Why Reuse:** Confirmation dialogs (Reject all, Re-run all) and the mobile review surface both fit the existing variants.

### `BottomSheet`

**Location:** `packages/skrebe-web/src/components/ui/BottomSheet.tsx:1-139`
**Current Purpose:** Drag-to-expand sheet with 50%/90% snap points, body-scroll-lock, sticky header + actions slot. Used by `MobileFiltersSheet`, `SuggestFixSheet`.
**Why Reuse:** Direct fit for the mobile proposal queue — no API change needed.

### `lint()` + `Annotation`

**Location:** `packages/text-core/src/alupec/linter.ts:96-340`, `packages/text-core/src/alupec/types.ts` (Annotation interface)
**Current Purpose:** ALUPEC rule registry; `lint(text, options)` returns `Annotation[]` with `range`/`severity`/`data.expected`. 27 rules across 9 families.
**Why Reuse:** Local linter output becomes `ruleHints[]` in the proofread request — focuses the AI on already-flagged spans, reduces false-positive style rewrites.

### `useEffectiveGlossary` + `resolveEffectiveGlossary`

**Location:** `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts:39-134`, `editor/[id]/page.tsx:200-207`
**Current Purpose:** Merges global glossary + per-bundle entries + project-file glossary into a single `GlossaryContext[]` for linter + prompts.
**Why Reuse:** Proofread prompt accepts the same `<glossary>` block as `/api/translate`. No new context resolution needed.

### `useDictionaryContext`

**Location:** `packages/skrebe-web/src/hooks/useDictionaryContext.ts` (per spec 049 wiring at `editor/[id]/page.tsx:567`)
**Current Purpose:** Reads `db.userPreferences.translationContextCollections`, returns `DictionaryContext[]` for prompts.
**Why Reuse:** Same opt-in semantics belong on the proofread path (FR-005 from spec 049). Preserves prompt-cache byte-identity when disabled.

### `model-factory.getModel()` + BYOK header plumbing

**Location:** `packages/skrebe-web/src/lib/model-factory.ts:1-90`
**Current Purpose:** Header-driven provider/model selection (`x-ai-provider`, `x-ai-model`, `x-user-api-key`). Default Google Gemini 2.5 Flash; supports Anthropic + OpenAI BYOK.
**Why Reuse:** Proofread route inherits the exact same selection + rate-limit + eval-mode posture as `/api/translate`.

### Vercel AI SDK `generateObject()` (already a project dependency)

**Location:** `@ai-sdk/*` packages (currently called via `generateText()` in translate/suggest routes).
**Current Purpose:** Structured output via Zod schema is supported by the SDK but not yet used in this codebase.
**Why Reuse:** First adoption of `generateObject()` here — but the SDK is already installed and configured per provider; no new dependency.

---

## ENHANCE — Extend Existing

### `useWorkbenchShortcuts`

**Location:** `packages/skrebe-web/src/hooks/useWorkbenchShortcuts.ts:1-100`
**Current Purpose:** Modifier-guarded shortcuts (⌘S, ⌘⏎, Escape) plus optional `onNext`/`onPrev` mapped to ArrowDown/Up.
**Enhancement Needed:** Add optional `onAcceptProposal` (default `y`), `onRejectProposal` (default `n`), and remap `onNext`/`onPrev` to `j`/`k` for proofread context. Existing consumers (Dictionary, Glossary) are unaffected — new handlers are opt-in.
**Why Enhance:** Avoid forking a second shortcuts hook. The existing editable-target guard already prevents collision when the user is typing.

### `applyCandidateInEditor` (range-staleness validator)

**Location:** `packages/skrebe-web/src/lib/editor/lint-decorations.ts` (validate-then-dispatch path)
**Current Purpose:** Validates the candidate's range vs. current document state before dispatching the CM6 change (prevents stale-offset writes when the document moved underneath a suggestion).
**Enhancement Needed:** Additionally check the paragraph-hash of the proposal vs. current text at the proposed offset. If mismatch, throw a typed `StaleProposalError` that `useProofread` catches to flip the card to "Outdated".
**Why Enhance:** Single source of truth for "is it safe to apply" — reuses the existing stale-range guard rather than inventing a parallel one.

### `useSuggestions` cache pattern (per-annotation → per-paragraph)

**Location:** `packages/skrebe-web/src/hooks/useSuggestions.ts:100-225`
**Current Purpose:** State machine: static candidates + AI candidates per annotation ID, cached, deduped, loading + fetched tracking.
**Enhancement Needed:** `useProofread` mirrors this shape with `paragraphId` as the key and `ProofreadProposal` as the value type. Do **not** generalize the existing hook — copy the pattern (proposals carry more data than candidates: ruleIds, categories, rationale; merging the contracts would dilute both).
**Why Enhance:** Reuse the proven cache + loading-state shape without fragile reuse.

### `editor/[id]/page.tsx` — monolingual branch

**Location:** `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (SplitView mount around lines 1513-1560)
**Current Purpose:** Always renders `<SplitView>` for source ↔ target.
**Enhancement Needed:** Derive `isMonolingual` from `bundle.mode === "monolingual"` OR (mode undefined AND `bundle.source` empty/absent). When true, render full-width Kriolu editor + `ProposalRail` instead of SplitView. Toolbar gains `[Proofread ▾]` and the per-paragraph ✦ gutter affordance.
**Why Enhance:** Same editor surface; conditional layout. Avoids forking a `/editor-mono/[id]` route.

### `DocumentBundle` type — `mode` field

**Location:** `packages/text-core/src/bundle/types.ts`
**Current Purpose:** Bundle shape with optional `source` + `target`.
**Enhancement Needed:** Add `mode?: "monolingual" | "bilingual"` (optional, no migration). Bundles without `mode` derive monolingual when `source` is empty/absent.
**Why Enhance:** Additive, schema-compatible, future-proof for explicit mode authoring.

### `IssuesPanel` — "Proofread paragraph" CTA

**Location:** `packages/skrebe-web/src/components/IssuesPanel.tsx:1-324`
**Current Purpose:** Sidebar of ALUPEC annotations with per-annotation "Get AI suggestions" callback.
**Enhancement Needed:** Add a paragraph-grouping mode that surfaces a "Proofread this paragraph" CTA next to each cluster. Selecting it triggers the per-paragraph proofread flow (same as the gutter ✦).
**Why Enhance:** Discoverability — users already in the Issues panel can promote a cluster to a full proofread without leaving the panel.

---

## CREATE — Build New

### `proofread-prompt.ts` + `proofread-schema.ts`

**Why New:** No proofreading prompt exists today; `translate-prompt.ts` is the closest analog but its output is a raw string (translated text), not structured proposals.
**Similar Components Considered:**

- `translate-prompt.ts` — mirror its XML envelope discipline (`<glossary>` / `<accepted_vocabulary>` / `<dictionary_context>` order) for ADR-0021 cache invariance. But the output shape and persona differ: proofread is an ALUPEC reviewer returning structured per-paragraph revisions, not a translator returning prose.
- `suggest-prompt.ts` — returns JSON candidate arrays, but per-annotation, not per-paragraph; the persona/instructions are misaligned.

**Proposed Design:**

- `buildProofreadSystemPrompt(variant)` — ALUPEC reviewer persona, rule taxonomy, structured-output contract.
- `buildProofreadUserPrompt(options)` — XML envelope mirroring translate, plus `<paragraphs>` block (id + text per paragraph) and `<rule_hints>` (paragraph-id → annotation summaries) and `<options>` (skipStyle, registerTarget).
- `ProofreadResponseSchema` (Zod) — array of `{ paragraphId, before, after, rationale, ruleIds[], categories[] }`.

### `/api/proofread/route.ts`

**Why New:** Existing `/api/translate` and `/api/suggest` have different request shapes and output contracts; conflating them invites cache-invariance bugs.
**Similar Components Considered:**

- `/api/translate` — copy posture exactly (BYOK headers via `getModel(request)`, rate-limit, `x-eval-run` mode, 5000-char cap, server-side dictionary cap to 200 entries).
- `/api/suggest` — `generateText()` + manual JSON parse; we replace with `generateObject()` for safety.

**Proposed Design:** New POST route; request body validates against a Zod schema; emits structured response. Eval-mode header bypasses BYOK as in translate.

### `useProofread` reducer

**Why New:** Phase reducer for the proofread lifecycle that doesn't match any existing hook.
**Similar Components Considered:**

- `useSuggestions` — per-annotation, no phase machine, no batch accept.
- `ImportBundlePreviewModal` state — closest: `idle → parsing → preview → writing`. We adapt this exact shape.

**Proposed Design:** `{ phase: "idle" | "fetching" | "review" | "applying", proposals: Record<ParagraphId, Proposal>, applied: Set<ParagraphId>, rejected: Set<ParagraphId>, errors: Record<ParagraphId, Error> }`. Selectors derive outdated / pending / active counts.

### `ProposalRail` + `ProposalCard`

**Why New:** Visual surface for the queue + diff + accept/reject UI.
**Similar Components Considered:**

- `VersionHistoryPanel` — visual template for card chrome (header + diff body + footer) but its semantics (restore vs. accept) and lifecycle are different.
- `IssuesPanel` — list+filter pattern is reusable in spirit but the per-row contract differs.

**Proposed Design:** `ProposalRail` is a vertical list (desktop right rail; mobile BottomSheet) containing `ProposalCard`s. Each card: paragraph anchor (#3), rule chips, `<InlineDiff />`, rationale, [Accept] [Ignore] [Edit then accept]. Outdated state: dimmed + 🔒 + ↻ Re-run.

### `ProofreadToolbar`

**Why New:** Editor toolbar gains proofread-specific controls only available in monolingual mode.
**Proposed Design:** `[Proofread ▾]` (selection | whole doc), `[Register ▾]` (neutral | formal | informal), `[☐ Skip style rewrites]` per-run toggle.

### `proofread-overlay.ts` (CM6 extension)

**Why New:** Per-paragraph inline diff overlay (Cursor Cmd-K / Sudowrite Quick Edit pattern) is not provided by any existing CM6 extension.
**Similar Components Considered:**

- `lint-decorations.ts` — does `Decoration.mark()` styling for annotations; we follow the same pattern but for diff segments (red strikethrough on the before, green ins on the after).

**Proposed Design:** CM6 extension exposing a `setProposal(paragraphId, segments)` effect. Renders `Decoration.mark()` for each diff hunk. Implements the two-Tab idiom (Tab navigates to next changed span, second Tab/Enter accepts span; Esc clears all in the paragraph). Bound at `Prec.highest` to avoid CM6 default-keymap collisions (per the `cm6_keymap_collision_window_handler` learning).

### `segment-paragraphs.ts` + `paragraph-hash.ts`

**Why New:** Markdown-aware paragraph splitting + stable IDs do not exist.
**Similar Components Considered:**

- `tokenizer/segment-sentences.ts` — handles sentence boundaries, but not Markdown structure (frontmatter, fences, lists, blockquotes).
- `vscode-papia/src/alupec/adapters/markdown-parser.ts` — the closest pattern: extracts lintable prose regions with original offsets. We lift this approach into `@papia/text-core` so both Skrebe-web and the CLI can share it.

**Proposed Design:** `segmentParagraphs(text) → Paragraph[]` where each paragraph has `{ id, hash, text, startOffset, endOffset }`. `id` is content-derived (`SHA-1(normalize(text))` truncated to 8 chars + `:` + `startOffset`); `hash` is the full SHA used for staleness checks.

### `eval/proofread/` harness

**Why New:** Translation eval pairs (source English + expected Kriolu) cannot validate proofread responses (Kriolu input + expected revision per paragraph).
**Similar Components Considered:**

- `eval/runner.ts` + `eval/score.ts` — copy the 3-attempt majority-vote pattern and the baseline-diff report, but the scorer is new.

**Proposed Design:** `proofread-pairs.json` (10-15 Kriolu paragraphs with known issues + expected revisions + acceptable-variants), `runner-proofread.ts` (mirrors runner.ts; calls `/api/proofread`), `score-proofread.ts::scoreProofreadPair()` (precision/recall on rule categories, ALUPEC compliance ≥ baseline).

---

## Integration Points

| Existing Component                      | Integration Type               | Notes                                                           |
| --------------------------------------- | ------------------------------ | --------------------------------------------------------------- |
| `useEffectiveGlossary`                  | Called by                      | New `useProofread` reads it identically to translate path       |
| `useDictionaryContext`                  | Called by                      | Same — preserves prompt-cache invariance                        |
| `lint()` (text-core)                    | Called by                      | Local annotations become `ruleHints[]` in the request body      |
| `applyCandidateInEditor`                | Extends                        | Paragraph-hash staleness layered on top of existing range guard |
| `WorkbenchShell`                        | Hosts                          | Editor + ProposalRail as `detail` + sidebar/list slots          |
| `BottomSheet`                           | Wraps (mobile)                 | ProposalRail content on viewport `< md`                         |
| `Modal` (fullscreen)                    | Wraps (Reject all, Re-run all) | Existing confirmation pattern                                   |
| `model-factory.getModel()`              | Called by                      | New `/api/proofread` route, identical posture                   |
| `buildTranslateUserPrompt` XML envelope | Mirrored by                    | New `buildProofreadUserPrompt` — same XML tag order             |
| Vercel AI SDK                           | Called by                      | First `generateObject()` adoption in this codebase              |
| `kriolu-prompt-expert` skill            | Used during                    | Phase 2/W2 — refine `proofread-prompt.ts` examples              |
