# Kriolu Proofread Mode Specification

**Spec ID:** 050-proofread-mode
**Status:** Complete (Phase 5 — W1–W7 shipped, all blocker bugs cleared)
**Created:** 2026-06-01
**Completed:** 2026-06-02

---

## Summary

Skrebe's editor was built as a split-view English → Kriolu translation surface. Actual usage has shifted: curators frequently work on already-translated or natively-authored Kriolu prose where there is no English source. This spec adds a **monolingual proofreading mode** where the AI reads the live Kriolu document plus the user's existing context (global glossary, dictionary collections opted into translation context, user word list, local ALUPEC linter output), then proposes revisions the user reviews as a **diff with accept/reject** — never silently rewriting the buffer.

Two trigger modes ship together with two distinct UI shapes:

- **Per-paragraph "Quick Polish"** — inline diff overlay in CodeMirror (Cursor Cmd-K / Sudowrite Quick Edit pattern).
- **Whole-document "Review"** — right-rail proposal queue on `WorkbenchShell`, collapsing to `BottomSheet` on mobile (Sudowrite Feedback / GitHub PR review pattern).

The proofread route preserves ADR-0021 prompt-cache byte-identity invariance (empty glossary + empty dictionary context → byte-identical to a neutral baseline).

---

## Requirements

### FR-001: Monolingual editor mode

**Description:** When a `DocumentBundle` is monolingual (explicit `mode: "monolingual"` OR `source` empty/absent), the editor renders a single full-width Kriolu pane instead of SplitView. Toolbar gains `[Proofread ▾]` and a `[Register ▾]` select. The per-paragraph ✦ gutter affordance is visible.

**Acceptance Criteria:**

- [ ] Opening a bundle with `mode === "monolingual"` renders single-pane editor (no SplitView, no source pane).
- [ ] Opening a bundle without `mode` but with empty/absent `source` renders monolingual by derivation.
- [ ] Opening a bundle with non-empty `source` renders the existing SplitView (no behavior change).
- [ ] Toolbar shows `[Proofread ▾]` + `[Register ▾]` only in monolingual mode.
- [ ] Linter decorations + glossary highlights work identically in monolingual mode.
- [ ] Switching mode is a bundle save; not a per-session toggle.

### FR-002: Per-paragraph trigger and inline diff overlay

**Description:** A `✦` button in the editor gutter for each paragraph; clicking it (or invoking the keyboard shortcut while the cursor is in a paragraph) triggers a proofread of that paragraph only. Proposed changes render as CodeMirror inline decorations: red strikethrough on removed text, green inline insertions. A floating popover below the diff shows rule chips and a one-sentence rationale.

**Acceptance Criteria:**

- [ ] Each paragraph (Markdown-aware: skips frontmatter, fenced code, MDX) gets a `✦` gutter button on hover.
- [ ] Triggering on a paragraph with no proposed changes shows "Looks good." for 1.5s and dismisses.
- [ ] Diff renders as CM6 `Decoration.mark()` — red strikethrough + green ins — at the exact span boundaries returned by the API.
- [ ] Floating popover anchors to the bottom of the diff line; shows up to 3 rule chips (e.g., "Calque", "Glossary", "Style"); shows a one-sentence rationale.
- [ ] Keyboard contract (two-Tab idiom from Copilot NES): first `Tab` navigates to next changed span (gutter cursor jump); second `Tab` or `Enter` accepts the focused span; `Esc` rejects all spans in the paragraph and clears the overlay.
- [ ] Triggering ✦ while another paragraph already has an active overlay first dismisses the previous overlay (only one inline overlay active at a time).
- [ ] Accepting all spans completes when the paragraph has none left.

### FR-003: Whole-document trigger and right-rail review queue

