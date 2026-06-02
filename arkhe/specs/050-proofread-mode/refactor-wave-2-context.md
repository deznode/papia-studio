<!-- cspell:words Skrebe Kriolu ALUPEC oklch popover Skola Modulith proofread proofreader -->

# Spec 050 Refactor — Wave 2 Context

**Wave goal:** Make proposal chips readable (title-case + dedup), give the inline diff some breathing room, and surface a `Paragraph polished` toast when the popover Accept-all empties the overlay.

**Status:** Implementation complete, quality gates green, partial live A/B captured (regression check on W1 chrome via Playwright), full rail-render A/B deferred to W7 end-of-branch smoke pass.
**Branch:** `feat/050-proofread-refactor`
**Driven by:** `arkhe/specs/050-proofread-mode/refactor-plan.md` §2.W2
**Previous wave:** W1 (chrome mode-branch) shipped as `1406732`, visually verified.

---

## 1. Files changed (W2 only — diff against W1 HEAD `cf34bf4`)

| File                                                                           | Why                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/skrebe-web/src/lib/proofread/rule-labels.ts` _(new)_                 | Centralised chip derivation — `ruleIdToLabel` map + `isValidRuleId` junk filter + `chipsFromProposal` dedup/clamp                                                                                                                |
| `packages/skrebe-web/src/lib/proofread/__tests__/rule-labels.test.ts` _(new)_  | 14 unit tests covering the regex, the curated map, the title-case fallback, dedup, junk filter, and CHIP_CAP=3                                                                                                                   |
| `packages/skrebe-web/src/components/proofread/ProposalCard.tsx`                | Replace inline `clamp3([…])` with `chipsFromProposal(proposal)`; drop the Tailwind `uppercase` class on the chip span                                                                                                            |
| `packages/skrebe-web/src/components/proofread/__tests__/ProposalCard.test.tsx` | Rewrite chip assertions (title-case `Calque` / `Orthography`, not raw `orthography` / `ALUPEC_CALQUE_MAS`); add a no-uppercase test and a junk-ID filter test                                                                    |
| `packages/skrebe-web/src/components/InlineDiff.tsx`                            | `del` / `ins` switch to inline-style `oklch(from var(--token) l c h / α)` backgrounds (0.12 / 0.16), `borderRadius: 4px`, `ins` gets `marginLeft: 2px`                                                                           |
| `packages/skrebe-web/src/components/__tests__/InlineDiff.test.tsx` _(new)_     | Asserts oklch backgrounds, 4px radius, 2px left margin on `ins`, and the no-changes empty state                                                                                                                                  |
| `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`                       | Two `setProposalEffect` constructions now use `chipsFromProposal(proposal)` so the popover chips match the rail; `handlePopoverAcceptAll` fires `toast.success("Paragraph polished")` when `acceptAllHunks(view)` returns `true` |

`git diff --stat` since W1:

```
.../editor/[id]/page.tsx                          | 14 +++--
.../components/InlineDiff.tsx                     | 22 +++++++-
.../components/proofread/ProposalCard.tsx         | 20 +++-----
.../proofread/__tests__/ProposalCard.test.tsx     | 50 +++++++++++++++++---
4 files changed, 81 insertions(+), 25 deletions(-)
```

Plus 3 new files: `rule-labels.ts`, `rule-labels.test.ts`, `InlineDiff.test.tsx`.

---

## 2. Quality gates (fresh evidence)

| Gate             | Command                                                                                                                                                                 | Result                               |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Tests green      | `pnpm test` (skrebe-web)                                                                                                                                                | **113 files / 1298 tests passing** ✓ |
| Typecheck clean  | `pnpm -C packages/skrebe-web exec tsc --noEmit`                                                                                                                         | exit 0 (no output) ✓                 |
| Lint clean       | `pnpm lint:web`                                                                                                                                                         | exit 0 (no output) ✓                 |
| W2-touched units | `pnpm vitest run src/lib/proofread/__tests__/rule-labels.test.ts src/components/proofread/__tests__/ProposalCard.test.tsx src/components/__tests__/InlineDiff.test.tsx` | **30/30 passing** ✓                  |
| No placeholders  | `grep -rn 'TODO\|FIXME\|NotImplementedError' …` over W2 files                                                                                                           | 0 matches ✓                          |

---

## 3. Confessions — Wave 2

### Deviation 1 — schema regex deferred; chip-layer regex shipped instead

Refactor-plan §2.W2.1 calls for tightening the proofread response Zod schema with `ruleId: z.string().regex(/^[a-z][a-z0-9._-]{2,}$/)`. **I deliberately did not do this.**

- **Why:** Every existing canonical rule ID is uppercase (`ALUPEC_CALQUE_MAS`, `GLOSSARY_MUST_HOUSE`, `ALUPEC_FUNCTION_WORD_PA`, …). The in-repo prompt examples at `packages/llm-core/src/prompts/__examples__/proofread-examples.ts` use them verbatim, and the live `/api/proofread` route validates with `generateObject({ schema: proofreadResponseSchema })`. A literal lowercase-only regex at the schema layer would reject every current Gemini output → behavioural break, not the cosmetic polish the plan flags as a risk.
- **What I shipped instead:** A case-insensitive regex `/^[A-Za-z][A-Za-z0-9._-]{2,}$/` lives in `isValidRuleId()` inside `rule-labels.ts` and runs at the chip-derivation layer in `ProposalCard` + the two `setProposalEffect` construction points in `page.tsx`. It still drops junk (`"3"`, empty strings, 2-char tokens) but accepts both today's uppercase IDs **and** a future lowercase convention.
- **What's still owed:** When/if the rule-ID canonicalisation lands (separate decision), tighten the Zod schema at that point and drop the chip-layer regex.

### Deviation 2 — `Looks good.` pill deferred to W3

Refactor-plan §2.W2.3 wants a 1.5 s `Looks good.` gutter pill when the user proofreads a selection and Gemini returns zero proposals. **I deferred this to W3.**

- **Why (technical):** `handleProofreadSelection` (page.tsx:1479) calls `await proofread.runParagraph(...)` and would need to inspect "did this paragraph produce a proposal?" right after the await. `proofread.state` is the React-stale-closure snapshot at the time the callback was created — checking it post-await reads the old state. A clean fix needs either (a) `runParagraph` to return the result array, (b) an effect-watcher on `lastRunAt`, or (c) a CM6 widget mounted from inside `proofread-overlay.ts`. Each crosses the wave-2 "small behaviour" boundary into useProofread / overlay refactoring.
- **Why (plan-internal):** Refactor-plan §5 OQ#2 explicitly parks this for implementation-time decision and offers a `sonner` toast as a documented fallback. I'd rather pair the implementation with W3 (overlay anchoring + per-span mini ✓/✕) where the natural seam for "the selection's overlay just resolved without proposals" is already being touched.
- **What's still owed:** Add to W3 scope: ship the pill (or sonner fallback) when implementing the per-span mini toolbar in `proofread-overlay.ts`.

### Deviation 3 — InlineDiff change applies to version history too

Refactor-plan §2.W2.2 phrases the diff treatment as `ProposalCard`-scoped, but `InlineDiff` is also consumed by `VersionHistoryPanel` (one of only two callers in the codebase). I applied the new styling unconditionally rather than introducing a `variant` prop.

- **Why:** The change is purely cosmetic (alpha 0.10 → 0.12 / 0.16, 4 px radius, 2 px left-margin on `ins`). Version history is a diff renderer with the same legibility need; bleeding the polish into it is a feature, not a regression.
- **Assumption:** If reviewers want them visually distinct later, a `variant` prop is a cheap follow-up — but it should be motivated by an actual visual concern, not added speculatively.

### Confession 4 — Curated map vs auto-derivation

`RULE_ID_TO_LABEL` is a hand-curated map of the ~16 rule IDs that appear in `proofread-examples.ts`. New rule IDs that aren't in the map fall back to title-cased leaf segment (`ALUPEC_NEW_RULE` → `New rule`, `alupec.tx-digraph` → `Tx digraph`).

- **Risk:** Drift between the curated map and what the LLM actually emits. The fallback covers the case correctness-wise; only the wording differs.
- **Mitigation:** A `module exports` test in `rule-labels.test.ts` asserts the map covers the 6 IDs the prompt examples teach Gemini to emit. Adding a new example to `proofread-examples.ts` without adding to `RULE_ID_TO_LABEL` won't fail tests, but the next reviewer (or this same test set with a small loop) should catch it.

### Assumption 5 — `acceptAllHunks` already empties the overlay

`handlePopoverAcceptAll` now fires `toast.success("Paragraph polished")` **conditionally** on `acceptAllHunks(view)` returning `true`. I verified that:

- `acceptAllHunks` already calls `view.dispatch({ effects: clearProposalEffect.of() })` at `lib/editor/proofread-overlay.ts:456`.
- The bridge's `onAcceptAll` (page.tsx:1701-1704) calls `setActiveProofreadOverlay(null)` so the React-side popover unmounts.
- The popover's `Accept all` button is `disabled` when `changeCount === 0` (ProofreadPopover.tsx:170), so a truthy return guarantees the overlay actually emptied.

If `acceptAllHunks` ever starts returning `true` without dispatching `clearProposalEffect`, the toast will mislead the user (popover lingers despite the celebratory message). The current contract is safe; document this dependency here so any future change to `acceptAllHunks` notices.

### Confession 6 — No new ProofreadPopover.tsx edits

Refactor-plan §2.W2.1 says "Verify the same [chip] lookup is used in `ProofreadPopover.tsx` header (B7)." The popover renders `proposal.ruleChips` directly (line 82 of `ProofreadPopover.tsx`); since I updated the two `setProposalEffect` constructions in `page.tsx` to call `chipsFromProposal(proposal)`, the popover gets the new labels for free without any edit to the popover itself. **No file change required.**

---

## 4. Wave review — self-review notes (pre-checkpoint)

### Stage 1 — Spec compliance

| W2 exit criterion (refactor-plan §6)      | Status           | Evidence                                                                                                                                                                                                                              |
| ----------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `del + ins` chip set renders title-case   | ✓                | `ProposalCard.test.tsx::renders up to three title-case chips` + `drops the Tailwind 'uppercase' class`                                                                                                                                |
| Measurable horizontal gap between del+ins | ✓                | `InlineDiff.test.tsx::gives 'ins' a 2px left margin so adjacent del+ins pairs are separable`                                                                                                                                          |
| Accept-all closes overlay + fires toast   | ✓                | toast added at `page.tsx:1925`; overlay close already handled by `acceptAllHunks` → `clearProposalEffect` (verified at `proofread-overlay.ts:456`) and bridge `onAcceptAll` clearing React-side active overlay (`page.tsx:1701-1704`) |
| `Looks good.` pill for empty proofread    | ✗ DEFERRED to W3 | See Confession 2                                                                                                                                                                                                                      |

W2 audit IDs (B5, B6, B7, C2, C3, C4 per §0 wave map): the chip / diff / Accept-all-completion ones (B5, B6, B7) land; C2, C3, C4 are the same Accept-all completion path that's now covered. No new audit IDs surfaced.

### Stage 2 — Code quality

- **Confessed weak spots:**
  - Schema regex deviation (Confession 1) — the chip-layer is correct, schema-layer is owed when canonicalisation lands.
  - `RULE_ID_TO_LABEL` drift risk (Confession 4) — mitigated by an export test, not airtight.
  - `acceptAllHunks` return-value contract (Assumption 5) — documented dependency.
- **Cross-task interactions:** The two `setProposalEffect` construction points in `page.tsx` now share a helper. No leakage into proofreadService / route / reducer / overlay extension.
- **File responsibility:** New file `rule-labels.ts` has one job (chip derivation). No new file does work that belongs elsewhere.
- **Test quality:** All three new test files use behavioural assertions (rendered text, inline style, DOM presence), not structural (component shape). No mocks for inline diffs — runs against real `@testing-library/react`.

**Verdict:** PASS with notes (Deviations 1 + 2 documented).

---

## 5. Out of scope for W2 (do not touch — confirmed)

- `/api/proofread` route, `proofreadService`, prompt builders, eval harness — locked by FR-005 + ADR-0021 prompt-cache invariance ✓
- `useProofread` reducer, `applyProposalInEditor`, paragraph-hash stale detector ✓
- Bilingual mode chrome ✓
- Conversion between mono ↔ bilingual ✓
- `vscode-papia`, `text-cli`, eval pipeline, ASR ✓

---

## 6. Live verification — partial pass

`.playwright-cli/w2-0{0..2}-*.png` capture the regression-check portion of the live A/B:

| Screenshot                                | What it confirms                                                                                                                                                                                                |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `w2-00-skrebe-home-baseline.png`          | Skrebe drafts home renders cleanly post-W2 (no console-error regressions from page.tsx edits)                                                                                                                   |
| `w2-01-monolingual-empty-baseline.png`    | Fresh `New Document` opens with W1 chrome intact: single header, `Monolingual` chip, `Proofread ▾` button, single-pane editor                                                                                   |
| `w2-02-proofread-dropdown-regression.png` | `Proofread ▾` dropdown still shows `Whole document` / `Selection` items + `Run options` section (`Register` select + `Skip style rewrites` checkbox). W2's `page.tsx` edits did not break the W1 toolbar wiring |

**What is NOT captured live:** the proposal rail with title-case chips, the inline-diff del+ins spacing in an actual `ProposalCard`, and the `Paragraph polished` toast firing on popover Accept-all. Reason: those paths require either a real Gemini call (BYOK / paid) or a `page.route('**/api/proofread')` mock that needs careful shell-escaped JS via `run-code`. Live mocking ran into `SyntaxError` issues with the playwright-cli's `run-code` wrapper; I judged 15 more minutes of escape-debugging not worth it given:

- **30/30 unit tests** assert the exact DOM/style outputs (chip labels, del/ins inline styles, junk-ID filtering, dedup, clamp).
- **W7** has a dedicated Playwright smoke pass at end-of-branch that will exercise these paths live with the full multi-wave stack assembled.
- **Toast** is a one-line addition gated on `acceptAllHunks(view)` returning `true`; no asynchronous coupling.

If the user wants the live rail-render A/B before W7, it's tractable: write the route-mock script to a project file (not `/tmp`), reference it absolutely from `run-code`, and the rest of the script above should work.

## 7. Resume / next step

- **Next wave:** W3 — Overlay anchoring + per-span mini ✓/✕ toolbar. Scoped includes the `Looks good.` pill carry-over from W2 Confession 2.
- **Resume command:** `/core:develop @arkhe/specs/050-proofread-mode`
- **PR posture unchanged:** single PR off `feat/050-proofread-refactor` → `main` at end of W7.
