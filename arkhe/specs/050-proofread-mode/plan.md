# Kriolu Proofread Mode Implementation Plan

**Spec:** 050-proofread-mode
**Created:** 2026-06-01
**Architecture:** Two-mode UI (inline overlay + right rail), structured-output AI route, ~6 waves
**ADR:** [ADR-0022 — Monolingual proofread mode](../../docs/adr/0022-monolingual-proofread-mode.md) _(drafted alongside this plan)_

---

## Overview

Ship a monolingual proofreading mode in a single branch + PR. The editor at `/editor/[id]` learns to render single-pane when the bundle is monolingual, the AI gets a new structured-output route `/api/proofread`, and two distinct UI surfaces consume the proposals — inline diff overlay in CodeMirror (per-paragraph trigger) and a right-rail proposal queue mounted on `WorkbenchShell` (whole-doc trigger). Mobile collapses the rail to a `BottomSheet` per the spec 048/049 pattern.

Six waves: foundations → prompt + API → whole-doc UI → per-paragraph overlay → mobile parity → eval + polish. Locked decisions from the discuss phase (`/Users/jcosta/.claude/plans/peppy-sniffing-book.md`) are carried forward verbatim:

- Trigger: **on-demand only** (per-paragraph ✦ + toolbar `[Proofread ▾]`); no always-on.
- UI shape: **two modes** (inline overlay + right rail) keyed to trigger source.
- Stale-range policy: **"🔒 Outdated + ↻ Re-run"** (GitHub PR pattern); never silent.
- Mobile: **BottomSheet 50/90** (spec 048 pattern).
- Edit scope: **all four categories** with per-run register select + skip-style toggle.

The single load-bearing invariant at every wave boundary: **the proofread prompt is byte-identical to a neutral baseline when no optional context is supplied** (ADR-0021).

---

## Design Assets

**Status:** **High-fidelity handoff received** at `.claude-design/skrebe-proofread/design_handoff_proofread_mode/`. The bundle is a click-through React-via-Babel prototype + `proofread.css` (the visual source of truth) + 4 reference screenshots + a `README.md` contract. Visual direction still draws from Sudowrite Quick Edit (inline overlay) and Sudowrite Feedback / GitHub PR review (right rail), but the prototype now pins every token, decoration treatment, popover anchor, and chip style.

**Locked variants** (no further design exploration in v1):

- Inline diff treatment → **blocks** (strike-through del on 12% destructive tint; ins on 16% success tint; 4px radius; 2px ins left margin)
- Right-rail layout → **stack** (full `ProposalCard`s, one per paragraph with ≥1 change)
- Rule chip style → **soft** (10% primary tint bg, primary text, `--radius-full`, 10px/700)

**Production deltas vs the prototype** (spec.md `## Visual Direction` lists them in full):

- `contentEditable` paragraphs → CM6 `Decoration.mark()` + `gutter()` extension
- Canned `ProofreadData.jsx` → `POST /api/proofread` via `generateObject()`
- Client-side `diff.js` word-LCS → trust API-returned `before`/`after` spans; `fast-diff` for client rendering
- FNV-1a hash stand-in → SHA-1 short-hash + offset (FR-004)
- Faux device-shell mobile frame → real `BottomSheet` primitive

**Implementer reading order before W3/W4/W5**: `design_handoff_proofread_mode/README.md` → `proofread.css` (visual spec) → `ProofreadEditor.jsx` (behavior) → `Paragraph.jsx` + `ReviewRail.jsx` (component shape) → `screenshots/*.png` (visual reference).

Playwright captures in Wave 6 (T-37) verify production against the four reference screenshots (mirrors spec 048 W6 pattern).

---

## Technical Architecture

### Component structure

