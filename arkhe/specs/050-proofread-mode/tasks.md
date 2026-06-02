# Kriolu Proofread Mode Tasks

**Spec:** 050-proofread-mode
**Total Tasks:** 38
**Estimated Effort:** ~90–100h (~2–3 person-weeks)
**Branch:** `feat/050-proofread-mode`
**Design handoff:** `.claude-design/skrebe-proofread/design_handoff_proofread_mode/` (README + `proofread.css` + 4 screenshots)

> **Status legend:** SELECTED = ready to start · DEFERRED = parked · COMPLETED = merged. All Wave 1 tasks start SELECTED; later waves are SELECTED on entry per the wave checkpoint.

---

## Wave 1 — Foundations (text-core + bundle + editor branch)

**Goal:** paragraph segmentation + content hash · monolingual mode on the bundle type · editor renders single-pane when monolingual.
**Gate:** segmenter unit tests pass (frontmatter, fences, lists, blockquotes, MDX, edge cases). Bundle type compiles. Editor renders correctly for both bundle shapes.

### T-01: Markdown-aware paragraph segmenter

**Type:** feature · **Priority:** P0 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** none · **Wave:** 1
**Files:** `packages/text-core/src/tokenizer/segment-paragraphs.ts`, `packages/text-core/src/tokenizer/segment-paragraphs.test.ts`

#### Description

Implement `segmentParagraphs(text: string): Paragraph[]` that splits Markdown into prose paragraphs while skipping non-prose blocks. Pattern lifted from `vscode-papia/src/alupec/adapters/markdown-parser.ts`.

#### Acceptance Criteria

