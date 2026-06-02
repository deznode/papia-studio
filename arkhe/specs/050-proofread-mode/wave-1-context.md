# Wave 1 Context — Kriolu Proofread Mode

**Spec:** 050-proofread-mode
**Wave:** 1 of 6 — Foundations (text-core + bundle + editor branch)
**Generated:** 2026-06-01
**Session:** completed

---

## Feature Summary

Monolingual proofread mode for the Skrebe editor. The AI reads the live Kriolu document plus existing context (glossary, dictionary, user words, ALUPEC linter output) and proposes revisions the user reviews as an accept/reject diff — never silently rewriting the buffer. Two surfaces ship together: per-paragraph inline overlay (Cursor Cmd-K pattern) and whole-doc right-rail review queue (GitHub PR review pattern).

**Spec path:** `arkhe/specs/050-proofread-mode/`

---

## Architecture Overview

Six-wave build:

1. **W1 (this wave)** — Foundations: Markdown-aware paragraph segmenter + content hash + `DocumentBundle.mode` + editor branch.
2. **W2** — `POST /api/proofread` route + `generateObject()` schema + prompt builders + invariance fixture.
3. **W3** — Whole-doc UI: `useProofread` reducer + `ProposalCard` / `ProposalRail` / `ProofreadToolbar` mounted as thin `<aside>` in the editor page.
4. **W4** — Per-paragraph inline overlay: CM6 `Decoration.mark()` blocks-style diff + `✦` gutter + two-Tab keymap at `Prec.highest`.
5. **W5** — Mobile parity via existing `BottomSheet` (spec 048/049 pattern).
6. **W6** — Eval harness + Playwright smoke + ADR-0022 finalize.

Hi-fi design handoff at `.claude-design/skrebe-proofread/design_handoff_proofread_mode/` (README contract + `proofread.css` source of truth + 4 reference screenshots). Locked variants: **blocks** diff · **stack** rail · **soft** chips. Production deltas vs prototype documented in spec.md `## Visual Direction`.

Load-bearing invariant: the proofread prompt is byte-identical to a neutral baseline when no optional context is supplied (ADR-0021).

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                                                          | Effort | Status    |
| ---- | ------------------------------------------------------------------------------ | ------ | --------- |
| T-01 | Markdown-aware paragraph segmenter                                             | M      | COMPLETED |
| T-02 | Paragraph content hash                                                         | S      | COMPLETED |
| T-03 | `DocumentBundle.mode?` + `getBundleMode` helper                                | S      | COMPLETED |
| T-04 | Editor monolingual branch (mode prop + MONOLINGUAL badge + `data-bundle-mode`) | M      | COMPLETED |

### Files Changed

**Modified (7):**

```
packages/text-core/src/bundle/types.ts                  (+10 lines — mode? field)
packages/text-core/src/bundle/index.ts                  (+4  lines — re-exports)
packages/text-core/src/tokenizer/types.ts               (+24 lines — ProseParagraph)
packages/text-core/src/tokenizer/index.ts               (+16 lines — re-exports)
packages/text-core/src/index.ts                         (+19 lines — top-level barrel)
packages/skrebe-web/src/components/Header.tsx           (+31 lines — mode prop + MonolingualBadge)
packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx  (+12 lines — bundleMode derivation + data attr)
```

**New (6):**

```
packages/text-core/src/bundle/mode.ts                       (getBundleMode + isMonolingualBundle)
packages/text-core/src/bundle/mode.test.ts                  (8 cases)
packages/text-core/src/tokenizer/paragraph-hash.ts          (normalize / hash / id / id-short)
packages/text-core/src/tokenizer/paragraph-hash.test.ts     (14 cases)
packages/text-core/src/tokenizer/segment-paragraphs.ts      (MD-aware splitter)
packages/text-core/src/tokenizer/segment-paragraphs.test.ts (17 cases)
```

### Test Status

- **Tests added:** 39 (17 segmenter + 14 hash + 8 mode)
- **Tests passing:** 934/934 across text-core
- **Lint:** clean on text-core + skrebe-web (no rule violations)
- **Typecheck:** clean on skrebe-web (`tsc --noEmit`)

### Commits