```
packages/skrebe-web/src/
├── app/(app)/editor/[id]/page.tsx             [ENHANCE W1] derive isMonolingual; mount ReviewPanel
├── app/api/proofread/route.ts                 [NEW W2] POST endpoint, structured output
├── components/
│   ├── proofread/
│   │   ├── ProposalRail.tsx                   [NEW W3] desktop right rail
│   │   ├── ProposalCard.tsx                   [NEW W3] header + InlineDiff + footer
│   │   ├── ProofreadToolbar.tsx               [NEW W3] [Proofread ▾] + [Register ▾] + skip-style
│   │   └── mobile/
│   │       └── ProposalSheet.tsx              [NEW W5] BottomSheet wrapper
│   ├── InlineDiff.tsx                         [REUSE] from version history
│   ├── IssuesPanel.tsx                        [ENHANCE W3] "Proofread this paragraph" CTA
│   └── ui/Modal.tsx, BottomSheet.tsx          [REUSE]
├── hooks/
│   ├── useProofread.ts                        [NEW W3] phase reducer + per-paragraph cache
│   └── useWorkbenchShortcuts.ts               [ENHANCE W3] add onAcceptProposal / onRejectProposal
├── lib/
│   ├── editor/
│   │   ├── proofread-overlay.ts               [NEW W4] CM6 inline diff extension
│   │   └── lint-decorations.ts                [ENHANCE W4] paragraph-hash stale check in applyCandidateInEditor
│   └── proofread/
│       ├── request-builder.ts                 [NEW W2] assemble request body from doc + context
│       └── stale-detector.ts                  [NEW W4] paragraph-hash recompute + Outdated flag
├── services/
│   └── proofreadService.ts                    [NEW W2] client transport with BYOK headers
└── eval/proofread/
    ├── pairs.json                             [NEW W6] 10-15 Kriolu paragraphs
    ├── runner-proofread.ts                    [NEW W6] mirrors runner.ts
    └── score-proofread.ts                     [NEW W6] per-category precision + ALUPEC compliance

packages/llm-core/src/prompts/
├── proofread-prompt.ts                        [NEW W2] system + user builders
├── proofread-schema.ts                        [NEW W2] Zod for generateObject()
└── index.ts                                   [ENHANCE W2] export new builders

packages/text-core/src/
├── tokenizer/
│   ├── segment-paragraphs.ts                  [NEW W1] Markdown-aware splitter
│   └── paragraph-hash.ts                      [NEW W1] SHA-1 short-hash + offset
└── bundle/types.ts                            [ENHANCE W1] add mode? to DocumentBundle
```

### Data flow (whole-doc trigger)

```
client                                                  server
  user clicks [Proofread ▾] → "Whole document"
       │ build ProofreadRequest:
       │   { mode: "whole-doc",
       │     paragraphs: [{ id, hash, text, startOffset }, ...],
       │     glossary, dictionary, userWords,
       │     ruleHints: localLinter.lint(text),
       │     skipStyle, register }
       ▼
  POST /api/proofread  ─────────►  validate body (Zod) + cap fields (FR-007)
                                    buildProofreadSystemPrompt(variant)
                                    buildProofreadUserPrompt(options)   ← XML envelope
                                                                          mirrors translate
                                    generateObject({ schema, …, providerOptions })
                                      → ProofreadProposal[]
                                    filter: drop unknown paragraphIds;
                                            drop category="style" if skipStyle
       ◄──────  ProofreadResponse
  useProofread dispatch SET_PROPOSALS
  ProposalRail renders cards
  per-card Accept:
       applyCandidateInEditor(range, after)
       → re-validates paragraphHash at proposal.startOffset
       → if mismatch: throw StaleProposalError → card → "Outdated"
       → else: CM6 dispatch + mark proposal applied + advance focus
  user edits paragraph anywhere:
       CM6 update transaction
       → stale-detector recomputes hashes for all paragraphs with active proposals
       → mismatch → SET_CARD_OUTDATED(paragraphId)
```

### Data flow (per-paragraph trigger)

```
client                                                  server
  user hovers paragraph → ✦ button visible
  user clicks ✦  (or invokes shortcut inside paragraph)
       │ build ProofreadRequest:
       │   { mode: "single-paragraph",
       │     paragraphs: [{ id, hash, text, startOffset }],
       │     glossary, dictionary, userWords, ruleHints, skipStyle, register }
       ▼
  POST /api/proofread  ─────────►  (same path)
       ◄──────  ProofreadResponse (0 or 1 proposal expected)
  useProofread dispatch SET_PROPOSAL(paragraphId, proposal)
  proofread-overlay CM6 extension:
       view.dispatch({ effects: setProposalEffect.of({ paragraphId, segments }) })
       → Decoration.mark() red strikethrough on removed spans
       → Decoration.mark() green ins on added spans
       → gutter cursor at first span
  Tab → navigate to next span
  Tab|Enter on focused span → accept span (CM6 change for that hunk)
  Esc → clear all decorations + dismiss proposal
```

---

## Build sequence — six waves