- [ ] Skips YAML frontmatter (`---` … `---` at doc start).
- [ ] Skips fenced code blocks (` ``` ` and `~~~`).
- [ ] Skips MDX import/export lines and JSX-only blocks.
- [ ] Lists and blockquotes: emit per-item paragraph entries (list items are addressable units).
- [ ] Edge cases covered: empty doc, single paragraph, doc with only frontmatter, trailing newline, CRLF.
- [ ] Each `Paragraph` exposes `{ text, startOffset, endOffset, kind: "prose" | "list-item" | "blockquote" }`.

#### Technical Notes

Use the existing markdown parser pattern; do **not** depend on a heavyweight Markdown AST library. Offsets are doc-relative char offsets. Normalize line endings to `\n` before computing offsets.

#### Verification

```bash
pnpm -C packages/text-core test -- segment-paragraphs
```

**Expected:** all suites green; ≥10 test cases.

---

### T-02: Paragraph content hash

**Type:** feature · **Priority:** P0 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** none · **Wave:** 1
**Files:** `packages/text-core/src/tokenizer/paragraph-hash.ts`, `packages/text-core/src/tokenizer/paragraph-hash.test.ts`

#### Description

Compute a stable, content-derived ID per paragraph for stale-range detection (FR-004).

#### Acceptance Criteria

- [ ] `normalizeForHash(text)` collapses whitespace, trims, and lowercases — implementation deterministic across platforms.
- [ ] `paragraphHash(text): string` returns full SHA-1 hex; `paragraphIdShort(hash): string` returns first 8 chars.
- [ ] `paragraphId({ hash, startOffset })` returns `"{8-char-prefix}:{startOffset}"` (e.g. `"a3f9c1d2:142"`).
- [ ] Same text at different offsets → different IDs (offset disambiguates).
- [ ] Stable across runs and platforms (test runs the same inputs twice + asserts equal output).

#### Technical Notes

Use Web Crypto `crypto.subtle.digest('SHA-1', …)` for browser parity; provide a Node fallback (`node:crypto`) so unit tests run in vitest jsdom + node environments. Target ≤5ms for a 30-paragraph doc (NFR-001).

#### Verification

```bash
pnpm -C packages/text-core test -- paragraph-hash
```

**Expected:** all suites green; determinism + offset-disambiguation assertions present.

---

### T-03: `DocumentBundle.mode?` field

**Type:** feature · **Priority:** P0 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** none · **Wave:** 1
**Files:** `packages/text-core/src/bundle/types.ts`, `packages/text-core/src/bundle/bundle.test.ts`

#### Description

Extend `DocumentBundle` with optional `mode: "monolingual" | "bilingual"`. Additive change — no migration. Derivation rule documented: when `mode` is absent, `mode === "monolingual"` iff `source` is empty/absent.

#### Acceptance Criteria

- [ ] `mode?: "monolingual" | "bilingual"` added to the bundle interface.
- [ ] `getBundleMode(bundle): "monolingual" | "bilingual"` helper derives from explicit `mode` or `source` emptiness.
- [ ] Round-trip: write+read of `.papia.json` preserves `mode` when set.
- [ ] No migration code: existing bundles without `mode` still parse.

#### Verification

```bash
pnpm build:core && pnpm -C packages/text-core test -- bundle
```

**Expected:** compiles; bundle tests pass; derivation helper covered.

---

### T-04: Editor monolingual branch

**Type:** feature · **Priority:** P0 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-03 · **Wave:** 1
**Files:** `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

#### Description

Derive `isMonolingual` from the loaded bundle (via `getBundleMode`) and conditionally render the single-pane shell vs. existing `SplitView`. W1 only flips layout — the rail mount point, toolbar, and ✦ gutter wire up in W3/W4.

#### Acceptance Criteria

- [ ] Bundle with `mode === "monolingual"` → single-pane editor (no `SplitView`, no source pane). Matches screenshot `01-editor-monolingual.png` framing (sans toolbar/decorations; those come in W3/W4).
- [ ] Bundle with `mode === "bilingual"` → existing `SplitView`, no behavior change.
- [ ] Bundle without `mode` derives correctly from `source` emptiness.
- [ ] Layout uses `--card` + `--radius-xl` + `36px 40px` padding for the doc surface (matches `proofread.css .pf-doc`).
- [ ] Existing decorations (linter, glossary highlights) keep working in single-pane mode.

#### Technical Notes

Reuse the existing CM6 mount; only the layout container changes. The `MONOLINGUAL` badge in the page header is part of this task (matches screenshot 01).

#### Verification

Open a monolingual fixture via `pnpm dev:web` and confirm single-pane rendering. Open a bilingual fixture to confirm no regression.

```bash
pnpm dev:web   # then visit /editor/<id> with both bundle shapes
```

**Expected:** single-pane shell renders; existing bilingual editor unchanged.

---

## Wave 2 — Prompt + API + service (depends on W1)

**Goal:** structured-output `/api/proofread` route with prompt-cache invariance.
**Gate:** prompt invariance test passes. Manual smoke against `/api/proofread` returns valid schema. Unit tests for request builder + service.

### T-05: Zod schema for `ProofreadResponse`

**Type:** feature · **Priority:** P0 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** none · **Wave:** 2
**Files:** `packages/llm-core/src/prompts/proofread-schema.ts`

#### Description

Author the Zod schema that `generateObject()` consumes (first adoption in this codebase). Mirrors `api-contract.md` response body verbatim.

#### Acceptance Criteria

- [ ] `proofreadResponseSchema` defines `{ proposals: ProofreadProposal[] }`.
- [ ] `ProofreadProposal` has: `paragraphId`, `before`, `after`, `rationale` (≤200 chars), `categories[]` (≥1 of `"orthography" | "glossary" | "style" | "register"`), `ruleIds[]` (can be empty).
- [ ] Exports both the Zod schema and the inferred TypeScript types.

#### Verification

```bash
pnpm build:core && pnpm -C packages/llm-core test -- proofread-schema
```

**Expected:** schema parses example responses from `api-contract.md`; rejects malformed.

---

### T-06: Proofread prompt builders

**Type:** feature · **Priority:** P0 · **Effort:** L · **Status:** COMPLETED
**Dependencies:** T-05 · **Wave:** 2
**Files:** `packages/llm-core/src/prompts/proofread-prompt.ts`, `packages/llm-core/src/prompts/__fixtures__/proofread-baseline.txt`

#### Description

Build the system + user prompts. System prompt = ALUPEC reviewer persona, rule taxonomy, category contract (FR-005). User prompt = XML envelope in the exact order specified in `api-contract.md`:

```
<glossary> → <accepted_vocabulary> → <dictionary_context> → <options> → <rule_hints> → <paragraphs>
```

Empty optional blocks are **omitted entirely** (no empty tags) to preserve byte-identity (FR-006).

#### Acceptance Criteria

- [ ] `buildProofreadSystemPrompt(variant: "neutral"): string` returns the persona + rule taxonomy + category contract.
- [ ] `buildProofreadUserPrompt(options): string` emits the envelope in declared order; empty blocks are omitted, never emitted as empty tags.
- [ ] Block positions for `<glossary>` and `<dictionary_context>` match `/api/translate` for cache reuse.
- [ ] Baseline fixture `__fixtures__/proofread-baseline.txt` committed (single paragraph `"BASELINE_TEST"`, all optional context empty, register `neutral`, `skipStyle: false`).
- [ ] System prompt explicitly forbids style rewrites when `<options>` has `skip_style_rewrites: true`.

#### Technical Notes

Refine with the `kriolu-prompt-expert` skill (see T-10). Mirror the XML-envelope convention from spec 049 (`translate-prompt.ts`) — that pattern has shipped and is the canonical approach.

#### Verification

```bash
pnpm -C packages/llm-core test -- proofread-prompt
```

**Expected:** unit tests for envelope ordering, empty-block omission, and per-flag emission pass.

---

### T-07: Prompt invariance test

**Type:** test · **Priority:** P0 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-06 · **Wave:** 2
**Files:** `packages/llm-core/src/prompts/proofread-prompt.invariance.test.ts`

#### Description

ADR-0021 cache invariance regression. Asserts the user prompt rendered with all-empty optional context + neutral register + `skipStyle: false` + single paragraph `BASELINE_TEST` is **byte-identical** to `__fixtures__/proofread-baseline.txt`.

#### Acceptance Criteria

- [ ] Test reads the baseline fixture from disk.
- [ ] Test calls `buildProofreadUserPrompt(...)` with the documented baseline inputs.
- [ ] Asserts exact string equality (no normalization, no whitespace trimming).
- [ ] Failure message points to `arkhe/specs/050-proofread-mode/api-contract.md § Invariance baseline` and ADR-0021.

#### Verification

```bash
pnpm -C packages/llm-core test -- proofread-prompt.invariance
```

**Expected:** test green; any byte change to the fixture requires a deliberate ADR-0021 update.

---

### T-08: `POST /api/proofread` route

**Type:** feature · **Priority:** P0 · **Effort:** L · **Status:** COMPLETED
**Dependencies:** T-05, T-06 · **Wave:** 2
**Files:** `packages/skrebe-web/src/app/api/proofread/route.ts`, `packages/skrebe-web/src/app/api/proofread/route.test.ts`

#### Description

Implement the route per `api-contract.md`. Mirrors `/api/translate` posture for BYOK headers, model factory, rate-limit, and `x-eval-run` deterministic mode. First adopter of `generateObject()` in this codebase.

#### Acceptance Criteria

- [ ] Zod-validates request body; 400 with `details[]` on invalid.
- [ ] Enforces FR-007 caps in the declared order. **Hard caps (413)**: `DOC_TOO_LARGE` for total chars > 20,000; `TOO_MANY_PARAGRAPHS` for paragraphs.length > 200. **Soft caps (silent, mirrors translate posture)**: glossary slices to 50; userWords slices to 100; dictionary drops newest collections first to ≤200 entries; ruleHints drops warning before error to ≤200. The codes `TOO_MANY_GLOSSARY`/`TOO_MANY_USER_WORDS`/`TOO_MANY_DICTIONARY`/`TOO_MANY_RULE_HINTS` are reserved in api-contract.md for a future strict mode and do not fire today. See wave-2-context.md Key Decisions for rationale.
- [ ] `dictionary` overflow drops **newest collections first** (mirrors translate).
- [ ] `ruleHints` overflow drops `warning` first, then `error`; `info` already excluded client-side (plan.md open choices) AND rejected by the route's Zod schema.
- [ ] Calls `generateObject({ schema: proofreadResponseSchema, …, providerOptions })` with `temperature: 0, topK: 1` when `x-eval-run: 1` is set.
- [ ] BYOK posture identical to translate: `getModel(request)` for header-driven provider; bypasses BYOK only for `x-eval-run: 1 + google` default.
- [ ] Server-side response filtering: drops proposals with unknown `paragraphId`; drops proposals whose `before` doesn't match the request paragraph's text verbatim; when `skipStyle: true`, drops style-only proposals (strips the `style` tag from multi-category ones); when `register: "neutral"`, drops register-only proposals.

#### Technical Notes

Reuse `model-factory.ts::getModel` and the rate-limit middleware from translate verbatim. Use `try { generateObject(...) } catch (ZodError | ModelError)` → 500 `MODEL_ERROR` with `details?`.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- api/proofread
```

**Expected:** route tests cover happy path, every 413 cap code, server-side filter rules, and BYOK header routing.

---

### T-09: `proofreadService` client

**Type:** feature · **Priority:** P1 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-05 · **Wave:** 2
**Files:** `packages/skrebe-web/src/services/proofreadService.ts`, `packages/skrebe-web/src/services/proofreadService.test.ts`

#### Description

Client transport that wraps `POST /api/proofread`. Forwards BYOK headers from settings (same posture as the translate service).

#### Acceptance Criteria

- [ ] `proofreadService.run(request): Promise<ProofreadResponse>` sends the request body with `Content-Type: application/json`.
- [ ] Forwards `x-ai-provider`, `x-ai-model`, `x-user-api-key` from user settings.
- [ ] On 413, throws a typed `ProofreadCapError(code, cap, received)` for UI to format.
- [ ] On 429, throws `ProofreadRateLimitError(resetAt)`.
- [ ] On 500/503, throws `ProofreadModelError(details?)`.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- proofreadService
```

**Expected:** transport tests with mocked `fetch` cover happy + every error class.

---

### T-10: Prompt refinement with `kriolu-prompt-expert`

**Type:** task · **Priority:** P1 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-06, T-08 · **Wave:** 2
**Files:** `packages/llm-core/src/prompts/proofread-prompt.ts`, `packages/llm-core/src/prompts/__examples__/proofread-examples.ts`

#### Description

Refine the system prompt against 3–5 hand-crafted examples covering all four categories (orthography, glossary, style, register). Commit examples as `.ts` so they're greppable and version-controlled.

#### Acceptance Criteria

- [ ] At least one example per category committed to `__examples__/proofread-examples.ts`.
- [ ] System prompt revisions reviewed by the `kriolu-prompt-expert` skill against ALUPEC fidelity. **W2 status: deferred to a focused follow-up session — the persona was authored against `ALUPEC_RULES_SUMMARY` + the documented project-memory entries (`alupec_and_conjunction_design`, `alupec_mas_vs_ma`), and the 5 examples include 4 category coverage + must/avoid glossary + neutral→formal register switch. A dedicated `kriolu-prompt-expert` consult before W6 eval is queued (does not block W3).**
- [ ] Examples include glossary-policy enforcement (must/should/avoid) and a register-switch case.
- [ ] After refinement, T-07 invariance baseline re-committed if the **neutral baseline** rendering changed (changes the cache contract — requires a note in this task's PR description).

#### Verification

```bash
pnpm -C packages/llm-core test -- proofread-prompt
```

**Expected:** tests still green; examples imported by at least one test.

---

## Wave 3 — Whole-doc UI / right rail (depends on W2)

**Goal:** end-to-end whole-doc flow on desktop. Visual reference: `screenshots/03-review-rail.png` + `proofread.css .rail / .pcard / .pf-toolbar` sections.
**Gate:** reducer unit tests; card/rail snapshot test; manual smoke (open monolingual doc → run whole-doc → cards render → accept-all collapses to empty rail).

### T-11: `useProofread` reducer

**Type:** feature · **Priority:** P0 · **Effort:** L · **Status:** COMPLETED
**Dependencies:** T-09 · **Wave:** 3
**Files:** `packages/skrebe-web/src/hooks/useProofread.ts`, `packages/skrebe-web/src/hooks/useProofread.test.ts`

#### Description

State container for the whole-doc + per-paragraph flows. Phases: `idle → fetching → review → applying`. Tracks ignored set, applied set, outdated map, and per-paragraph proposal cache. Pattern lifted from `ImportBundlePreviewModal`.

#### Acceptance Criteria

- [ ] `useProofread()` returns `{ state, dispatch, run, runParagraph, acceptCard, ignoreCard, editAndAccept, acceptAll, rejectAll, markOutdated, rerun }`.
- [ ] State machine transitions enforced (`idle → fetching → review`; only `review → applying → review`).
- [ ] `markOutdated(paragraphId)` flips a single card to `status: "outdated"` without touching siblings.
- [ ] `acceptAll` skips cards with `status === "outdated" | "ignored" | "applied"` and emits a count of skipped-outdated.
- [ ] Unit tests cover all transitions, the outdated-skip behavior, and per-paragraph re-run replacing only its own card.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- useProofread
```

**Expected:** all suites green; ≥12 cases.

---

### T-12: `ProposalCard` component

**Type:** feature · **Priority:** P0 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-11 · **Wave:** 3
**Files:** `packages/skrebe-web/src/components/proofread/ProposalCard.tsx`, `packages/skrebe-web/src/components/proofread/ProposalCard.test.tsx`

#### Description

Card per proposal. Head: mono anchor `#N` + ≤3 rule chips + (when stale) `🔒 Outdated` right-aligned. Body: `<InlineDiff />` (reused from version history) in **blocks** variant + one-sentence rationale. Footer: `Accept` (primary sm) · `Ignore` (ghost) · `Edit then accept` (ghost). Visual reference: `proofread.css .pcard*` + screenshot `03-review-rail.png`.

#### Acceptance Criteria

- [ ] Head shows mono-font paragraph anchor `#N` (e.g., `#1`), up to 3 soft chips, and the Outdated lock-icon eyebrow when status is outdated.
- [ ] `<InlineDiff />` reused (not re-implemented) and configured for **blocks** variant.
- [ ] States: default · `:hover` (primary/30 border) · `is-focused` (primary border + 2px ring) · `is-selected` (primary/50 border) · `is-outdated` (55% opacity).
- [ ] Outdated state replaces footer with single `↻ Re-run` button (Accept/Ignore/Edit hidden).
- [ ] `Edit then accept` swaps the body for a `<textarea>` prefilled with `proposal.after`; reveals `Save & accept` / `Cancel` actions.
- [ ] All tokens via `var(--…)`; no hardcoded oklch values.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- ProposalCard
```

**Expected:** snapshot test for each state; click handlers dispatch correct reducer actions.

---

### T-13: `ProposalRail` component

**Type:** feature · **Priority:** P0 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-12 · **Wave:** 3
**Files:** `packages/skrebe-web/src/components/proofread/ProposalRail.tsx`, `packages/skrebe-web/src/components/proofread/ProposalRail.test.tsx`

#### Description

Sticky right `<aside>`, 380px wide, `--background-secondary`, `--radius-xl`, `max-height: calc(100vh - 96px)`. Header: `PROOFREAD` eyebrow + count pill + Accept all / Reject all / close `✕`. Body: `ProposalCard` stack in document order, gap 12. Footer: kbd hint `j k move · y accept · n ignore · Esc close`. Empty state: "All set" message. Visual reference: `proofread.css .rail*` + screenshot `03-review-rail.png`.

#### Acceptance Criteria

- [ ] Renders only paragraphs with ≥1 proposed change (no "Looks good." rows).
- [ ] Cards ordered by paragraph appearance in the document.
- [ ] [Accept all] dispatches `acceptAll` and surfaces a toast "Skipped N outdated cards — re-run to refresh" when N > 0.
- [ ] [Reject all] confirms via the existing `ConfirmDialog` before clearing the rail.
- [ ] Selecting a card scrolls the editor to the paragraph and adds the `is-highlight` class (3px primary left inset) for 1.5s.
- [ ] Empty state message + kbd hint rendered when `state.cards.length === 0`.
- [ ] Mobile (`< md`): renders nothing — `ProposalSheet` (T-26) takes over via a media-query gate.

#### Technical Notes

The rail is a thin `<aside>` mounted directly in `editor/[id]/page.tsx` — **not** routed through `WorkbenchShell` (decision per plan.md "Open architectural choices"). Reuse the `WorkbenchShell` tokens but not the shell itself.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- ProposalRail
```

**Expected:** snapshot + interaction tests; ordering test; empty-state test.

---

### T-14: `ProofreadToolbar` component

**Type:** feature · **Priority:** P0 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-09 · **Wave:** 3
**Files:** `packages/skrebe-web/src/components/proofread/ProofreadToolbar.tsx`, `packages/skrebe-web/src/components/proofread/ProofreadToolbar.test.tsx`

#### Description

Toolbar above the doc surface. `[Proofread ▾]` (primary button with menu: "Whole document" / "Selection") + `REGISTER` label + `<select>` (Neutral | Formal | Informal) + `[☐ Skip style rewrites]` + right-aligned hint "✦ HOVER A PARAGRAPH TO QUICK POLISH". Visual reference: `proofread.css .pf-toolbar / .tool-* / .menu-*` + screenshot `01-editor-monolingual.png`.

#### Acceptance Criteria

- [ ] `[Proofread ▾]` opens a popover menu with two items: "Whole document" (subtitle "Review every paragraph in the right rail") and "Selection" (subtitle "Just the paragraph with your cursor").
- [ ] Menu uses the existing popover surface tokens (`--popover`, `--shadow-lg`, `--radius-lg`).
- [ ] `<select>` Register is per-run only; **not persisted** (no Dexie / localStorage write).
- [ ] `Skip style rewrites` checkbox is per-run only.
- [ ] Right-aligned hint uses 11px/700 uppercase eyebrow (`letter-spacing: 0.1em`, `--foreground-faint`).
- [ ] Toolbar bottom border = `1px solid var(--border)`.
- [ ] Layout matches `.pf-toolbar` exactly (8px/14px padding, gap 8).

#### Verification

```bash
pnpm -C packages/skrebe-web test -- ProofreadToolbar
```

**Expected:** menu open/close test; register select dispatches correct value; skip-style checkbox dispatches.

---

### T-15: Mount toolbar + rail in `editor/[id]/page.tsx`

**Type:** feature · **Priority:** P0 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-04, T-13, T-14 · **Wave:** 3
**Files:** `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

#### Description

Wire `ProofreadToolbar` above the doc and `ProposalRail` to the right when `isMonolingual && state.cards.length > 0`. Layout switches from `pf-body` (1 column) to `pf-body.with-rail` (1fr + 380px) when the rail is visible.

#### Acceptance Criteria

- [ ] Toolbar visible only when `isMonolingual === true`.
- [ ] Rail visible only when `isMonolingual && useProofread state has cards`.
- [ ] Layout `grid-template-columns: 1fr 380px` when rail visible; `1fr` otherwise.
- [ ] Closing the rail (✕) clears `useProofread` state and returns to the 1-column layout.
- [ ] Bilingual bundles are completely unaffected (no toolbar, no rail, existing `SplitView`).

#### Verification

Manual smoke on `pnpm dev:web` with a monolingual fixture — toolbar + empty state, then run a request, then rail appears. Confirm bilingual fixture unchanged.

---

### T-16: `useWorkbenchShortcuts` enhancement

**Type:** refactor · **Priority:** P1 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-13 · **Wave:** 3
**Files:** `packages/skrebe-web/src/hooks/useWorkbenchShortcuts.ts`, `packages/skrebe-web/src/hooks/useWorkbenchShortcuts.test.ts`

#### Description

Add proposal-rail callbacks: `onAcceptProposal` (`y`) + `onRejectProposal` (`n`) + j/k navigation. Keybindings active only when the rail is mounted + focused.

#### Acceptance Criteria

- [ ] New optional callbacks `onAcceptProposal`, `onRejectProposal`, `onNextProposal`, `onPrevProposal` added.
- [ ] `j` / ArrowDown → `onNextProposal`; `k` / ArrowUp → `onPrevProposal`; `y` → `onAcceptProposal`; `n` → `onRejectProposal`; `Esc` → close rail.
- [ ] Activation scope: only when `data-proofread-rail-focused` is on body.
- [ ] No collision with existing shortcuts (verified by re-running the existing `useWorkbenchShortcuts` tests).

#### Verification

```bash
pnpm -C packages/skrebe-web test -- useWorkbenchShortcuts
```

**Expected:** existing tests pass + new j/k/y/n tests pass.

---

### T-17: Accept-all flow

**Type:** feature · **Priority:** P1 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-11, T-12, T-13 · **Wave:** 3

> **W3 deviation note:** T-17 ships as `lib/proofread/accept-all.ts` (orchestration helper) + `lib/editor/proofread-apply.ts` (CM6 dispatcher) rather than modifying `lib/editor/lint-decorations.ts`. The proposal shape differs from the linter `Annotation` shape, so reusing `applyCandidateInEditor` directly would conflate two concerns. T-24 (W4) will graft the paragraph-hash check onto the sibling helper — same defense-in-depth, different surface.
> **Files:** `packages/skrebe-web/src/components/proofread/ProposalRail.tsx`, `packages/skrebe-web/src/lib/editor/lint-decorations.ts`

#### Description

[Accept all] applies every non-outdated, non-ignored card in document order via the existing `applyCandidateInEditor` validator path. Outdated cards are **skipped, never silently applied** (FR-004). Toast announces skipped count.

#### Acceptance Criteria

- [ ] Iteration order = document order (stable across renders).
- [ ] Each apply routes through `applyCandidateInEditor` (hash re-validation guard — see T-24).
- [ ] Cards transitioned to `applied` status after success; failure → card flips to `outdated` and is skipped from the run.
- [ ] Toast format: "Skipped {N} outdated cards — re-run to refresh." when N > 0; silent success when N = 0.
- [ ] After accept-all, rail body shows empty state ("All set") if no cards remain; otherwise lists only outdated/ignored cards.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- ProposalRail
```

**Expected:** accept-all integration test covers ordering, skipped outdated, and toast emission.

---

### T-18: `IssuesPanel` "Proofread this paragraph" CTA

**Type:** feature · **Priority:** P2 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-09 · **Wave:** 3

> **W3 scope note:** the spec asked for the CTA "per annotation cluster". The production `IssuesPanel` renders a flat list (no per-paragraph clustering today), so the CTA was surfaced on every `IssueRow` as a hover-revealed ✦ button. A future polish task can introduce visual grouping; the behavior contract (one tap → proofread that paragraph) ships unchanged.
> **Files:** `packages/skrebe-web/src/components/IssuesPanel.tsx`

#### Description

Per-annotation cluster gets a "Proofread this paragraph" CTA that calls `runParagraph(paragraphId)` on `useProofread`.

#### Acceptance Criteria

- [ ] CTA visible only on monolingual bundles.
- [ ] Clicking the CTA triggers `runParagraph` for that annotation's paragraph.
- [ ] Result surfaces in the inline overlay (W4) if no rail is open; otherwise upserts into the rail.

#### Verification

Manual smoke: open a monolingual doc with linter issues → "Proofread this paragraph" appears in IssuesPanel → click → result shows.

---

## Wave 4 — Per-paragraph overlay / CM6 inline diff (depends on W2, W3)

**Goal:** per-paragraph ✦ trigger with inline diff overlay + two-Tab idiom. Visual reference: `screenshots/02-inline-quick-polish.png` + `proofread.css .idiff* / .popover* / .spark`.
**Gate:** inline accept dispatches correct CM6 change. Stale detector flips card to Outdated on edit. Keymap doesn't collide with autocomplete or default Tab. Manual smoke: per-paragraph polish from gutter button.

### T-19: CM6 `proofread-overlay` extension

**Type:** feature · **Priority:** P0 · **Effort:** L · **Status:** COMPLETED
**Dependencies:** T-02, T-09 · **Wave:** 4
**Files:** `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`, `packages/skrebe-web/src/lib/editor/proofread-overlay.test.ts`

#### Description

CM6 extension implementing the inline diff overlay. `setProposalEffect` carries `{ paragraphId, segments }` from `fast-diff`. `StateField<ProofreadProposalState>` holds the active proposal. `Decoration.mark()` renders del/ins spans using the **blocks** variant tokens (12% destructive bg for del + line-through; 16% success bg for ins + 2px left margin).

#### Acceptance Criteria

- [ ] `proofreadOverlay()` returns a CM6 extension bundle (StateField + decoration ViewPlugin + keymap binding).
- [ ] `setProposalEffect` updates the active proposal and emits decorations within one CM6 update tick.
- [ ] Equal segments render as plain text (no decoration). Del segments use `.idiff-del` blocks style. Ins segments use `.idiff-ins` blocks style.
- [ ] Decoration spans clipped to paragraph range — no cross-paragraph bleed.
- [ ] `clearProposalEffect` removes all decorations for the active paragraph.

#### Technical Notes

Use `fast-diff` for segment computation client-side (server returns `before`/`after` strings; client diffs for rendering). Bind keymap at `Prec.highest` per the documented `cm6_keymap_collision_window_handler` learning.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- proofread-overlay
```

**Expected:** unit tests for effect→decoration mapping; cross-paragraph clipping; clear effect cleans up.

---

### T-20: Floating popover

**Type:** feature · **Priority:** P0 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-19 · **Wave:** 4
**Files:** `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`, `packages/skrebe-web/src/components/proofread/ProofreadPopover.tsx`

#### Description

Popover anchored below the diff line. Header: up to 3 rule chips + change count ("2 changes" / "All set") right-aligned. Body: one-sentence rationale (13px muted). Actions: `Accept all` (primary sm) · `Reject` (ghost sm) + right-aligned hint "Hover a change for ✓ / ✕". Touch-tappable on mobile. Visual reference: `proofread.css .popover*` + screenshot `02-inline-quick-polish.png`.

#### Acceptance Criteria

- [ ] Popover anchors to the bottom of the diff line (CM6 `tooltips` extension or absolute DOM positioned by ViewPlugin).
- [ ] Max-width 520px; `--popover` background; `--shadow-md`; `--radius-lg`.
- [ ] Header chips use the **soft** style (max 3); change count uses 11px/600 `--foreground-faint`.
- [ ] Rationale truncates if > 200 chars (defense; API also enforces).
- [ ] Per-change hover mini-toolbar (✓ / ✕) renders centered above the active change unit (22×22; success/destructive tints; spec from `.idiff-mini*`).
- [ ] `Accept all` accepts every change in the paragraph; `Reject` dismisses the overlay.
- [ ] Animation: `transform: translateY(4px → 0)` over 150ms ease (`.lg-in` keyframe equivalent).

#### Verification

Manual smoke + component snapshot test.

```bash
pnpm -C packages/skrebe-web test -- ProofreadPopover
```

**Expected:** snapshot stable across light/dark; chip+rationale render correctly.

---

### T-21: Two-Tab idiom keymap

**Type:** feature · **Priority:** P0 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-19 · **Wave:** 4
**Files:** `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`

#### Description

Keyboard contract (Copilot NES idiom): first `Tab` navigates cursor to next changed span; second `Tab` / `Enter` accepts the focused span; `Esc` rejects all spans + clears the overlay. Bind at `Prec.highest` to avoid CM6 default-keymap collisions.

#### Acceptance Criteria

- [ ] Keymap binding scope is the `proofreadOverlay()` extension — inactive when overlay is not mounted.
- [ ] First `Tab` moves cursor to the next del/ins hunk; gutter cursor visually highlights the focused span.
- [ ] Second `Tab` or `Enter` on the focused span: accepts (dispatches CM6 change for that hunk, removes decoration).
- [ ] `Esc` clears all decorations + dismisses proposal.
- [ ] No collision with CM6 default-keymap `Tab` (`indentMore`/`insertTab`) — verified by running the existing CM6 indent tests.
- [ ] No collision with autocomplete: when an autocomplete popup is open, autocomplete handles `Tab` first; overlay only takes over when autocomplete is closed.

#### Technical Notes

Use `keymap.of([...]).extension` at `Prec.highest`. Reference the `cm6_keymap_collision_window_handler` learning (auto memory) — this is the canonical fix.

#### Verification

Test in dev: open monolingual doc → ✦ on a paragraph → Tab cycles spans → Enter accepts → Esc closes. Run existing CM6 tests to confirm no indent regression.

```bash
pnpm -C packages/skrebe-web test -- editor
```

**Expected:** no regressions in existing editor tests.

---

### T-22: Gutter ✦ button

**Type:** feature · **Priority:** P0 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-19 · **Wave:** 4
**Files:** `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`

#### Description

CM6 `gutter()` extension that renders a 26×26 ✦ button per paragraph. `opacity: 0` by default; transitions to `opacity: 1` on row hover (150ms ease). Hover state = 10% primary bg + 25% primary border. Click → `runParagraph(paragraphId)`. Visual reference: `proofread.css .gutter / .spark` + screenshot `01-editor-monolingual.png` (right-side hint "✦ hover a paragraph to Quick Polish").

#### Acceptance Criteria

- [ ] Gutter column is 34px wide (matches `.para-row` grid template).
- [ ] ✦ button renders per paragraph block (uses segmenter from T-01 to identify paragraph boundaries).
- [ ] Default state: `opacity: 0`; row hover: `opacity: 1` over 150ms.
- [ ] Hover state on the button itself: 10% primary tint bg, 25% primary border, primary color.
- [ ] Click dispatches `runParagraph(paragraphId)` from `useProofread`.
- [ ] Paragraph with no proposed changes: gutter shows transient "Looks good." pill for 1.5s using `--success` 10% tint (matches `.looksgood`).

#### Verification

Manual smoke: hover a paragraph → ✦ fades in → click → overlay appears.

---

### T-23: Paragraph-hash stale detector

**Type:** feature · **Priority:** P0 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-02, T-19 · **Wave:** 4
**Files:** `packages/skrebe-web/src/lib/proofread/stale-detector.ts`, `packages/skrebe-web/src/lib/proofread/stale-detector.test.ts`

#### Description

Subscribes to CM6 update transactions. For every paragraph with an active proposal (in `useProofread` state), recomputes the paragraph hash at the proposal's `startOffset`. If the hash differs, emits a `STALE` event that flips the corresponding card/overlay to "Outdated" within 100ms (NFR-001).

#### Acceptance Criteria

- [ ] Subscribes via a CM6 `ViewPlugin` (update transactions) — not React state.
- [ ] Recomputes hashes only for paragraphs with active proposals (not the whole doc).
- [ ] Editing paragraph A does **not** flip paragraph B's card (per-paragraph stability test).
- [ ] Deletion of a paragraph that has an active proposal: card disappears (proposal ID no longer resolvable).
- [ ] Performance: ≤5ms for a 30-paragraph doc with 10 active proposals (assert via `performance.now()` in a perf test gated on non-CI).

#### Technical Notes

Use the `livesText` ref-map approach from `ProofreadEditor.jsx` (the prototype) — keep a per-paragraph latest-text mirror so we don't force a React re-render on every keystroke.

#### Verification

```bash
pnpm -C packages/skrebe-web test -- stale-detector
```

**Expected:** unit tests for per-paragraph isolation, deletion, and within-budget perf assertion.

---

### T-24: `applyCandidateInEditor` paragraph-hash check

**Type:** refactor · **Priority:** P0 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-02 · **Wave:** 4
**Files:** `packages/skrebe-web/src/lib/editor/lint-decorations.ts`, `packages/skrebe-web/src/lib/editor/lint-decorations.test.ts`

#### Description

Enhance the existing validator path: before applying any proofread proposal, recompute the paragraph hash at `proposal.startOffset` and compare with `proposal.hash`. On mismatch, throw `StaleProposalError`. Existing linter-fix path is unaffected.

#### Acceptance Criteria

- [ ] `applyCandidateInEditor` accepts an optional `expectedParagraphHash?: string` parameter.
- [ ] When set, recomputes the hash at the candidate's offset and asserts equality before dispatching.
- [ ] On mismatch, throws `StaleProposalError(paragraphId)` with the new hash attached.
- [ ] Linter-fix call sites are not regressed (existing tests still pass).

#### Verification

```bash
pnpm -C packages/skrebe-web test -- lint-decorations
```

**Expected:** new stale-throw test green; existing tests still green.

---

### T-25: Single-overlay-at-a-time enforcement

**Type:** feature · **Priority:** P1 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-19 · **Wave:** 4
**Files:** `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`, `packages/skrebe-web/src/hooks/useProofread.ts`

#### Description

Triggering ✦ on paragraph B while paragraph A has an active overlay dismisses A first, then opens B. Prevents multi-overlay confusion.

#### Acceptance Criteria

- [ ] `useProofread` state holds at most one `activeOverlayParagraphId`.
- [ ] `runParagraph(b)` while `activeOverlayParagraphId === a` first dispatches `clearProposalEffect` for A, then opens B's overlay.
- [ ] Whole-doc rail flow (W3) is unaffected — rail cards and inline overlays are mutually exclusive surfaces; opening the rail clears any inline overlay.

#### Verification

Manual smoke: open overlay on paragraph 1 → click ✦ on paragraph 3 → paragraph 1 overlay closes, paragraph 3 opens.

---

## Wave 5 — Mobile parity (depends on W3, W4)

**Goal:** full feature parity on viewport `< md`. Reuses the spec 048/049 `BottomSheet` primitive.
**Gate:** Playwright mobile screenshots; a11y grep audit; mobile smoke flow.

### T-26: `ProposalSheet` mobile wrapper

**Type:** feature · **Priority:** P0 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-13 · **Wave:** 5
**Files:** `packages/skrebe-web/src/components/proofread/mobile/ProposalSheet.tsx`

#### Description

`BottomSheet` wrapper around `ProposalRail` content. Snap points: 50% (default), 90% (on card selection). Same kbd hint footer; same `Accept all` / `Reject all` header. Touch-driven only.

#### Acceptance Criteria

- [ ] Opens at 50% snap; expands to 90% when a card is selected (focused or tapped).
- [ ] Renders the same `ProposalCard` content as the desktop rail.
- [ ] Sheet header collapses count + actions into a compact bar (≥44px tap target per CTA).
- [ ] Reuses the existing `BottomSheet` from spec 048 (no duplication).
- [ ] Closing the sheet clears `useProofread` state (matches desktop ✕ behavior).

#### Verification

Manual mobile-viewport smoke + Playwright mobile screenshot in T-37.

---

### T-27: Mobile tap-target audit

**Type:** task · **Priority:** P1 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-12, T-26 · **Wave:** 5
**Files:** `packages/skrebe-web/src/components/proofread/ProposalCard.tsx`, `packages/skrebe-web/src/components/proofread/mobile/ProposalSheet.tsx`

#### Description

Ensure Accept / Ignore / Edit-then-accept buttons meet ≥44px tap targets on mobile (mirrors spec 048 audit). Increase `padding` or `min-height` only when viewport `< md`.

#### Acceptance Criteria

- [ ] Each CTA `getBoundingClientRect().height ≥ 44` on a 375px viewport.
- [ ] Grep audit: no instance of `min-height: 32px` (or smaller) inside `proofread/**` mobile branches.

#### Verification

```bash
grep -r "min-height" packages/skrebe-web/src/components/proofread/ | grep -E "(2[0-9]|3[0-9])px"
```

**Expected:** no matches under mobile branches.

---

### T-28: Mobile popover anchoring

**Type:** task · **Priority:** P1 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-20 · **Wave:** 5
**Files:** `packages/skrebe-web/src/components/proofread/ProofreadPopover.tsx`

#### Description

On mobile, the popover anchors below the diff line and is constrained to stay within the visible viewport. Touch-tappable mini-toolbar (✓ / ✕) — bumped to ≥36×36 on mobile.

#### Acceptance Criteria

- [ ] Popover never overflows the viewport horizontally (clamps `left` to `max(8px, …)`).
- [ ] If the diff line is in the bottom 30% of the viewport, popover flips to anchor above instead.
- [ ] Mini-toolbar buttons render 36×36 (vs 22×22 desktop) when `viewport < md`.

#### Verification

Manual mobile-viewport smoke: open ✦ on top, middle, and bottom paragraphs.

---

### T-29: Mobile keyboard-model doc

**Type:** task · **Priority:** P3 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-26 · **Wave:** 5
**Files:** `packages/skrebe-web/src/components/proofread/ProposalRail.tsx`

#### Description

Document the absence of j/k/y/n shortcuts on mobile in the rail's empty-state / help affordance. Mobile users tap; desktop users get the kbd hints.

#### Acceptance Criteria

- [ ] kbd hint footer is hidden when `viewport < md`.
- [ ] No "Continue on desktop" affordance is shown (full feature parity, per FR-009).

#### Verification

Inspect rail at 375px viewport: kbd footer absent; functionality intact.

---

### T-30: `MobileFiltersSheet` parity for IssuesPanel CTA

**Type:** feature · **Priority:** P2 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-18 · **Wave:** 5
**Files:** `packages/skrebe-web/src/components/MobileFiltersSheet.tsx` (or wherever the IssuesPanel mobile mount lives)

#### Description

The per-paragraph "Proofread this paragraph" CTA from `IssuesPanel` (T-18) must work on mobile. Triggers `runParagraph` and opens the inline overlay (W4) at the paragraph's position.

#### Acceptance Criteria

- [ ] CTA visible on mobile when an annotation cluster is selected.
- [ ] Tap dispatches `runParagraph(paragraphId)`.
- [ ] Inline overlay scrolls the paragraph into view if off-screen.

#### Verification

Manual mobile smoke: select an annotation → tap CTA → overlay appears.

---

## Wave 6 — Eval + polish + ADR + docs

**Goal:** regression harness + final smoke + decision artifacts.
**Gate:** all FR + NFR criteria green; eval baseline committed; ADR Accepted; smoke flows pass.

### T-31: `proofread-pairs.json` eval corpus

**Type:** feature · **Priority:** P1 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-08 · **Wave:** 6
**Files:** `packages/skrebe-web/src/eval/proofread/pairs.json`

#### Description

10–15 Kriolu paragraphs covering all four categories (orthography, glossary, style, register). Each pair includes acceptable revisions + forbidden patterns. Curate from spec 048/049 corpora + hand-authored material.

#### Acceptance Criteria

- [ ] Minimum 10 pairs, ideally 12–15.
- [ ] All four categories represented (≥2 pairs per category).
- [ ] Each pair: `{ id, paragraph, category, acceptableRevisions: string[], forbiddenPatterns: RegExp[] }`.
- [ ] Forbidden patterns include glossary "avoid" violations + Portuguese calques (`más`, `mas` as conjunction, `é`).

#### Verification

```bash
node -e "const p = require('./packages/skrebe-web/src/eval/proofread/pairs.json'); console.log(p.length)"
```

**Expected:** `≥10`.

---

### T-32: `runner-proofread.ts`

**Type:** feature · **Priority:** P1 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-31 · **Wave:** 6
**Files:** `packages/skrebe-web/src/eval/proofread/runner-proofread.ts`

#### Description

End-to-end runner. Mirrors `runner.ts`: 3-attempt majority vote, `x-eval-run: 1` header (forces `temperature: 0`, `topK: 1`), writes snapshot to `arkhe/eval/runs/proofread-{model}-{ts}.json`.

#### Acceptance Criteria

- [ ] Reads `pairs.json`, runs each through `POST /api/proofread` 3 times.
- [ ] Majority-vote aggregation: the proposal-set present in ≥2 of 3 attempts wins.
- [ ] Writes a snapshot file with per-pair results + aggregate metrics.
- [ ] Uses `x-eval-run: 1` to bypass BYOK and force deterministic mode.

#### Verification

```bash
pnpm -C packages/skrebe-web eval:proofread -- --dry-run
```

**Expected:** runner exits 0; snapshot file produced.

---

### T-33: `score-proofread.ts`

**Type:** feature · **Priority:** P1 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** T-31 · **Wave:** 6
**Files:** `packages/skrebe-web/src/eval/proofread/score-proofread.ts`, `packages/skrebe-web/src/eval/proofread/score-proofread.test.ts`

#### Description

`scoreProofreadPair()` computes per-category precision (was the category-tagged proposal applicable?) + ALUPEC compliance score. Pass requires ≥75% precision per category present and ALUPEC ≥ baseline.

#### Acceptance Criteria

- [ ] Per-category precision: for each `category` in the response, compute the fraction of proposals whose `after` matches at least one `acceptableRevisions` entry.
- [ ] ALUPEC compliance: run the produced `after` text through the linter; count remaining errors; compare to the `before` text's error count.
- [ ] Aggregate pass: ≥75% per-category precision AND ALUPEC delta ≥ 0 (no regression).
- [ ] Unit tests cover: exact-match acceptable revision; near-miss; forbidden-pattern hit; ALUPEC regression.

#### Verification

```bash
pnpm -C packages/skrebe-web test:eval -- score-proofread
```

**Expected:** all unit tests green.

---

### T-34: `eval:proofread` script wiring + baseline snapshot

**Type:** task · **Priority:** P1 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-32, T-33 · **Wave:** 6
**Files:** `packages/skrebe-web/package.json`, `arkhe/eval/runs/proofread-baseline.json`

#### Description

Add `eval:proofread` npm script; run end-to-end against `localhost:3001`; commit the baseline snapshot file.

#### Acceptance Criteria

- [ ] `pnpm -C packages/skrebe-web eval:proofread` script runs the runner against a live dev server.
- [ ] Baseline snapshot committed under `arkhe/eval/runs/proofread-baseline.json`.
- [ ] CI gate: regression flagged if any pair fails OR ALUPEC drop ≥ 5 points (mirrors translation eval thresholds).
- [ ] Script documented in CLAUDE.md (covered in T-36).

#### Verification

```bash
pnpm -C packages/skrebe-web eval:proofread
```

**Expected:** runs to completion; baseline file present; precision per category ≥ 75%.

---

### T-35: ADR-0022 finalize

**Type:** task · **Priority:** P1 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** all W1–W4 tasks done · **Wave:** 6
**Files:** `docs/adr/0022-monolingual-proofread-mode.md`

#### Description

Flip ADR-0022 from `Proposed` to `Accepted` once W1–W4 ship clean. Add the "Consequences" section update with what actually shipped.

#### Acceptance Criteria

- [ ] Status: `Accepted`.
- [ ] Consequences section reflects the final architecture (thin `<aside>` not `WorkbenchShell`; one-shot `generateObject()` not streaming; etc.).
- [ ] Cross-links: ADR-0021 (cache invariance), spec 050 spec.md + plan.md.

#### Verification

```bash
grep -E "^Status:.*Accepted" docs/adr/0022-monolingual-proofread-mode.md
```

**Expected:** match.

---

### T-36: CLAUDE.md updates

**Type:** task · **Priority:** P2 · **Effort:** S · **Status:** COMPLETED
**Dependencies:** T-04 · **Wave:** 6
**Files:** `CLAUDE.md`

#### Description

Update CLAUDE.md `/editor/[id]` description to reflect monolingual mode; document the new `eval:proofread` script.

#### Acceptance Criteria

- [ ] `/editor/[id]` paragraph mentions monolingual mode + the proofread toolbar/rail.
- [ ] Development Commands section gains `pnpm -C packages/skrebe-web eval:proofread`.
- [ ] No breaking changes to existing CLAUDE.md content.

#### Verification

```bash
grep -i "monolingual" CLAUDE.md && grep -i "eval:proofread" CLAUDE.md
```

**Expected:** both grep matches present.

---

### T-37: Playwright smoke flows

**Type:** test · **Priority:** P1 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** all W1–W5 · **Wave:** 6
**Files:** `packages/skrebe-web/tests/playwright/proofread.smoke.spec.ts`

#### Description

End-to-end smoke flows mirroring spec 048 W6 / T-31 pattern. Validate the production UI against the four reference screenshots.

#### Acceptance Criteria

- [ ] Flow 1: open monolingual doc → toolbar + ✦ gutter visible (matches `01-editor-monolingual.png` framing).
- [ ] Flow 2: per-paragraph ✦ → inline overlay + popover + accept all (matches `02-inline-quick-polish.png`).
- [ ] Flow 3: `[Proofread ▾] → Whole document` → rail with cards → accept-all clears (matches `03-review-rail.png`).
- [ ] Flow 4: edit a paragraph with an active card → card flips to Outdated within 100ms → ↻ Re-run replaces it (matches `04-outdated-rerun.png`).
- [ ] Flow 5: mobile viewport 375px → `ProposalSheet` opens at 50% → tap card → expands to 90% → close.
- [ ] Screenshots committed under `packages/skrebe-web/tests/playwright/screenshots/proofread-*.png`.

#### Verification

```bash
pnpm -C packages/skrebe-web playwright test proofread.smoke
```

**Expected:** 5 flows green; screenshots match references within tolerance.

---

### T-38: A11y verification

**Type:** test · **Priority:** P1 · **Effort:** M · **Status:** COMPLETED
**Dependencies:** all W1–W5 · **Wave:** 6
**Files:** `packages/skrebe-web/src/components/proofread/*.tsx`, `packages/skrebe-web/tests/playwright/proofread.a11y.spec.ts`

#### Description

Focus rings on cards use `--ring` + `ring-offset-2` (spec 048 W5c learning). ARIA-live region announces accept/ignore/remaining-count to assistive tech. Color contrast meets WCAG 2.1 AA on light + dark themes.

#### Acceptance Criteria

- [ ] All focusable elements (✦ button, card, Accept/Ignore/Edit, sheet handle) have visible focus rings using `--ring` + `ring-offset-2`.
- [ ] `<div role="status" aria-live="polite">` in `ProposalRail` announces: "Proposal accepted", "Proposal ignored", "{N} proposals remaining".
- [ ] Light + dark theme contrast audited via Playwright + axe-core; no AA violations on proofread surfaces.
- [ ] Keyboard-only flow (no mouse): open rail → j/k/y/n cycle → close. Verified manually + via Playwright.

#### Verification

```bash
pnpm -C packages/skrebe-web playwright test proofread.a11y
```

**Expected:** axe-core reports 0 violations across surveyed surfaces.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 — Foundations]
        T01[T-01: Segmenter]
        T02[T-02: Hash]
        T03[T-03: Bundle.mode]
        T04[T-04: Editor branch]
    end

    subgraph Wave2[Wave 2 — Prompt + API]
        T05[T-05: Zod schema]
        T06[T-06: Prompts]
        T07[T-07: Invariance test]
        T08[T-08: Route]
        T09[T-09: Service]
        T10[T-10: Prompt refine]
    end

    subgraph Wave3[Wave 3 — Right rail]
        T11[T-11: useProofread]
        T12[T-12: ProposalCard]
        T13[T-13: ProposalRail]
        T14[T-14: Toolbar]
        T15[T-15: Mount]
        T16[T-16: Shortcuts]
        T17[T-17: Accept-all]
        T18[T-18: IssuesPanel CTA]
    end

    subgraph Wave4[Wave 4 — Inline overlay]
        T19[T-19: CM6 overlay]
        T20[T-20: Popover]
        T21[T-21: Two-Tab keymap]
        T22[T-22: Gutter ✦]
        T23[T-23: Stale detector]
        T24[T-24: applyCandidate hash]
        T25[T-25: Single overlay]
    end

    subgraph Wave5[Wave 5 — Mobile]
        T26[T-26: ProposalSheet]
        T27[T-27: Tap audit]
        T28[T-28: Mobile popover]
        T29[T-29: Mobile kbd doc]
        T30[T-30: MobileFilters parity]
    end

    subgraph Wave6[Wave 6 — Eval + polish]
        T31[T-31: Pairs.json]
        T32[T-32: Runner]
        T33[T-33: Scorer]
        T34[T-34: Baseline]
        T35[T-35: ADR-0022]
        T36[T-36: CLAUDE.md]
        T37[T-37: Playwright smoke]
        T38[T-38: A11y]
    end

    T03 --> T04
    T05 --> T06
    T05 --> T08
    T06 --> T07
    T06 --> T08
    T05 --> T09
    T06 --> T10
    T08 --> T10

    T09 --> T11
    T11 --> T12
    T12 --> T13
    T09 --> T14
    T04 --> T15
    T13 --> T15
    T14 --> T15
    T13 --> T16
    T11 --> T17
    T12 --> T17
    T13 --> T17
    T09 --> T18

    T02 --> T19
    T09 --> T19
    T19 --> T20
    T19 --> T21
    T19 --> T22
    T02 --> T23
    T19 --> T23
    T02 --> T24
    T19 --> T25

    T13 --> T26
    T12 --> T27
    T26 --> T27
    T20 --> T28
    T26 --> T29
    T18 --> T30

    T08 --> T31
    T31 --> T32
    T31 --> T33
    T32 --> T34
    T33 --> T34
    T04 --> T36
    T37 --> T38
```

**Legend:**

- Tasks in same subgraph can run in parallel within the wave.
- Arrows show blocking dependencies (cross-wave or intra-wave).
- Critical path: T-05 → T-06 → T-08 → T-11 → T-19 → T-23 → T-37 → T-38 (≈40h).

---

## Summary

| Wave      | Tasks      | Effort breakdown              | Total    | Notable deps                                                       |
| --------- | ---------- | ----------------------------- | -------- | ------------------------------------------------------------------ |
| 1         | T-01..T-04 | M + S + S + M                 | ~10h     | none — entry wave                                                  |
| 2         | T-05..T-10 | S + L + S + L + S + M         | ~17h     | needs W1 (T-03 → none in W2; W3+ need T-04 + service)              |
| 3         | T-11..T-18 | L + M + M + M + S + S + M + S | ~22h     | needs T-09 (service) + T-04 (editor branch)                        |
| 4         | T-19..T-25 | L + M + M + M + M + S + S     | ~20h     | needs T-02 + T-09; W3 not strictly blocking (T-17 calls validator) |
| 5         | T-26..T-30 | M + S + S + S + S             | ~7h      | needs T-13 + T-26 (mobile rail); T-20 for mobile popover           |
| 6         | T-31..T-38 | M + M + M + S + S + S + M + M | ~17h     | needs all of W1–W5; eval (T-31..T-34) gated on T-08                |
| **Total** | **38**     |                               | **~93h** | ≈2–3 person-weeks                                                  |

**Testing posture:** Each wave gate enumerates required tests (segmenter/hash units, prompt invariance, reducer unit, snapshot, stale-detector unit, eval scoring, Playwright smoke, axe-core a11y). No separate testing wave — tests are co-located with their feature tasks. `Verification` in plan.md remains the canonical aggregate of test commands.

**Resume hint:** start Wave 1 with T-01, T-02, T-03 in parallel (no inter-deps); T-04 depends on T-03 and lands last in W1.
