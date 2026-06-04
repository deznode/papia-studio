<!-- cspell:words Skrebe Kriolu ALUPEC Sotavento Barlavento monolingual lineNumbers oklch popover proofread popovers ruleId ruleIds proofreader -->

# Spec 050 — Proofread Mode Refactor / Wave 6 Context

**Status:** W6 (docs-only) shipped. spec.md `## Visual Direction (monolingual, post-refactor)` added; `visual-audit.md` `## Refactor delta (2026-06-02)` appended with a 1:1 audit-ID → wave map; `docs/adr/0022-monolingual-proofread-mode.md` gained a `## Refactor follow-up (2026-06)` paragraph (no new ADR — `RightPanel` union already enforces mutual exclusion at the type level). All three docs cross-link each other and the [`refactor-plan.md`](./refactor-plan.md). A parked Skrebe-side IA gap is documented in all three: today's `[+ New]` button on `/skrebe` always lands you in monolingual mode (`adapter.create({ title })` zero-arg path → `target`-only → `getBundleMode() = "monolingual"`), and the in-editor `+ Add English source` button is suppressed in monolingual mode (per refactor-plan §4 — "no conversion command between mono ↔ bilingual"), so there is no first-class entry point for starting a new English → Kriolu translation. Treated as a follow-up spec, not a refactor blocker.
**Branch:** `feat/050-proofread-refactor`
**Driven by:** `arkhe/specs/050-proofread-mode/refactor-plan.md` §W6 + the W5 outstanding list in [`refactor-wave-5-context.md` §5](./refactor-wave-5-context.md).

---

## 1. Files changed (W6 only — diff against W5 HEAD `88fdb9a`)

```
 arkhe/specs/050-proofread-mode/spec.md         | 29 ++++++++++++++
 arkhe/specs/050-proofread-mode/visual-audit.md | 52 ++++++++++++++++++++++++++
 docs/adr/0022-monolingual-proofread-mode.md    |  8 ++++
 3 files changed, 89 insertions(+)
```

| File                                             | What changed                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `arkhe/specs/050-proofread-mode/spec.md`         | New section `## Visual Direction (monolingual, post-refactor)` inserted before `## Dependencies`. Mirrors the handoff README §11 token contract by _delta_, not full reproduction (the existing `## Visual Direction` already carries the locked v1 token table). Documents the A2 override and a `### Known follow-up (out of refactor scope)` paragraph that parks the bilingual-create gap with cross-refs into `refactor-plan.md` §4 and ADR-0022's `## Refactor follow-up (2026-06)`. |
| `arkhe/specs/050-proofread-mode/visual-audit.md` | New section `## Refactor delta (2026-06-02)` appended. 1:1 table mapping every audit ID (A1–A11, B1–B7, C1–C9, D1–D6, E1–E6) → resolving wave (W1–W5) or DEFERRED. Notes the A2 override explicitly. Closes with the same parked bilingual-create follow-up cross-reference.                                                                                                                                                                                                               |
| `docs/adr/0022-monolingual-proofread-mode.md`    | New section `## Refactor follow-up (2026-06)` inserted before `## See also`. States the behavior contract is preserved by construction (no route / prompt / reducer / hash-detector changes). States the **no-new-ADR** decision: `RightPanel` union already enforces mutual exclusion at the type level; W5 only added a `"proofread"` member + UI semantics + a mode-coercion effect. Documents the parked bilingual-create follow-up.                                                   |

---

## 2. Quality gates (fresh evidence)

W6 is a docs-only wave. Code gates (lint / typecheck / `test:web` / `eval:proofread`) are unchanged from W5's green baseline and **deferred to W7** as the single-PR-tip sanity pass. Only doc-shape gates are exercised here:

| Gate                           | Method                                                       | Result                                                                                                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cross-link integrity           | `ls` on every relative path referenced from the new sections | PASS — `refactor-plan.md`, `spec.md`, `visual-audit.md`, `refactor-wave-5-context.md`, and `docs/adr/0022-monolingual-proofread-mode.md` all exist; relative-path math checked from each source file's directory |
| `git diff --stat` matches plan | `git diff --stat HEAD`                                       | PASS — exactly 3 files changed (spec.md, visual-audit.md, ADR-0022), all docs, all under `refactor-plan.md` §W6 scope                                                                                            |
| No code touched                | `git diff --stat HEAD` filter                                | PASS — zero `packages/` paths in the diff                                                                                                                                                                        |
| No new ADR                     | `ls docs/adr/`                                               | PASS — only the existing 0022 file is modified; no `0023-…md` introduced (matches the decision in `refactor-plan.md` §W6.3)                                                                                      |

Code gates (lint / typecheck / `test:web` / `eval:proofread` / Playwright smoke) are exercised in W7, not W6.

---

## 3. Confessions — Wave 6

### Deviation 1 — spec.md gains a delta table, not a full §11 token table reproduction

`refactor-plan.md` §W6.1 said: _"append a `## Visual Direction (monolingual, post-refactor)` table mirroring §11 of the handoff README."_ The existing v1 `## Visual Direction` section already reproduces the locked v1 token table (oklch tokens, type scale, motion, prototype deltas) verbatim, and the W1–W5 refactor did not introduce new tokens (the token contract is **reference, not new** — refactor-plan §3 is explicit). Reproducing §11 in full would duplicate the v1 section by ~80% and re-litigate the token contract, while the actually-useful signal is _which areas changed and where_. Shipped a delta table (`Area | Pre-refactor (v1) | Post-refactor (W1–W5) | Resolves`) instead, with the A2 override + parked follow-up called out explicitly.

### Deviation 2 — Audit-delta table includes audit IDs marked DEFERRED (not just resolved ones)