### Wave 1 — Foundations (text-core + bundle + editor branch)

Goal: paragraph segmentation + hash, monolingual mode in bundle type, editor renders single-pane when monolingual.

- T-01: `segment-paragraphs.ts` (Markdown-aware: frontmatter, fenced code, MDX, lists, blockquotes; reuses pattern from `vscode-papia/src/alupec/adapters/markdown-parser.ts`)
- T-02: `paragraph-hash.ts` (`SHA-1(normalize(text))` short-hash; `paragraphId = hash + ':' + startOffset`)
- T-03: `DocumentBundle.mode?: "monolingual" | "bilingual"` (additive; no migration)
- T-04: `editor/[id]/page.tsx` derives `isMonolingual` and conditionally renders SplitView vs. single-pane shell (the rail mount point is wired in W3; W1 just toggles the layout)

**Gate:** segmenter unit tests (frontmatter, fences, lists, blockquotes, MDX, edge cases — empty doc, single paragraph, trailing newline). Bundle type compiles. Editor renders correctly for both bundle shapes.

### Wave 2 — Prompt + API + service

Goal: structured-output `/api/proofread` route with prompt-cache invariance.

- T-05: `proofread-schema.ts` — Zod schema for `ProofreadResponse` (`{ proposals: Proposal[] }`)
- T-06: `proofread-prompt.ts` — `buildProofreadSystemPrompt(variant)` (ALUPEC reviewer persona, rule taxonomy, category contract) + `buildProofreadUserPrompt(options)` (XML envelope: `<glossary>` → `<accepted_vocabulary>` → `<dictionary_context>` → `<options>` → `<rule_hints>` → `<paragraphs>`)
- T-07: prompt invariance unit test — neutral baseline fixture committed; empty-options request renders byte-identically
- T-08: `/api/proofread/route.ts` — request validation, FR-007 caps, `generateObject()` call, server-side filter (unknown paragraphIds; style-category drop when skipStyle), BYOK headers via `getModel(request)`
- T-09: `proofreadService.ts` — client transport
- T-10: refine prompt with `kriolu-prompt-expert` skill against 3-5 hand-crafted examples (orthography, calque, glossary, style, register); commit examples to the prompt module

**Gate:** prompt cache invariance test passes. Manual smoke against `/api/proofread` with curl/httpie returns valid schema. Unit tests for request builder + service.

### Wave 3 — Whole-doc UI (right rail)

Goal: end-to-end whole-doc flow on desktop.

- T-11: `useProofread.ts` reducer (phases: idle → fetching → review → applying; per-paragraph cache; ignored set; applied set; outdated map). Pattern lifted from `ImportBundlePreviewModal`.
- T-12: `ProposalCard.tsx` — header (paragraph anchor, rule chips, "Outdated" badge slot) + body (`<InlineDiff />`) + footer (Accept / Ignore / Edit-then-accept). Visual template from `VersionHistoryPanel`.
- T-13: `ProposalRail.tsx` — vertical list, header with "Proofread (N)" + Accept all / Reject all, footer hint "j/k navigate · y accept · n ignore"
- T-14: `ProofreadToolbar.tsx` — `[Proofread ▾]` (selection | whole doc) + `[Register ▾]` (neutral | formal | informal) + `[☐ Skip style rewrites]`
- T-15: mount in `editor/[id]/page.tsx` when `isMonolingual`. Rail mounts as an `aside` on the right edge (not via `WorkbenchShell` proper — WorkbenchShell is too sidebar-heavy for this surface; we use the same visual tokens but a thinner shell).
- T-16: `useWorkbenchShortcuts` enhancement — add `onAcceptProposal` (`y`) + `onRejectProposal` (`n`); j/k navigation overrides ArrowDown/Up when proposal-rail is focused.
- T-17: Accept-all flow — applies non-outdated cards in document order; toast for skipped outdated count.
- T-18: `IssuesPanel.tsx` — "Proofread this paragraph" CTA per annotation cluster.

**Gate:** Reducer unit tests (state transitions). Card / rail snapshot test. Manual smoke: open monolingual doc → run whole-doc → cards render → accept-all collapses to empty rail.

### Wave 4 — Per-paragraph overlay (CM6 inline diff)

Goal: per-paragraph ✦ trigger with inline diff overlay + two-Tab idiom.

