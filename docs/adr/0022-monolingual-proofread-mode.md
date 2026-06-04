# ADR-0022: Monolingual Proofread Mode

**Date:** 2026-06-01
**Status:** Accepted (2026-06-02 — Waves 1–6 shipped on `feat/050-proofread-mode`)
**Deciders:** Joaquim Costa
**Related spec:** [arkhe/specs/050-proofread-mode/](../../arkhe/specs/050-proofread-mode/)
**Related ADRs:** ADR-0014 (normative vs descriptive), ADR-0020 (dictionary collections), ADR-0021 (glossary↔dictionary integration contracts, prompt-cache invariance)

## Context

Skrebe's editor was built as a split-view English → Kriolu translation surface (`/editor/[id]`, `DocumentBundle.source/target`). Real usage has shifted: curators frequently work on already-translated or natively-authored Kriolu prose with no English source. The split view wastes screen real estate; more importantly, the AI surface (`/api/translate` is bilingual; `/api/suggest` is per-annotation only) doesn't match the monolingual proofreading flow. Curators want the AI to read the finished Kriolu, the glossary policies (ADR-0021), the opted-in dictionary collections (spec 049), and the local linter output, then propose revisions they review as a diff — never silently rewriting the buffer.

Six contract-level decisions need durable rationale.

The single load-bearing constraint at every boundary: **ADR-0021's prompt-cache byte-identity invariance must extend to the new route.** Empty optional context → byte-identical prompt to the committed baseline fixture.

## Decision

We ship six interdependent contracts. They derive from the foundational on-demand-only, diff-before-apply, prompt-cache-invariant posture and are too coupled to live in separate ADRs.

### 1. Editor mode derives from `DocumentBundle` shape; the schema flag is opt-in

`DocumentBundle.mode?: "monolingual" | "bilingual"` is additive and optional. When absent, the editor derives monolingual when `source` is empty/absent. The explicit flag exists for future-proofing (an authoring affordance that pins a bundle to monolingual even if `source` is later populated) but is not required for v1 — every existing bundle works without migration.

Rejected alternatives:

- **A new route `/editor-mono/[id]`** — would fork the editor's state machine, duplicate context wiring (glossary, dictionary, user words), and pollute the URL space.
- **A mandatory `mode` field with a migration** — needless schema churn; the derivation rule is unambiguous for every observed bundle today.

### 2. Trigger is on-demand only — no always-on background runs

Two trigger surfaces: a `[Proofread ▾]` toolbar button (whole-doc or selection) and a per-paragraph ✦ gutter button. No debounced auto-runs, no streaming "as you type" suggestions.

Rationale:

- **Cost predictability.** Each LLM call is bounded by a user gesture. Whole-doc on a 5000-char document is one request; the curator chooses when to spend it.
- **Stale-range hygiene.** Always-on regenerates on every keystroke, which sidesteps stale ranges by brute force. On-demand means stale ranges are visible and must be handled deliberately — see decision 3.
- **Cognitive load.** Curators are deliberate; an unrequested rewrite interrupting their flow is a distraction, not a help. Validated by the CHI 2025 paragraph-level edit study (cited in `/Users/jcosta/.claude/plans/peppy-sniffing-book.md` research synthesis).

Rejected alternatives:

- **Grammarly-style continuous proofread** — wrong cost model + interruption profile for a small-team curator product.
- **On-save proofread** — surprises the user; curators don't want a long-running LLM call between Ctrl-S and the file being written.

### 3. Stale proposals are surfaced, never silently applied or silently discarded

Every proposal carries a content-derived `paragraphId` (`SHA-1(normalize(text))` truncated to 8 chars + `:` + `startOffset`). Before applying any proposal, the validator recomputes the hash at the proposed offset; if it differs, the card flips to `🔒 Outdated` and surfaces a `↻ Re-run` button. `Accept all` explicitly skips outdated cards with a transient toast.

Rationale:

- **Trust.** Silently applying a stale offset can produce garbled text; silently discarding wastes the LLM call invisibly and degrades user trust ("I clicked, where did it go?"). The GitHub PR pattern of `Outdated` preserves the LLM's intent while making the consequence of the user's edit explicit.
- **Reuse.** The existing `applyCandidateInEditor()` validator (`lint-decorations.ts`) already does range-staleness checks for ALUPEC fixes; extending it to compare paragraph hashes keeps the safety net in one place.

Rejected alternatives:

- **Auto-discard on any edit** — silently throws away the LLM work; trust erosion.
- **Auto re-run on edit** — defeats the on-demand model (decision 2); also expensive.
- **Apply with offset adjustment** — heuristic-driven, brittle, and indistinguishable from a bug when wrong. Wrong text in the wrong place is the worst outcome.

### 4. Two distinct UI modes, keyed to trigger source

Per-paragraph trigger → inline diff overlay in CodeMirror (red strikethrough on removed text, green ins on added text), with a floating popover for rationale and the two-Tab idiom (first Tab navigates to next changed span, second Tab/Enter accepts) keyed at `Prec.highest` to avoid CM6 default-keymap collisions (per the documented `cm6_keymap_collision_window_handler` learning).

Whole-document trigger → right-rail proposal queue (each card: paragraph anchor + rule chips + `<InlineDiff />` + Accept / Ignore / Edit-then-accept). Mobile collapses the rail to a `BottomSheet` at 50/90 snap.

Rationale (research-grounded — see `peppy-sniffing-book.md` synthesis with sources cached under tag `ai-diff-ui`):