`refactor-plan.md` §W6.2 said: _"append a `## Refactor delta` section that cross-references each audit ID against the wave that resolved it."_ Strict reading would only enumerate the resolved IDs. Shipped the full audit-ID space (A1–E6) so the table is auditable end-to-end — a reader can verify completeness in one pass instead of cross-referencing against the original rollup. DEFERRED rows (A6, A7, D3, E1) capture _why_ they were left out so they don't get re-litigated in the W7 PR review.

### Deviation 3 — ADR follow-up paragraph documents the parked bilingual-create gap

`refactor-plan.md` §W6.3 said: _"add a one-paragraph note to `docs/adr/0022-…` under a `## Refactor follow-up (2026-06)` heading."_ The W6 docs pass surfaced a real Skrebe-side IA consequence of the W1 chrome branch (the `[+ New]` button on `/skrebe` always produces a monolingual bundle; the `+ Add English source` button is suppressed in monolingual mode by design — no first-class bilingual create flow). The user explicitly asked to **park** it as a post-merge follow-up rather than expand W6 scope. Documented in all three docs (spec.md §Visual Direction's `### Known follow-up`, visual-audit.md's `### Known follow-up`, ADR-0022's `## Refactor follow-up`). All three cross-link each other so a future implementer hits it from whichever doc they read first.

### Deviation 4 — None on the W5 outstanding-question front (Deviations 4 + 5 from W5)

W5 left two open questions for confirmation in this PR cycle:

- _Does the Accept-all "All set" empty state feel like completion or like dead UI?_
- _Does the mobile sparkle tap-without-proposals dead-end feel acceptable, or should we tweak `ProposalSheet`'s open guard?_

These remain **unanswered** here because W6 is docs-only and verifying them needs the W7 Playwright smoke pass (the 5 monolingual flows + bilingual regression). Re-flagging them as outstanding for W7 (see §5).

---

## 4. Acceptance criteria mapping (per refactor-plan §6 W6)

| Criterion (refactor-plan §6 W6) | Evidence                                                                                                                                                                                                                                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| spec.md updated                 | `arkhe/specs/050-proofread-mode/spec.md` — new `## Visual Direction (monolingual, post-refactor)` section inserted at line 240 (before `## Dependencies`). Includes the W1–W5 area-delta table, A2 override, and parked bilingual-create follow-up.                                                     |
| visual-audit.md updated         | `arkhe/specs/050-proofread-mode/visual-audit.md` — new `## Refactor delta (2026-06-02)` section appended after `## Reference artifacts`. 1:1 audit-ID → wave map covering A1–E6, plus parked-follow-up cross-reference.                                                                                 |
| no new ADR                      | Confirmed — only `docs/adr/0022-monolingual-proofread-mode.md` modified (new `## Refactor follow-up (2026-06)` section). No `0023-…md` introduced. Justification matches `refactor-plan.md` §W6.3: `RightPanel` union enforces mutual exclusion at the type level; W5 only added a slot + UI semantics. |

---

## 5. Outstanding for W7

W7 is the single quality-gates + PR wave. Carrying forward from W5 + this W6:

### Code gates (refactor-plan §7)

- `pnpm lint`, `pnpm typecheck`, `pnpm test:web` — re-run at the branch tip (sanity; W5 baseline was green at `88fdb9a`).
- `pnpm eval:proofread` — no regression expected. W5 didn't touch the API route, prompt builders, eval harness, or `useProofread` reducer; only widened `useProofread.run`'s return to `ProofreadRunResult` so the editor can auto-open the dock on a non-empty whole-doc run. W6 is docs-only and trivially can't shift the eval baseline. Refresh and commit only if chip-label changes from W2 actually moved the snapshot.

### Playwright smoke (refactor-plan §7, augmented)

5 monolingual flows + bilingual regression. W5-specific additions:

- Open monolingual draft → click sparkle ✦ in activity bar → Proofread panel docks → click clock (History) → Proofread closes, History opens (mutual exclusivity check at the user-facing layer).
- `Skipped N outdated cards — re-run to refresh.` toast smoke (D6 from audit).

### Open questions from W5 (now W7 verifications)

- **Deviation 4 (W5):** does the Accept-all "All set" empty state feel like completion or like dead UI? Will know after the Playwright pass + the screenshot for the PR body. If "dead UI," collapse the dock on `acceptAll → empty result`.
- **Deviation 5 (W5):** does the mobile sparkle tap-without-proposals dead-end feel acceptable, or should we tweak `ProposalSheet`'s open guard? Same answer mechanism.

### Screenshots + PR

- Capture before/after screenshots for each major audit ID resolved (A1, A3+A4+A5, B3, B4, C2+C3+C4) via `playwright-cli`.
- Open one PR off `feat/050-proofread-refactor` → `main`. PR body includes the audit ID ✓/✗ matrix (sourced from this W6 visual-audit `## Refactor delta` table) + the parked bilingual-create gap as a "Known follow-up" call-out.

### Parked (do NOT do in this PR)

- Bilingual document creation flow on `/skrebe` (`[+ New]` button modes, chevron menu options, `New bilingual` item). Tracked as a Skrebe-side IA spec, post-merge.
- v0 polish gaps: A6 (`← All drafts` back link), A7 (`Saved locally` in page header), D3 (card opacity drop subtlety), E1 (`[Proofread]` busy spinner + count badge). Listed as DEFERRED in the W6 visual-audit delta; revisit only if usability testing flags them.

---

## 6. Resume

```bash
/core:develop @arkhe/specs/050-proofread-mode/
```

Wave 6 context saved to `arkhe/specs/050-proofread-mode/refactor-wave-6-context.md`.
Next: W7 (code-side quality gates + Playwright smoke + screenshots + open single PR).
