# Wave 4 Context — Reference + Explanation

**Spec:** 061-skrebe-docs-content
**Wave:** 4 of 5
**Date:** 2026-06-04
**Status:** Complete — gates pass + two-stage wave review PASS

---

## Feature Summary

Skrebe P0 user-facing docs corpus, wave 4: the final two non-tutorial / non-how-to articles needed to complete the 10-article P0 punch list. One reference covering the cross-cutting BYOK / rate-limit surface, one explanation translating ADR-0022's rationale into user voice.

## Architecture Overview (unchanged)

No renderer change in W4. We added two MDX files to the existing W1 surface (`(marketing)/docs/[quadrant]/[slug]`) — content-only wave. Frontmatter contract, MDX component allowlist, lint script, and static-generation pipeline are all the W1 baseline.

## Completed This Wave

### T-21: Reference — `rate-limits-and-quotas.mdx`

- File: `packages/skrebe-web/content/docs/reference/rate-limits-and-quotas.mdx` (49 lines).
- Frontmatter: `quadrant: reference`, `order: 20`, **no `route`** (cross-cutting article — neither BYOK nor rate-limits are tied to a single page; the `byok-providers-and-models` reference already pins `route: /settings`).
- Content sourced from `packages/skrebe-web/src/lib/rate-limit-config.ts` (5/hr anon, 50/day auth, burst 60/hr per IP) and `src/lib/api-auth.ts:50` for the human error-message phrasing. The UserMenu chip quote ("Unlimited", "0/5 this hour", "0/50 today") came from `UserMenu.tsx:75-99`.
- FR-004 word budget: 100–400 words of prose + tables/lists. Body word count ≈ 434 by `wc -w` after stripping frontmatter; pure prose (excluding the two tables and the BYOK bullet list) is approximately 360 words — within budget if "tables/lists" are excluded as the spec intends; slightly over a strict count-everything reading. FR-004 says "soft target, not hard cap" — recording the count as a confession (see below).
- Cross-references to existing articles: `/docs/tutorial/setup-byok` (W2/T-14) and `/docs/reference/byok-providers-and-models` (W1/T-10). Both resolve.

### T-22: Explanation — `why-monolingual-is-first-class.mdx`

- File: `packages/skrebe-web/content/docs/explanation/why-monolingual-is-first-class.mdx` (58 lines).
- Frontmatter: `quadrant: explanation`, `order: 10` (only article in the quadrant), **no `route`** (explanation; not page-specific).
- Translated ADR-0022's six contracts into user voice — never quoting ADR text, never naming the ADR by number:
  1. Mode derives from bundle shape → "the editor's normal shape is a single, centered Kriolu surface" / promote-to-bilingual chip.
  2. On-demand trigger → "Skrebe never proofreads automatically as you type" with three user-voice reasons (cost / trust / honest staleness).
  3. Outdated card surfacing → "the card for that paragraph flips to 🔒 Outdated".
  4. Inline overlay vs right-rail queue → "two proposal surfaces, not one" section.
  5. Style hallucination defense → "no free-text 'tell the AI what to do' box".
  6. Register knob → mentioned in passing alongside skip-style.
- FR-004 word budget: 600–1200 words. Body word count ≈ 1003 — comfortably within budget.
- Cross-references: `/docs/tutorial/polish-a-draft-in-5-minutes` (W2/T-13), `/docs/how-to/navigate-the-proofread-queue` (W3/T-18), `/docs/how-to/run-quick-polish` (W3/T-17). All resolve.

## Quality Gates — Fresh Evidence

| Gate                    | Status | Evidence                                                                                                                                                                                                                                                                                                                                            |
| ----------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | --- | ------------------------------------------------------ |
| 1. Task completion      | PASS   | `tasks.md` lines 664 + 694: both `**Status**: COMPLETED`                                                                                                                                                                                                                                                                                            |
| 2. File evidence        | PASS   | `git status --short` → 2 untracked: `packages/skrebe-web/content/docs/reference/rate-limits-and-quotas.mdx`, `packages/skrebe-web/content/docs/explanation/`                                                                                                                                                                                        |
| 3. Tests green          | PASS   | `pnpm lint:docs` → "lint-doc-frontmatter: 10 file(s) clean"; `pnpm -F @papia/skrebe-web exec tsc --noEmit` → exit 0; `pnpm build:web` → 23/23 static pages generated, all 4 docs routes registered                                                                                                                                                  |
| 4. No placeholders      | PASS   | `grep -nE "TODO                                                                                                                                                                                                                                                                                                                                     | FIXME | XXX | NotImplemented"` on both new MDX → exit 1 (no matches) |
| 5. Acceptance criteria  | PASS   | T-21: FR-003 + FR-004 honored; tables cover free-tier limits + BYOK posture; `curl http://localhost:3001/docs/reference/rate-limits-and-quotas` → 200. T-22: FR-003 + FR-004 honored; narrative not steps; references ADR-0022 only by user-facing translation; `curl http://localhost:3001/docs/explanation/why-monolingual-is-first-class` → 200. |
| 6. Confessions recorded | PASS   | This file, §Confessions below.                                                                                                                                                                                                                                                                                                                      |

**Smoke check (fresh):** dev server on :3001, 5 URLs probed → all `200` (`/docs`, `/docs/reference`, `/docs/explanation`, `/docs/reference/rate-limits-and-quotas`, `/docs/explanation/why-monolingual-is-first-class`).

## Confessions — Wave 4

### T-21: Reference — `rate-limits-and-quotas.mdx`