- **Inline overlay for single-paragraph polish** matches Cursor Cmd-K and Sudowrite Quick Edit. The diff stays in the writer's visual flow; no context switch.
- **Right-rail queue for batch review** matches Sudowrite Feedback and GitHub PR review. Rendering 12 inline overlays simultaneously is overwhelming; a queue with j/k navigation scales.
- **One mode for both triggers** was considered (right-rail only) but loses the focused inline experience without saving meaningful code (the rail's existence still requires ProposalCard + InlineDiff + reducer).

### 5. Structured-output AI route mirrors `/api/translate` posture exactly

New `POST /api/proofread` endpoint. Same model factory, same BYOK headers, same eval-mode header, same rate-limit middleware, same prompt-cache XML envelope discipline. First adoption of `generateObject()` (Zod schema) in this codebase — `/api/translate` uses `generateText()`, `/api/suggest` uses `generateText()` + manual JSON parse. The proofread response is large and multi-field; manual JSON parse is too risky.

Caps (FR-007) are deliberately stricter than translate's: 20,000 chars (4× translate) for the document, 200 paragraphs, 200 rule hints. The route returns HTTP 413 on the first cap violated, with a `code` naming the cap.

Rationale:

- **Consistency.** A new posture would mean a new BYOK error path, a new rate-limit story, and a new eval-mode contract; copying translate's posture inherits the safety properties for free.
- **Schema safety.** `generateObject()` validates against Zod; a malformed model response is a typed error, not a crash inside a JSON parser.
- **Defense in depth.** Server-side filtering drops proposals with unknown `paragraphIds` or fabricated `before` text; client-side filtering drops style proposals when `skipStyle` is set. Both layers must agree.

Rejected alternatives:

- **Reuse `/api/suggest`** — fundamentally per-annotation, not per-paragraph; conflating them would force a clumsy union type and double the prompt-cache invariance test surface.
- **Streaming `generateObject()`** — feasible (Vercel AI SDK supports partial structured output) but adds reducer complexity; v1 ships one-shot.

### 6. Edit scope is four categories with per-run knobs; style rewrites have defense in depth

The proofreader proposes revisions in four categories: `orthography` (context-sensitive ALUPEC + calques), `glossary` (policy enforcement against ADR-0014 normative entries), `style` (sentence-level fluency rewrites), and `register` (formal ↔ informal switch). Each proposal carries `categories[]` + `ruleIds[]` so future per-rule suppression can hook in without a schema change.

Style is the highest hallucination surface. Three defenses:

1. **Prompt instruction** — system prompt forbids style rewrites when `skipStyle: true`.
2. **Client toggle** — `[☐ Skip style rewrites]` per-run.
3. **Client-side category filter** — proposals tagged solely as `style` are dropped client-side when `skipStyle` is set, even if the LLM ignored the instruction.

Register is similarly defended: when register is `neutral` (default), proposals tagged solely as `register` are dropped.

Rationale:

- **Curator control.** Style and register are subjective; the curator must own the decision to invite them.
- **Eval coverage.** `proofread-pairs.json` covers each category with at least one example; the scorer measures per-category precision separately so style regressions are visible.

Rejected alternatives:

- **Ship only orthography + glossary** — defers the most user-visible proofreading polish; users asked for style help.
- **Allow free-text custom prompts** — too much surface area; `[Register ▾]` is the only structured knob in v1. Custom prompts are a v2 candidate.

## Consequences

**Positive:**

- Single editor surface; no route fork.
- Curators get AI proofreading help that respects existing glossary + dictionary context without re-engineering the context resolution.
- Prompt-cache invariance preserved across the new route (ADR-0021 contract honored).
- Stale ranges are visible and recoverable; no silent data loss.
- Mobile parity from day one (BottomSheet pattern from spec 048).

**Negative:**

- Adds a third AI route (translate, suggest, proofread) to maintain. Each carries its own cap table, prompt fixture, and BYOK error path; the proofread route adds a new structured-output schema fixture.
- Style category remains the long-pole risk surface; per-category precision in eval baseline must be watched.
- Paragraph-stable IDs are a new infrastructure piece; the hash+offset scheme works for v1 but if Markdown structure changes become a frequent cause of false-stale flips, we may need to invest in a proper mdast-anchored ID scheme.
- The two-Tab idiom has a learning curve; the help affordance must communicate it explicitly.

**Neutral:**

- `DocumentBundle.mode` field is reserved for v2 explicit mode-switching UI; not exercised in v1 but in the type system.
- `/api/proofread` uses `generateObject()` for the first time in this codebase; if it proves robust we should migrate `/api/suggest` to the same pattern.

## What shipped (post-acceptance notes — 2026-06-02)

Six waves on `feat/050-proofread-mode`:

- **Wave 1** — `paragraph-hash.ts` + `segment-paragraphs.ts` in text-core; `DocumentBundle.mode` field; `editor/[id]/page.tsx` derives `isMonolingual` and renders single-pane when the bundle is monolingual.
- **Wave 2** — `proofread-prompt.ts` + `proofread-schema.ts` in llm-core; `POST /api/proofread` route in skrebe-web with FR-007 caps + server-side filtering + the same `x-eval-run` posture as translate; `proofreadService` client; prompt-invariance baseline fixture committed (FR-006).
- **Wave 3** — `useProofread` reducer; `ProposalCard` / `ProposalRail` / `ProofreadToolbar` mounted via a thin `<aside>` in `editor/[id]/page.tsx` (NOT `WorkbenchShell` — see "Open architectural choices" in plan.md); `useWorkbenchShortcuts` enhanced with `y` / `n` / `j` / `k`; IssuesPanel "Proofread paragraph" CTA wired.
- **Wave 4** — `proofread-overlay` CM6 extension (inline diff via `Decoration.mark()`); `ProofreadPopover` with rule chips + rationale; two-Tab idiom keymap at `Prec.highest`; gutter ✦ button; `stale-detector` recomputes paragraph-hash on each CM6 update; `applyCandidateInEditor` paragraph-hash check; single-overlay-at-a-time enforcement.
- **Wave 5** — `mobile/ProposalSheet.tsx` (BottomSheet 50/90 snap); all proposal CTAs `min-h-[44px] md:min-h-0`; popover anchors widen `anchorRect` with optional `viewportWidth` + `placement` (above-flip when the diff is in the bottom 30% of the viewport); IssuesPanel CTA auto-closes the mobile IssuesPanel sheet then `scrollIntoView` the overlay; in-component "Continue on desktop" affordance was DELIBERATELY OMITTED per FR-009.
- **Wave 6** — `proofread-pairs.json` (12 pairs, all four categories ≥ 2); `runner-proofread.ts` (3-attempt majority vote, `x-eval-run`, snapshot under `arkhe/eval/runs/`, baseline at `arkhe/eval/proofread-{model}-baseline.json`); `score-proofread.ts` (per-category precision + ALUPEC delta with unit tests); `eval:proofread` pnpm script; Playwright smoke flows + a11y audit; this ADR finalized; CLAUDE.md updates.

The production deltas from plan.md "Design Assets" all landed: CM6 `Decoration.mark()` replaced the prototype's `contentEditable` paragraphs; `generateObject()` replaced `ProofreadData.jsx` cans; `fast-diff` segment arrays render the API-returned `before`/`after` spans; SHA-1 short-hash + offset replaced the FNV-1a stand-in; the mobile sheet is the real `BottomSheet` primitive.

A v2 candidate surfaced during W4/W5: a per-change hover mini-toolbar (✓ / ✕ at the diff-hunk level) was deferred — see the W4 confessions for the rationale.

## Refactor follow-up (2026-06)

A chrome-only refactor (`feat/050-proofread-refactor`, W1–W5) reshaped the activity bar, editor surface, and header IA around the existing pipeline. **Behavior is unchanged** (FR-001…FR-009, the API contract, paragraph segmentation, hash-based stale detection, and ADR-0021 prompt-cache invariance are all preserved by construction — the `/api/proofread` route, `proofreadService`, prompt builders, `useProofread` reducer, `applyCandidateInEditor`, and the paragraph-hash stale detector were not touched). The v2 mini-toolbar shipped here (see [`arkhe/specs/050-proofread-mode/refactor-plan.md`](../../arkhe/specs/050-proofread-mode/refactor-plan.md) §W3).

**No new ADR is needed.** The `RightPanel` union (`packages/skrebe-web/src/types.ts`) already enforces mutual exclusion across panel slots at the type level; W5 only added a `"proofread"` member + UI semantics ("the Proofread slot occupies the Issues slot in monolingual mode") and a mode-coercion effect on bundle-mode flip. Revisit only if review surfaces a stronger structural argument for a separate ADR.

**Known follow-up — bilingual create flow (Skrebe IA, out of scope here).** During the W6 docs pass we noticed the consequence of the W1 chrome branch: today's only first-class create surface is the `[+ New]` button on `/skrebe`, which always produces a monolingual bundle (`adapter.create({ title })` with zero args → `target`-only → `getBundleMode() = "monolingual"`). The `+ Add English source` affordance inside the editor's target-pane header exists, but it is suppressed in monolingual mode (per refactor-plan §4 — "no conversion command between mono ↔ bilingual"). A curator who wants to start a brand-new English → Kriolu translation has no first-class entry point today; the path is import-an-existing-`.papia.json` or use the FS folder mode. **Decision:** treat as a Skrebe-side IA gap to be addressed by a separate spec (Home create modes / chevron menu options / `New bilingual` item), not as part of this refactor PR. Cross-references: [`arkhe/specs/050-proofread-mode/spec.md` §Visual Direction (monolingual, post-refactor)](../../arkhe/specs/050-proofread-mode/spec.md), [`visual-audit.md` §Refactor delta](../../arkhe/specs/050-proofread-mode/visual-audit.md).

## See also

- [spec.md](../../arkhe/specs/050-proofread-mode/spec.md) — requirements
- [plan.md](../../arkhe/specs/050-proofread-mode/plan.md) — wave breakdown
- [api-contract.md](../../arkhe/specs/050-proofread-mode/api-contract.md) — wire schema + cap codes
- [data-models.md](../../arkhe/specs/050-proofread-mode/data-models.md) — paragraph hash, proposal lifecycle
- [reuse-matrix.md](../../arkhe/specs/050-proofread-mode/reuse-matrix.md) — REUSE/ENHANCE/CREATE classifications
- ADR-0014 — normative vs descriptive boundary (proofread respects it)
- ADR-0021 — prompt-cache byte-identity (proofread route inherits the contract)
- `/Users/jcosta/.claude/plans/peppy-sniffing-book.md` — research synthesis (Cursor / Sudowrite / GitHub PR / Grammarly patterns), cached under tag `ai-diff-ui`