**Description:** Toolbar `[Proofread ▾]` exposes "Whole document" and "Selection" actions. Whole-document runs proofread across all paragraphs and renders proposals as a queue in a right rail. Each proposal renders as a `ProposalCard` (header + `<InlineDiff />` body + footer with [Accept] / [Ignore] / [Edit then accept]). Rail header shows "Proofread (N)" + [Accept all] + [Reject all].

**Acceptance Criteria:**

- [ ] Whole-document run posts one request containing all paragraphs to `/api/proofread` (not N independent requests).
- [ ] Rail renders one card per paragraph that has at least one proposed change; paragraphs with no changes are skipped (not "Looks good." rows).
- [ ] Cards are ordered by paragraph appearance in the document.
- [ ] Card chrome: paragraph anchor (#N), rule chips (max 3), `<InlineDiff />`, one-sentence rationale, `[Accept]` `[Ignore]` `[Edit then accept]`.
- [ ] [Accept all] applies every non-outdated, non-ignored card in document order via the existing `applyCandidateInEditor` validator path; outdated cards are skipped (NOT silently applied).
- [ ] [Reject all] dismisses the rail (after confirmation via the existing `ConfirmDialog`).
- [ ] j/k navigates between cards; y accepts the focused card; n ignores; Esc closes the rail.
- [ ] Selecting a card scrolls the editor to the paragraph and highlights it.
- [ ] Mobile (viewport `< md`): the rail renders as a `BottomSheet` with 50% / 90% snap points.

### FR-004: Stale-range handling (paragraph hash)

**Description:** Each proposal carries a content-derived `paragraphId` (`SHA-1(normalize(text))` short-hash + offset) computed at request time. Before applying any proposal, the validator recomputes the hash at the proposed offset in the current document. If the hash differs, the card flips to "🔒 Outdated" state and surfaces a `↻ Re-run` button. The change is **never silently applied** with a stale offset.

**Acceptance Criteria:**

- [ ] Editing any character inside a paragraph that has an active proposal flips that card to "Outdated" within 100ms (Dexie or CM6 update tick).
- [ ] Outdated cards visually dim (~50% opacity); [Accept] is replaced by [↻ Re-run].
- [ ] Editing in a different paragraph does NOT affect non-edited cards (proposal IDs are stable across other paragraphs' edits).
- [ ] Clicking [↻ Re-run] re-submits only that paragraph and replaces its card with fresh proposals (preserves [Ignore] state if user re-ignores).
- [ ] [Accept all] explicitly skips outdated cards with a transient toast: "Skipped N outdated cards — re-run to refresh."
- [ ] If the user deletes a paragraph entirely, its card disappears (proposal ID no longer resolvable to an offset).

### FR-005: Edit scope — four categories, per-run controls

**Description:** The proofreader proposes revisions in four categories:

1. **ALUPEC orthography & calques** — context-sensitive forms beyond static rules (Portuguese interference, ambiguous digraphs).
2. **Glossary policy enforcement** — rewrites to match global glossary `must` / `should` / `avoid` normative policies (ADR-0021).
3. **Style / fluency** — sentence-level rephrasing for clarity and naturalness while preserving meaning.
4. **Register switch** — formal ↔ informal rewrites when a `register` target is selected.

Each proposal carries `ruleIds[]` + `categories[]` so future per-rule suppression can hook in without a schema change.

**Acceptance Criteria:**

- [ ] Toolbar `[Register ▾]` exposes `neutral` (default), `formal`, `informal`. Selection is per-run; not persisted.
- [ ] Toolbar `[☐ Skip style rewrites]` toggle is per-run; not persisted. When checked, the request body sets `skipStyle: true` and the prompt explicitly forbids style rewrites.
- [ ] Proposals returned with category `style` are filtered out client-side as a defensive check when `skipStyle` is on (defense-in-depth against prompt non-compliance).
- [ ] Each proposal has at least one `category` from the four enum values.
- [ ] When register is `neutral`, no register-category proposals are returned.

### FR-006: Prompt-cache invariance (ADR-0021 contract)

**Description:** The proofread system + user prompt is byte-identical to a neutral baseline when no optional context is supplied. This preserves implicit prompt-cache hits across BYOK providers that support it.

**Acceptance Criteria:**

- [ ] With empty `glossary`, empty `dictionary`, empty `userWords`, empty `ruleHints`, `register: "neutral"`, `skipStyle: false` → rendered user prompt is byte-identical to the committed baseline fixture.
- [ ] Adding a non-empty `glossary` injects a `<glossary>` block at the same position translate uses; no other bytes change.
- [ ] Adding a non-empty `dictionary` injects a `<dictionary_context>` block between `<accepted_vocabulary>` and `<source_text>`, identical to spec 049 FR-006 position.
- [ ] Empty optional fields do NOT emit empty tags (no `<glossary></glossary>` artifacts).
- [ ] Unit test commits the baseline fixture and asserts byte-identity.

### FR-007: Request capping (server-side safety)

**Description:** The route caps payload sizes to prevent runaway token costs and protect the prompt-cache invariant.

**Acceptance Criteria:**

- [ ] Total document text capped at **20,000 chars** (4× the translate cap, since proofread sends the whole doc). Requests above cap → 413 with explicit error code.
- [ ] Paragraph count capped at **200** per request. Overflow → 413.
- [ ] Glossary capped at 50 entries (mirrors translate).
- [ ] Dictionary capped at 200 entries (mirrors translate); overflow drops newest collections first.
- [ ] User words capped at 100 (mirrors translate).
- [ ] Rule hints capped at 200 annotations total; overflow drops `warning` first, preserves `error`. `info` severity is excluded client-side per plan.md "Open architectural choices" (strictSpec rules are not surfaced to the proofreader in v1) AND rejected by the route's Zod schema.

### FR-008: Eval baseline + regression harness

**Description:** A new eval pair set + scorer validates the proofreader against a curated Kriolu prose corpus. The harness mirrors the translation eval pattern (3-attempt majority vote, baseline snapshot, regression detection).

**Acceptance Criteria:**

- [ ] `proofread-pairs.json` contains 10–15 Kriolu paragraphs covering all four categories (FR-005), each with at least one acceptable revision and one set of forbidden patterns.
- [ ] `runner-proofread.ts` calls `POST /api/proofread` with `x-eval-run: 1` header (temperature 0 + topK 1) and writes a snapshot to `arkhe/eval/runs/proofread-{model}-{ts}.json`.
- [ ] `scoreProofreadPair()` computes per-category precision and ALUPEC compliance score; pass requires ≥75% precision per category present and ALUPEC ≥ baseline.
- [ ] `pnpm -C packages/skrebe-web eval:proofread` runs end-to-end against `localhost:3001`.
- [ ] Baseline regression flags failures and ALUPEC drop ≥ 5 points (mirrors translation eval thresholds).

### FR-009: Mobile parity

**Description:** Both modes work on mobile viewports (`< md`) by collapsing the rail to a `BottomSheet` (50/90 snap), reusing the spec 048/049 mobile pattern.

**Acceptance Criteria:**

- [ ] Whole-document review opens as `BottomSheet` at 50% snap; expands to 90% on card selection.
- [ ] Per-paragraph ✦ trigger renders inline diff overlay in CM6 identically to desktop; the popover anchors below the diff and is touch-tappable.
- [ ] [Accept] / [Ignore] CTAs are ≥ 44px tap target.
- [ ] Mobile-specific: a "Continue on desktop" affordance is NOT shown (full feature parity).

### FR-010: Two-level reject (session ignore now; rule suppression future)

**Description:** v1 ships session-level [Ignore] only. The response schema includes `ruleIds[]` per proposal so future "Skip this rule type for this document" can hook in without a schema bump.

**Acceptance Criteria:**

- [ ] Ignored card dismisses from the rail but reappears on next [Proofread ▾] run (session-scoped only).
- [ ] No rule-suppression UI in v1. Schema includes `ruleIds[]` field reserved for future use.

---

## Non-Functional Requirements

### NFR-001: Performance

- Whole-document proofread of a 5000-char doc (≈30 paragraphs) returns in ≤ 8s p95 against Gemini 2.5 Flash.
- Inline diff overlay paints within 50ms of response receipt.
- Paragraph-hash recomputation on every CM6 update transaction is ≤ 5ms for a 30-paragraph doc.

### NFR-002: Accessibility

- All proposal-card interactive elements meet WCAG 2.1 AA contrast on both light and dark themes.
- Focus rings on cards use the existing `--ring` token with `ring-offset-2` (per spec 048 W5c learning).
- Keyboard-only flow completes accept/reject/navigate without mouse.
- ARIA-live region announces "Proposal accepted" / "Proposal ignored" / "N proposals remaining" to assistive tech.

### NFR-003: Privacy

- Document content sent to the LLM follows the same BYOK + provider posture as translate. No new data egress contract.
- No proposal payload is persisted server-side; client-only state during the review session.

### NFR-004: Cost predictability

- Trigger model is on-demand only — no debounced background runs. Cost is bounded by user action.
- Whole-document run: one request per click; no per-paragraph fan-out.

---

## Out of Scope (Deferred)

- **Always-on / debounced proofread** — explicit decision to defer; would change the cost profile.
- **Two-level reject persistence** — "Skip this rule type" UI deferred to v2; schema is forward-compatible.
- **Bilingual proofread** — proofreading the target pane alongside source comparison; deferred until monolingual ships and is validated.
- **Custom prompt input from user** — "rewrite as more formal" free-text instruction. Deferred; `[Register ▾]` is the only structured knob in v1.
- **Streaming proposals** — response is one-shot via `generateObject()`. Streaming structured output across paragraphs is feasible but not v1.
- **Per-collection toggle for proofread context** — v1 reuses spec 049's `translationContextCollections` preference. A separate proofread-context toggle is a v2 candidate.
- **CLI parity** — `@papia/text-cli` does not gain proofread in v1; CLI continues to operate on linter rules only.

---

## Visual Direction

**Source:** hifi click-through prototype at `.claude-design/skrebe-proofread/design_handoff_proofread_mode/` (HTML/React-via-Babel; canned proposals; `contentEditable` paragraphs stand in for CM6). The README is the contract; `proofread.css` is the visual source of truth.

**Status:** Locked. Production work re-derives against CM6 + the real `/api/proofread` route while keeping the visual spec pixel-faithful.

### Locked design choices

| Knob                  | Chosen variant                                                                                                      | Rejected variants                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Inline diff treatment | **blocks** — strike-through del on 12% destructive tint + green ins on 16% success tint, 4px radius, 2px ins margin | `strike` (line-through only), `underline` (del underlined / ins bold) |
| Right-rail layout     | **stack** — full `ProposalCard`s, one per paragraph                                                                 | `compact` (3-line clamp), `grouped` (eyebrow headers by category)     |
| Rule chip style       | **soft** — 10% primary tint bg, primary text, `--radius-full`, 10px/700                                             | `outline`, `dot`                                                      |

### Reference frames (`screenshots/`)

| File                         | What it shows                                                                                                                                                                                                         |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `01-editor-monolingual.png`  | Monolingual editor — single Kriolu pane, `MONOLINGUAL` badge, toolbar (Proofread ▾ / Register / Skip style), live lint wavy underlines + dotted glossary highlights, hover-revealed ✦ gutter                          |
| `02-inline-quick-polish.png` | Per-paragraph Quick-Polish overlay — blocks diff inline + popover with rule chips, "2 changes" pending count, rationale, Accept all / Reject                                                                          |
| `03-review-rail.png`         | Whole-document Review rail — 380px sticky aside, stacked `ProposalCard`s (#N anchor, soft chips, diff body, rationale, Accept / Ignore / Edit then accept), header (Accept all / Reject all / close), kbd-hint footer |
| `04-outdated-rerun.png`      | Stale-range handling — sibling card flipped to 🔒 Outdated (55% opacity, ↻ Re-run replaces Accept) after edit; other cards unaffected                                                                                 |

### Token & primitive contract

- All color tints use the live-theme `oklch(from var(--token) l c h / α)` syntax — **never hardcode** so dark mode reactively matches.
- Body type for editor: **17px / 1.72** (deliberately larger than the 16px app default — proofreading is a reading task). Rail cards use 13–14px. Eyebrows use 10–11px uppercase with `letter-spacing: 0.1–0.2em`.
- Reuse `WorkbenchShell` tokens but **not** the shell itself — the proofread rail is a thinner `<aside>` mounted directly in `editor/[id]/page.tsx` (see plan.md "Open architectural choices").
- Animations: 150ms ease for color/opacity, 200ms ease-out for transform, 300ms for layout. **Entrances animate transform only, never opacity from 0** (reduced-motion + frozen states stay visible). No bounces.

### Production deltas vs the prototype

The prototype takes shortcuts we must un-take when porting:

- **Editor surface**: prototype uses a stack of `contentEditable` paragraph `<div>`s. Production uses CM6; inline diff = `Decoration.mark()` mark spans, gutter ✦ = CM6 `gutter()` extension. Re-derive rendering; keep the visual spec (colors, diff treatment, popover anchoring, chip styling) verbatim.
- **AI**: prototype canned in `ProofreadData.jsx`. Production = `POST /api/proofread` via Vercel AI SDK `generateObject()`.
- **Diff algorithm**: prototype's `diff.js` runs word-LCS client-side only to render the prototype. Production trusts the API's returned `before`/`after` span boundaries; client uses `fast-diff` segment arrays for rendering.
- **Hash**: prototype uses FNV-1a stand-in; production uses `SHA-1(normalize(text))` short-hash + offset (FR-004).
- **Mobile rail**: prototype has a faux device-shell frame; production uses the existing spec 048/049 `BottomSheet` primitive directly.

The full design rationale + token table + screen-by-screen behavior is in `.claude-design/skrebe-proofread/design_handoff_proofread_mode/README.md`. Implementers should read that README + `proofread.css` before touching W3/W4/W5 tasks.

---

## Visual Direction (monolingual, post-refactor)

**Source:** `.claude-design/Skrebe Proofread/design_handoff_proofread_mode_refactor/README.md` (handoff bundle) + this spec's [`visual-audit.md`](./visual-audit.md). Driven by `arkhe/specs/050-proofread-mode/refactor-plan.md`.

**Status:** W1–W5 of the refactor shipped on `feat/050-proofread-refactor` (commits `1406732` / `945c94f` / `becd685` / `52eceac` / `88fdb9a`). Behavior contract (FR-001…FR-009, prompt-cache invariance per ADR-0021, paragraph segmentation, hash-based stale detection) is **unchanged**. The refactor only reshaped the chrome, editor surface, and sidebar IA around the existing pipeline.

### What changed (delta from the v1 §Visual Direction above)

| Area                    | Pre-refactor (v1)                                                                   | Post-refactor (W1–W5)                                                                                                                                                                                                                                                                                                       | Resolves            |
| ----------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| Page header             | Two-band: `Header` + `ProofreadToolbar` underneath                                  | **Single consolidated header** in monolingual mode (`[Proofread ▾]` + `[Register ▾]` inline; `Check` hidden; run-options collapse into the dropdown). Bilingual header unchanged.                                                                                                                                           | A1, A6, A7, A10, E4 |
| Dialect toggle          | Audit A2 proposed removing it in monolingual                                        | **Kept on purpose** — Sotavento / Barlavento is an authoring concern that survives mode (overrides audit A2; documented as the deliberate refactor deviation)                                                                                                                                                               | A2 (override)       |
| Bottom status bar       | `0/N APPROVED` + `TM PAUSED` rendered in all modes                                  | Translation-flow chrome (`APPROVED`, `TM`) **suppressed** when `isMonolingual` — only `Saved locally`, doc word/character counts, and dialect remain                                                                                                                                                                        | E2                  |
| Drafts list (`/skrebe`) | Cards exposed no mode signal                                                        | **`MONOLINGUAL` / `BILINGUAL` chip** on each draft card (primary tint for mono; neutral for bilingual). Populated via `BundleListItem.mode` from `getBundleMode()`.                                                                                                                                                         | E5                  |
| Editor body             | CodeMirror default (SF Mono / Menlo, 16px), `lineNumbers()` always on, edge-to-edge | **Inter 17px / line-height 1.72** in a centered **card** (`bg-card`, `--radius-xl`, `shadow-sm`, max-width ~720–820px) on a `bg-background-secondary` rail. Line numbers default **off**; restored via a user setting at `/settings`. Driven by the `monolingual` prop down `EditorView → Editor → createEditorExtensions`. | A3, A4, A5, §9      |
| Right strip             | Free-form panel triggers, no mutual exclusion at the IA level                       | **Activity bar** semantics: one panel at a time across `issues` / `proofread` / `history` / `glossary` / `wordlist` / `reviewlog`. The **Proofread** slot replaces **Issues** in monolingual mode (icon = sparkle ✦, shared with the gutter ✦). Mode-coercion on bundle-mode flip prevents stale panel selection.           | C9, E3, E6          |
| Mobile bar              | Static tab set                                                                      | `MobileTabBar` swaps the Issues tab for **✦ Proofread** in monolingual mode; tap deep-links into the docked `ProposalRail` (or surfaces the `ProposalSheet` on the `editor/[id]` route per FR-009).                                                                                                                         | FR-009              |
| Per-span affordance     | Popover-only Accept / Reject for the whole paragraph                                | **Per-span hover mini-toolbar** (`✓` / `✕`) on every `del`/`ins` mark inside the inline overlay. CM6 `ViewPlugin` measures coordinates; React widget renders flush above the span.                                                                                                                                          | B4                  |
| Popover anchoring       | Popover anchored at top-LEFT of the viewport                                        | **Anchored under the diff line** via `view.update` push-based measurement pipeline; reduced-motion mode skips the `requestAnimationFrame` debounce and re-measures synchronously.                                                                                                                                           | B3                  |
| Inline diff treatment   | Adjacent `del` + `ins` segments crashed into each other                             | Horizontal gap between `del` and `ins` chips; title-case rule labels; chip schema constrained to up to 3 distinct labels + change-count badge.                                                                                                                                                                              | C2, C3, C4, B7      |
| Quick-Polish feedback   | No completion signal on Accept all                                                  | `Paragraph polished` **toast** on Accept all; popover dismisses; whole-doc empty result renders a `Looks good.` pill.                                                                                                                                                                                                       | B5, B6              |
| Token contract          | (unchanged)                                                                         | All values still come from existing `globals.css` oklch tokens; no new tokens introduced. Diff tints use `oklch(from var(--token) l c h / <alpha>)` so dark mode stays reactive.                                                                                                                                            | —                   |

### Known follow-up (out of refactor scope) — **closed by W7 / §10b**

- **Bilingual document creation flow.** _(Closed 2026-06-02 by Wave 7 §10b.)_ The Home `[+ New]` button was previously the only first-class create surface and always produced a monolingual bundle (`adapter.create({ title })` zero-arg → `target` only, no `source` → `getBundleMode() = "monolingual"`); the `+ Add English source` affordance inside the editor's target-pane header is suppressed in monolingual mode per refactor-plan §4. Wave 7 adds an explicit `StartChooser` modal — two equal `ChoiceCard`s (Kriolu draft vs. English → Kriolu) shown to the curator at creation time, with `adapter.create({ source: "", target: "" })` born-bilingual on the bilingual pick. The bilingual destination renders a `BilingualBadge` and a community-voice "Make a draft" CTA on the empty target column. The §4 non-goal (no mid-document mono ↔ bilingual conversion) is preserved — mode is still picked at creation time and frozen for the document's lifetime. See [refactor-plan.md §4](./refactor-plan.md), [ADR-0022 §Refactor follow-up (2026-06)](../../../docs/adr/0022-monolingual-proofread-mode.md), and [refactor-wave-7-context.md](./refactor-wave-7-context.md) for the closure record.
- **Source view (W7 / §9).** A `</>` icon button in the consolidated header now flips the monolingual surface between the manuscript card (Inter 17px) and an IDE / raw-source view (monospace, edge-to-edge, line-numbered gutter). The proofread inline overlay is suppressed in source view so the gutter belongs to line numbers; the `Proofread ▾` menu and the docked review rail remain the proofreading affordances. Persisted per-document via localStorage (not in the bundle schema — view preference, not content). See [refactor-wave-7-context.md](./refactor-wave-7-context.md) for the architecture.

---

## Dependencies

- **ADR-0021** prompt-cache byte-identity invariance — proofread route must comply.
- **Spec 049** `<dictionary_context>` injection, `useDictionaryContext` hook, `db.userPreferences.translationContextCollections` — reused identically.
- **Spec 048** dictionary collections data model and mobile sheet pattern — reused as-is.
- **Spec 047** `WorkbenchShell`, `Modal`, `useWorkbenchShortcuts`, `BottomSheet` primitives — reused with `useWorkbenchShortcuts` enhanced.
- **ADR-0014** glossary normative/descriptive boundary — proofread proposals respect it; proposals never invent glossary entries, they only consume them as policy hints.
- **Vercel AI SDK** `generateObject()` — first adoption in this codebase; SDK is already a dependency.
- **kriolu-prompt-expert** skill — used in Phase 2 / Wave 2 to refine the proofread prompt.
- **playwright:playwright-cli** skill — used for Phase 5 / final-wave smoke flows (mirrors spec 048/049 verification).

---

## Edge Cases & Risk Notes

- **Paragraph-hash collisions** — extremely unlikely (8-char SHA prefix + byte offset), but if two paragraphs in the same doc share a hash, the validator's offset disambiguates. Documented; not gated by FR.
- **Markdown structure changes** — if the user converts a paragraph to a list item between request and accept, the new paragraph splitter may classify it differently; the hash mismatches and the card goes Outdated (graceful fall-through).
- **LLM returns proposal with offset that doesn't correspond to any paragraph** — server validates `paragraphId` against the request's paragraph list; unknown IDs are dropped before returning.
- **Style rewrites are highest hallucination surface** — defense in depth: prompt instruction + per-run skip toggle + client-side category filter when skip is on + eval-corpus coverage of style category.
- **Register: informal with an MDX-heavy document** — code blocks are excluded from paragraph splitting, so register rewrites never touch them.
- **Quota / rate-limit** — same posture as translate (server-side rate-limit + BYOK passthrough).
- **Very long single paragraph (> 2000 chars)** — paragraph is sent as one unit; LLM may return multi-span diff. UI must handle multi-hunk inline diff per paragraph (already supported by `fast-diff` segment array).

---

## Acceptance — overall

The feature ships when:

1. All FR acceptance criteria pass (unit + integration tests).
2. NFR-001 / NFR-002 / NFR-004 measured and within thresholds.
3. Eval baseline committed with ≥75% per-category precision against `proofread-pairs.json`.
4. Playwright smoke flows pass: open monolingual doc → per-paragraph ✦ accept → whole-doc run → accept-all → outdated re-run → mobile sheet.
5. Prompt-cache invariance test green.
6. ADR-0022 (new — "Monolingual proofread mode") accepted.
7. CLAUDE.md `/editor/[id]` route description updated to reflect monolingual mode.