- T-19: `proofread-overlay.ts` — CM6 extension. `setProposal` effect; StateField holds active proposal; `Decoration.mark()` red strikethrough on removed text spans, green ins on added text spans (separate marks for each hunk).
- T-20: floating popover (CM6 `Tooltip` or custom DOM) anchored below the diff line; shows rule chips + rationale; touch-tappable.
- T-21: two-Tab idiom keymap at `Prec.highest` to avoid CM6 default-keymap collisions (per `cm6_keymap_collision_window_handler` learning). First Tab → navigate cursor to next span; second Tab / Enter → accept span; Esc → clear all + dismiss.
- T-22: gutter ✦ button per paragraph (CM6 `gutter()` extension; renders on hover).
- T-23: `stale-detector.ts` — subscribes to CM6 update transactions; recomputes paragraph-hash for paragraphs with active proposals; emits stale events.
- T-24: `applyCandidateInEditor` enhancement — paragraph-hash check before dispatch; throws `StaleProposalError` on mismatch.
- T-25: only one inline overlay active at a time; opening a new ✦ dismisses the prior overlay.

**Gate:** Inline accept dispatches correct CM6 change. Stale detector flips card to Outdated on edit. Keymap doesn't collide with autocomplete or default Tab. Manual smoke: per-paragraph polish from gutter button.

### Wave 5 — Mobile parity

Goal: full feature parity on viewport `< md`.

- T-26: `mobile/ProposalSheet.tsx` — BottomSheet wrapper, 50/90 snap; renders `ProposalRail` content
- T-27: tap target audit — Accept / Ignore CTAs ≥ 44px (mirrors spec 048 mobile audit)
- T-28: gutter ✦ button is touch-tappable; popover anchors below diff and remains in viewport on small screens
- T-29: mobile keyboard model: tap-driven (no j/k); document the absence of keyboard shortcuts in the help affordance
- T-30: `MobileFiltersSheet` parity — the per-paragraph `Proofread paragraph` CTA from `IssuesPanel` works on mobile

**Gate:** Playwright mobile screenshots. A11y grep audit. Smoke flow on mobile viewport.

### Wave 6 — Eval, polish, ADR, docs

Goal: regression harness + final smoke + decision artifacts.

- T-31: `proofread-pairs.json` — 10-15 paragraphs covering all four categories with expected revisions + forbidden patterns. Curate from existing Kriolu prose (spec 048/049 corpora + hand-authored).
- T-32: `runner-proofread.ts` — mirrors `runner.ts`; 3-attempt majority vote; `x-eval-run: 1` header; writes snapshot
- T-33: `score-proofread.ts::scoreProofreadPair()` — per-category precision (was the category-tagged proposal applicable?), ALUPEC compliance ≥ baseline
- T-34: `pnpm -C packages/skrebe-web eval:proofread` script wiring; commit baseline snapshot
- T-35: ADR-0022 finalized; Accepted status
- T-36: CLAUDE.md updates — `/editor/[id]` description gains monolingual mode; new `eval:proofread` script in the test section
- T-37: Playwright smoke flows (mirrors spec 048 W6/T-31 pattern): open monolingual doc → ✦ per-paragraph accept → whole-doc run → accept-all → edit paragraph → outdated → re-run → mobile sheet open / close
- T-38: A11y verification: focus rings on cards, ARIA-live region for accept/ignore announcements, color contrast on light + dark themes

**Gate:** all FR + NFR criteria green; eval baseline committed; ADR Accepted; smoke flows pass.

---

## Open architectural choices (resolved)