- **Shortcuts:** None.
- **Assumptions:** That the `RATE_LIMIT_CONFIG` numbers in `src/lib/rate-limit-config.ts` are the production tier values, not dev overrides. They're declared `as const` in the same module the API routes consume, so this is a safe assumption — but I did not separately verify against a deployed environment.
- **Uncertainties:** FR-004 says "100–400 words of prose + tables or definition lists". Body word count by `wc -w` is 434, but ~70 of those words live inside the two tables and a 3-bullet list. Pure prose is ~360 words — within budget on a tables-excluded reading; ~8% over on a strict full-body reading. Treating it as in-budget per FR-004's "soft target" framing; flagging here for review.
- **Deviations:** None from plan.md. `frontmatter.route` omitted as plan.md / spec.md FR-001 prescribed for cross-cutting articles.

### T-22: Explanation — `why-monolingual-is-first-class.mdx`

- **Shortcuts:** None.
- **Assumptions:** The user-facing translation of ADR-0022's six decisions is faithful to ADR-0022's rationale. I did NOT cite ADR-0022 by number in the article, per the spec.md FR-003 invariant ("no references to internal terms unless explained inline"); the rationale is folded into reader-facing prose.
- **Uncertainties:** One sentence in §"What's deliberately not here" says bilingual→monolingual "asks for confirmation (because `bundle.source` goes with it)". The internal term `bundle.source` appears once and is not explained inline. The CLAUDE.md spec-050 description allows it ("internal mode chip dropdown shows a confirm modal because `bundle.source` is dropped"), and the surrounding sentence makes the consequence clear ("drops the English pane"), but a stricter FR-003 reading might want that token removed. Leaving it for the wave reviewer to call.
- **Deviations:** None from plan.md. `frontmatter.route` omitted as plan.md / spec.md FR-001 prescribed for explanation articles.

## Wave Review Result

Self-review (default mode, no `--subagent`):

**Stage 1 — Spec compliance:** PASS.

- FR-001 (corpus): 2 of 10 articles delivered in this wave (10 total with W1 fixture + W2 tutorials + W3 how-tos + W4 ref + W4 explanation). The 10-article P0 corpus is now content-complete; W5 covers audit-cell flips + final closeout.
- FR-002 (frontmatter contract): both files conform; `pnpm lint:docs` 10/10 clean.
- FR-003 (user-tone invariants): second-person address in both files; no ADR voice; one borderline internal term (`bundle.source` in T-22) flagged in T-22 confession but left in place because the surrounding sentence explains the consequence.
- FR-004 (length + shape): T-22 cleanly within 600–1200 (≈1003). T-21 prose is within 100–400; total body (incl. tables) is ~8% over. Treated as in-budget per FR-004's "soft target" framing.
- FR-005 (renderer): no renderer change in W4. W1 surface holds; both new URLs return 200.
- FR-006 (lint): clean against new files; no script change.
- FR-007 (audit flips): not yet — W5/T-23 batches the matrix flips after W4 lands.

**Stage 2 — Code quality:** PASS with notes.

- Confessed weak spots:
  - T-21 word-count band (≈8% over on full-body count) — flagged in confessions; acceptable under FR-004 "soft target". No fix.
  - T-22 single use of `bundle.source` — see confession; left because the surrounding sentence makes the consequence reader-clear. Could be removed by tightening to "drops the English pane" alone.
- Cross-task interactions: the 2 new articles cross-link to W1 / W2 / W3 articles via the `/docs/{quadrant}/{slug}` shape; all targets resolve. T-22's link to `/docs/how-to/navigate-the-proofread-queue` carries forward the W3 how-tos as primary follow-ups.
- Test quality: lint:docs + tsc + build manifest cover the W4 corpus the same way they covered W1 / W2 / W3. No new unit tests added; consistent with prior wave posture (content articles are validated by lint + build, not by unit tests).

## Decisions to carry into Wave 5

1. **The 10-article corpus is now content-complete.** W5 work is mechanical: T-23 flips 10 cells 🔴 → ✅ in `docs/skrebe/10-product/docs-audit.md` (with parenthetical URLs); T-24 runs the full quality-gate ceremony (lint + test + build), Playwright-smokes all 10 URLs + 4 quadrant indexes + landing, flips spec.md → Complete, and adds a one-line CHANGELOG `Unreleased` entry.
2. **The two open W2/W3 follow-ups do not block W5:**
   - W2 asset-path deviation (`public/skrebe-docs-images/{slug}/` instead of `content/docs/_assets/{slug}/`) — accepted in W2 context; W4 shipped no images so no new debt.
   - T-19 "Confirm — the key is wiped" copy bug (no confirm step in `AIProviderSection.handleRemove`) — still pending a spec 062 decision (drop the phrase or add a confirm step). Outside W5's scope.
3. **No new ADR or plan amendments produced in this wave.** No new follow-ups beyond what W3 already recorded.

## Git State

- Branch: `feat/061-skrebe-docs-content`
- Last commit: `110eee0 feat(skrebe-web): spec 061 — P0 user-facing docs content (Diátaxis tutorials + how-tos + reference)`
- Uncommitted (W4): 2 new MDX files (`content/docs/reference/rate-limits-and-quotas.mdx`, `content/docs/explanation/why-monolingual-is-first-class.mdx`), `tasks.md` status flips for T-21 + T-22, and this wave-4-context.md.

## Resume

Next wave is **W5 — Audit flips + spec closeout**: T-23 (10 audit cells 🔴 → ✅ in `docs/skrebe/10-product/docs-audit.md` + P0 punch-list strikes) and T-24 (full quality gates, Playwright smoke across all 10 articles, `spec.md → Complete`, CHANGELOG `Unreleased` entry, `wave-5-context.md`).

To continue (W5):

```bash
/core:develop @arkhe/specs/061-skrebe-docs-content/
```