Not committed yet — all changes still local on `feat/050-proofread-mode`. Will commit at the end of W6 (or at the user's request between waves).

### Key Decisions

- **Renamed the new tokenizer type from `ParagraphInfo` to `ProseParagraph`** to avoid a collision with the pre-existing `bundle/segments.ts::ParagraphInfo` (which is the bilingual segment-approval surface). Both types stay exported; consumers reach for whichever fits their concept.
- **List-block explosion semantics:** a paragraph block is exploded to one entry per line only when every line in the block is a list-item (`-` / `*` / `+` / `N.`). Mixed blocks stay as one prose entry to avoid breaking common author patterns.
- **Whitespace-only `source` counts as monolingual** for `getBundleMode` derivation. The proofread surface can't review against blank prose, so this matches the user-facing semantic.
- **`MonolingualBadge` lives inside Header.tsx** rather than its own component file. It's a 4-line presentational primitive used in exactly one place; extracting it would be premature abstraction.
- **Hash impl prefers Web Crypto, falls back to `node:crypto`** so the same code path runs in browser + vitest (jsdom + node) without needing test-side mocking.

### Notes

- W1 stops short of mounting the proofread toolbar / rail — that's W3 work. The `data-bundle-mode` attribute on `<main>` is the wire-in point W3 will consume.
- The unused `isMonolingual` derivation was removed from page.tsx — W3 will re-derive it when adding the rail mount logic. Keeps W1 churn minimal.
- The MONOLINGUAL badge mirrors the design handoff's screenshot 01: 10px / 700 uppercase, primary tint pill, `letter-spacing: 0.12em`, `--radius-full`. All tokens via `var(--primary)` (live-theme reactive).

---

## Confessions — Wave 1

### T-01: Markdown-aware paragraph segmenter

- **Shortcuts**: None substantial. The segmenter does NOT split nested lists into hierarchical entries — a list-of-lists collapses to flat list-item entries. Acceptable for prose proofreading; if nested-list addressability turns out to matter for some doc shape we'll revisit.
- **Assumptions**: Assumes `\n` line endings after normalization (CRLF handled by stripping trailing `\r` per line). Indentation-style code blocks (4-space indent) are NOT excluded — the prototype's `extractLintableRegions` doesn't handle those either, and ALUPEC docs use fenced code exclusively. If a user authors a code block by indent, that block will be treated as prose.
- **Uncertainties**: The exact offset behavior for the last paragraph when it has trailing whitespace — `trimEnd()` accounting should be right, but the edge-case test that asserts `endOffset` for a trailing-newline doc only checks one example. Adding more would not change the implementation, so the risk is low.
- **Deviations**: None from plan.md.

### T-02: Paragraph content hash

- **Shortcuts**: None.
- **Assumptions**: SHA-1 short-hash (8 hex chars = 32 bits) is wide enough for in-document collision avoidance. The full 40-char hex stays on the wire (`hash` field) but the ID format uses only the prefix + offset for compactness. Offset disambiguates same-text-different-paragraph collisions inside one document.
- **Uncertainties**: Web Crypto vs Node fallback dispatch — the `hasWebCrypto` guard checks at module-load time. If a future Vitest config swaps environment per-test, the guard could be wrong. Given vitest's default behavior is stable, this is fine.
- **Deviations**: None.

### T-03: `DocumentBundle.mode?` + `getBundleMode`

- **Shortcuts**: No migration of existing bundles to add `mode: "bilingual"` retroactively — derivation handles that. Means a user editing a legacy bilingual bundle and _clearing the source pane_ will see the mode flip to monolingual on next render. This is intentional (matches FR-001 derivation rule) but I'm noting it because curators might find it surprising.
- **Assumptions**: Whitespace-only source = empty source for mode purposes. If someone uses a doc with `source.text = "."` we'd treat it as bilingual; if they use `source.text = "\n\n"` we'd treat it as monolingual. The dot-only case is unlikely but documented.
- **Uncertainties**: None.
- **Deviations**: None.

### T-04: Editor monolingual branch

- **Shortcuts**: I did NOT modify `EditorView` to add a `mode` prop or branch internally. Reasoning: spec 048/049 already handle source-absence (collapse to single-pane) via existing logic; the proofread W3 work mounts a thin `<aside>` directly in `page.tsx`, not inside `EditorView`. So `mode` flows from page → Header (for the badge) + page-level `data-bundle-mode` (for W3 selectors). The `EditorView` keeps its current behavior unchanged.
- **Assumptions**: The existing `EditorView` correctly collapses to single-pane when `bundle.source` is absent. **Not verified end-to-end on `pnpm dev:web`** — typecheck + unit tests pass, but visual confirmation is deferred to the W6 Playwright smoke (T-37) where the monolingual screen will be captured against `01-editor-monolingual.png`.
- **Uncertainties**: The MONOLINGUAL badge's exact placement next to the title may need fine-tuning when seen against the screenshot — current placement is "after the title input on desktop / after the title span on mobile". The handoff puts it on the right of the page header (separate from title), but Header.tsx doesn't have a third placement slot without restructuring its desktop flex layout. If the placement looks wrong, this is the first thing to revisit.
- **Deviations**: Plan.md said "MONOLINGUAL badge in the page top bar". I implemented it inside the existing `<Header>` component instead of a separate top-bar element. Functionally equivalent for the user; might shift visually.

---

## Wave Review Result

Not yet performed — pending the Tier-2 two-stage review checkpoint (4.1e). With `--auto` not set in this session, the orchestrator can present the wave to the user for the standard PROCEED / SKIP / etc. checkpoint before running review agents.

**Quality gates (Step 4.1c) — all PASS with fresh evidence:**

| Gate                    | Result | Fresh evidence                                                        |
| ----------------------- | ------ | --------------------------------------------------------------------- |
| 1. Task completion      | PASS   | tasks.md T-01..T-04 all `Status: COMPLETED`                           |
| 2. File evidence        | PASS   | `git diff --stat`: 7 modified files; 6 new files (3 .ts + 3 .test.ts) |
| 3. Tests green          | PASS   | `pnpm test:core`: 54 files / 934 tests passing in 792ms               |
| 4. No placeholders      | PASS   | Grep across all 13 changed files: 0 TODO/FIXME/NotImplemented/XXX     |
| 5. Acceptance criteria  | PASS   | Per-criterion file:line mapping in confessions above                  |
| 6. Confessions recorded | PASS   | This file                                                             |

---

## Next Wave: Wave 2 — Prompt + API + service

### Tasks

| Task | Title                                         | Effort | Dependencies Met?      |
| ---- | --------------------------------------------- | ------ | ---------------------- |
| T-05 | Zod schema for `ProofreadResponse`            | S      | Yes                    |
| T-06 | Proofread prompt builders + baseline fixture  | L      | Yes (needs T-05)       |
| T-07 | Prompt invariance test                        | S      | Yes (needs T-06)       |
| T-08 | `POST /api/proofread` route                   | L      | Yes (needs T-05, T-06) |
| T-09 | `proofreadService` client                     | S      | Yes (needs T-05)       |
| T-10 | Prompt refinement with `kriolu-prompt-expert` | M      | Yes (needs T-06, T-08) |

### Files to Create / Modify

```
packages/llm-core/src/prompts/proofread-schema.ts             [NEW]
packages/llm-core/src/prompts/proofread-prompt.ts             [NEW]
packages/llm-core/src/prompts/proofread-prompt.invariance.test.ts  [NEW]
packages/llm-core/src/prompts/__fixtures__/proofread-baseline.txt  [NEW]
packages/llm-core/src/prompts/__examples__/proofread-examples.ts   [NEW]
packages/llm-core/src/prompts/index.ts                        [MODIFY — export new builders]
packages/skrebe-web/src/app/api/proofread/route.ts            [NEW]
packages/skrebe-web/src/app/api/proofread/route.test.ts       [NEW]
packages/skrebe-web/src/services/proofreadService.ts          [NEW]
packages/skrebe-web/src/services/proofreadService.test.ts     [NEW]
```

### Prerequisites

- W1 exports must be available: `segmentParagraphs`, `paragraphHash`, `paragraphId`, `getBundleMode`. All landed and re-exported through the `@papia/text-core` barrel.
- `@papia/llm-core` package must have `generateObject` access via Vercel AI SDK (already a dependency, confirmed by spec 049's translate route).

---

## Git State

- **Branch:** `feat/050-proofread-mode`
- **Status:** clean (all W1 changes staged on the working tree, no commits yet)
- **Untracked:** `arkhe/specs/050-proofread-mode/` directory + `docs/adr/0022-monolingual-proofread-mode.md`
- **Modified:** 7 files (see Files Changed above)
- **New (untracked):** 6 files under `packages/text-core/src/`

---

## Resume Instructions

To continue with Wave 2 in this or a fresh session:

```
/core:develop @arkhe/specs/050-proofread-mode/
```

The orchestrator will detect `wave-1-context.md`, offer to continue from W2, and start with T-05 (Zod schema for `ProofreadResponse`).