| Question                                                                                                                                                 | Decision                                                                       | Rationale                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Should we use `WorkbenchShell` for the proofread review?                                                                                                 | **No** — use a thinner `<aside>` mounted directly in `editor/[id]/page.tsx`.   | WorkbenchShell's sidebar+list+detail trichotomy is overkill; the editor is the detail, the rail is the only secondary surface. Reusing tokens, not the shell. |
| Streaming vs. one-shot response?                                                                                                                         | **One-shot** via `generateObject()` in v1.                                     | Structured-output streaming across N paragraphs is feasible but adds reducer complexity; v1 ships without. NFR-001 budget allows up to 8s p95.                |
| Should proofread accept the per-collection `translationContextCollections` preference, or have its own toggle?                                           | **Reuse spec 049's preference** in v1.                                         | Avoid splitting the curator's context surface area; consistency with translate. A separate proofread-context toggle is a v2 candidate.                        |
| Should the linter's `info`-severity AND_NP_NUDGE rule (currently unreachable in skrebe-web per spec 047 follow-up) reach the proofreader as a rule hint? | **No** — `info` is excluded from rule hints in v1.                             | Avoids reopening the strictSpec wiring follow-up. Style rewrites already cover the and-conjunction surface.                                                   |
| Should the request include the full document text or only the paragraphs?                                                                                | **Paragraphs only**, with `startOffset` so the LLM can reason about position.  | Reduces token cost and avoids confusion with bilingual context.                                                                                               |
| Server-side cap precedence when multiple caps fire (paragraph count > 200 AND total chars > 20k)?                                                        | **Return 413 on first cap exceeded, with explicit error code naming the cap.** | User-friendly error; client can advise the user (e.g., "split this doc and re-run").                                                                          |
| Should proofread proposals be persisted across page reloads?                                                                                             | **No** — ephemeral session state in v1.                                        | Persistence complicates the "Outdated" model and isn't needed for the on-demand flow.                                                                         |
| Where does the `[Register ▾]` toolbar live in the toolbar layout?                                                                                        | **Between `[Proofread ▾]` and the existing version-history affordance.**       | Logical adjacency; doesn't crowd the left side of the toolbar.                                                                                                |

---

## Risks & mitigations

| Risk                                                                              | Likelihood | Impact | Mitigation                                                                                                                      |
| --------------------------------------------------------------------------------- | ---------- | ------ | ------------------------------------------------------------------------------------------------------------------------------- |
| Style rewrites hallucinate or contradict glossary policies                        | Medium     | High   | Per-run skip toggle (FR-005) + client-side category drop + eval-corpus coverage of style category (FR-008)                      |
| LLM returns a proposal with a `paragraphId` that doesn't match the request        | Low        | Medium | Server validates and drops unknown IDs before returning (FR-007)                                                                |
| Paragraph-hash collisions within a document                                       | Very low   | Low    | Offset disambiguates; documented in spec edge cases                                                                             |
| User edits faster than re-run latency, hitting "Outdated" repeatedly              | Medium     | Low    | Re-run button is per-card; Accept-all skips outdated (FR-004); toast informs user                                               |
| CM6 keymap collides with default Tab handling                                     | Medium     | Medium | Bind at `Prec.highest` per the documented learning (`cm6_keymap_collision_window_handler`); only active when overlay is mounted |
| Two-Tab idiom confuses users                                                      | Low        | Low    | First-use tooltip; documented in the editor's help panel                                                                        |
| Prompt-cache invariance breaks under future glossary/dictionary feature additions | Medium     | Medium | Commit a baseline fixture (FR-006); regression test runs on every PR; ADR-0021 referenced from this spec                        |
| Proofread costs spike for users with large docs                                   | Low        | Medium | 20,000-char cap + 200-paragraph cap (FR-007); on-demand-only trigger (FR-001)                                                   |

---

## Verification

- `pnpm test:core` — segmenter + paragraph-hash unit tests
- `pnpm test:web` — useProofread reducer, ProposalCard accept dispatch, stale-detector flips Outdated, paragraph-hash validator
- `pnpm -C packages/skrebe-web test:eval` — scoreProofreadPair unit
- `pnpm -C packages/skrebe-web eval:proofread` — live LLM regression vs. proofread-pairs.json
- `pnpm lint && pnpm typecheck` — clean baseline
- Prompt invariance: snapshot test for neutral-baseline rendering
- Playwright smoke flows (W6/T-37)
- Manual: monolingual document end-to-end on `pnpm dev:web` (localhost:3001)

---

## See also

- [spec.md](./spec.md) — requirements + acceptance criteria
- [reuse-matrix.md](./reuse-matrix.md) — REUSE/ENHANCE/CREATE classifications
- [api-contract.md](./api-contract.md) — POST /api/proofread schema
- [data-models.md](./data-models.md) — paragraph hash, DocumentBundle.mode, proposal shape
- ADR-0022 (drafted alongside) — monolingual proofread mode rationale
- [ADR-0021](../../../docs/adr/0021-glossary-dict-integration.md) — prompt-cache invariance contract
- `/Users/jcosta/.claude/plans/peppy-sniffing-book.md` — original brainstorm + locked decisions
- Diff-UI research cached under tags `ai-diff-ui` / `accept-reject-patterns` / `prose-editing-2025`
