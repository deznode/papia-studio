# Skrebe Docs Freshness Audit Tasks

**Spec:** 062-skrebe-docs-freshness-audit
**Total Tasks:** 7
**Estimated Effort:** ~4 hours

---

## Wave 1 (Parallel - No Dependencies)

### T-01: Fix BYOK model catalog table + default callout

**Type**: bug
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/content/docs/reference/byok-providers-and-models.mdx`

#### Description

Correct the "At a glance" table (lines 18-22) and default-model callout (line 24) against the current `PROVIDER_CONFIGS` in `packages/skrebe-web/src/lib/ai-providers.ts`: replace the entire stale Gemini 2.5 line with `gemini-3.1-flash-lite` (default) / `gemini-3.5-flash`; add missing Claude Opus 4.8 to the Anthropic row; replace nonexistent "GPT-4.1 Nano" with the current OpenAI set (`gpt-5.5`, `gpt-4.1` default, `gpt-4.1-mini`); update the default-model callout to name `gemini-3.1-flash-lite` and the real reason (speed/cost vs `gemini-3.5-flash`).

#### Acceptance Criteria

- [x] Table row for each of the 3 providers matches `PROVIDER_CONFIGS` exactly.
- [x] Default-model callout names `gemini-3.1-flash-lite`.
- [x] No reference to "Gemini 2.5", "GPT-4.1 Nano" remains in this file.

#### Technical Notes

Re-grep `ai-providers.ts` before editing — spec.md's line numbers are from 2026-07-25 and may have drifted.

#### Verification

```bash
grep -n "Gemini 2.5\|GPT-4.1 Nano" packages/skrebe-web/content/docs/reference/byok-providers-and-models.mdx
```

**Expected:** no output (both stale strings removed)

---

### T-02: Fix mirrored tier guidance in BYOK setup tutorial

**Type**: bug
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/content/docs/tutorial/setup-byok.mdx`, `packages/skrebe-web/content/docs/reference/byok-providers-and-models.mdx`

#### Description

Correct the "Picking a model" tier guidance (byok-providers-and-models.mdx lines 30-32) and the mirrored guidance in setup-byok.mdx (lines 88-90): drop or remap "Nano" (maps to nothing real; nearest is `gpt-4.1-mini`), and stop framing "Flash Lite" as a bottom-tier cost-sensitive fallback — it's Skrebe's actual recommended default.

#### Acceptance Criteria

- [x] Neither file implies "Nano" is a real, currently-offered OpenAI model.
- [x] "Flash Lite" framing reflects it being the default, not a last-resort tier.

#### Technical Notes

Keep the three-tier (Pro/Sonnet/GPT-4.1 — Flash/Haiku/Mini — Flash Lite/Nano) structure if still useful, just correct the model names/framing within it.

#### Verification

```bash
grep -n "Nano" packages/skrebe-web/content/docs/tutorial/setup-byok.mdx packages/skrebe-web/content/docs/reference/byok-providers-and-models.mdx
```

**Expected:** no output, or only in a corrected context that doesn't imply it's a real current tier

---

### T-03: Fix "every paragraph" claim + document reviewed-skip behavior

**Type**: bug
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/content/docs/how-to/run-quick-polish.mdx`, `packages/skrebe-web/content/docs/tutorial/polish-a-draft-in-5-minutes.mdx`

#### Description

Per spec 058 FR-009, whole-document Proofread now skips paragraphs already marked `reviewed` (unless edited since) — a durable per-paragraph skip toggled via `Cmd/Ctrl+Shift+A`. Correct `run-quick-polish.mdx`'s "Whole document — every paragraph" heading/copy (lines 32-37) and `polish-a-draft-in-5-minutes.mdx` (line 75) to describe the skip behavior instead of "every paragraph."

#### Acceptance Criteria

- [x] Neither article claims whole-document proofread reviews every paragraph unconditionally.
- [x] `run-quick-polish.mdx` mentions the `reviewed` marker and its toggle keybinding in user-tone language (no internal terms like "FR-009").

#### Technical Notes

Reference: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx:1882-1884,2690-2707`. Keep user-tone — describe as "already-reviewed paragraphs are skipped," not spec/ADR voice.

#### Verification

```bash
grep -n "every paragraph" packages/skrebe-web/content/docs/how-to/run-quick-polish.mdx packages/skrebe-web/content/docs/tutorial/polish-a-draft-in-5-minutes.mdx
```

**Expected:** `polish-a-draft-in-5-minutes.mdx` has no match. `run-quick-polish.mdx` DOES match once — it's the literal, still-current UI menu-item label (`ProofreadToolbar.tsx:86`, unchanged by spec 058), quoted intentionally so the how-to's "click this" instruction stays findable; the surrounding prose explicitly disclaims that the label undersells the actual reviewed-skip behavior. A zero-match expectation here would be wrong — caught and corrected during `/core:double-check`.

---

### T-04: Document Open-beside + Review Log in proofread queue how-to

**Type**: task
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/content/docs/how-to/navigate-the-proofread-queue.mdx`

#### Description

Add at least a mention of the "Open beside" dual-pane chooser (pins an Action panel — Issues/Proofread/Review Log — beside a Reference panel — Glossary/Dictionary/TM — on viewports ≥1440px) and the Review Log panel (activity-strip `ListChecks` icon, `⌘⇧R`), per spec 058. Full walkthrough is optional per spec.md; a mention + pointer is sufficient to close the coverage gap.

#### Acceptance Criteria

- [x] Article mentions the Review Log panel exists and how to open it.
- [x] Article mentions the "Open beside" affordance for wide viewports.

#### Technical Notes

Reference: `packages/skrebe-web/src/components/OpenBesideChooser.tsx`, `packages/skrebe-web/src/components/ReviewLogPanel.tsx`, `packages/skrebe-web/src/components/PanelIconStrip.tsx`. Keep to how-to shape (goal-oriented, minimal preamble) per spec-061 FR-003.

#### Verification

```bash
grep -n -i "review log\|open beside" packages/skrebe-web/content/docs/how-to/navigate-the-proofread-queue.mdx
```

**Expected (revised during `/core:double-check`):** "review log" matches (literal tooltip text). "open beside" no longer matches literally — the split-panel control is icon-only with a hover tooltip reading "Open a panel beside this one" (`PanelSplitButton.tsx:24`), not a labeled "Open beside" button, so the doc was corrected to describe the icon rather than assert literal button text. The affordance itself is still documented (section heading "Pin the rail beside a reference panel" + body description of the icon and its tooltip) — the acceptance criterion's intent (document the affordance) is met even though the exact substring changed.

---

### T-05: Fix mode-agnostic AI Draft argument in monolingual explanation

**Type**: bug
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/content/docs/explanation/why-monolingual-is-first-class.mdx`

#### Description

Lines 23 and 37-41 frame the inline-diff-gutter + right-rail proposal mechanism as unique to monolingual proofread, contrasted against bilingual's plain wholesale translate. As of spec 058 FR-006/FR-008, bilingual's "AI Draft" now produces the same `Proposal[]` + inline-diff + rail UX. Revise so the article's differentiation argument no longer implies bilingual lacks this mechanism — the "why monolingual is first class" argument needs a different, still-true basis (e.g., monolingual has no source pane at all, so proofread/review IS the primary editing surface, not an option alongside translation).

#### Acceptance Criteria

- [x] Lines 23 and 37-41 no longer claim the diff/rail mechanism is monolingual-exclusive.
- [x] The article's core argument for monolingual being "first class" still holds and reads coherently after the edit.

#### Technical Notes

Reference: `packages/skrebe-web/src/components/EditorView.tsx:153-154,265-294`, `arkhe/specs/058-editor-review-unification/spec.md` FR-006/FR-008. This is the most editorially delicate task in this wave — preserve the explanation's reasoned-narrative shape (spec-061 FR-004) rather than just deleting the claim.

#### Verification

Manual re-read (no grep can verify argument coherence). Confirm no residual claim that bilingual AI Draft is "just translate this chunk" without a proposal/diff step.

---

### T-06: Add `prefer` glossary policy to docs-audit.md and the monolingual explanation article

**Type**: bug
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `docs/skrebe/10-product/docs-audit.md`, `packages/skrebe-web/content/docs/explanation/why-monolingual-is-first-class.mdx`

#### Description

Spec 056 shipped a 4th glossary policy type, `prefer` (Kriolu→Kriolu disfavored→preferred, autofixable). The audit matrix's "Policy editor" row (docs-audit.md, currently around lines 281-289) and the Glossary-panel row (~line 199, if it enumerates policy types) only cover must/should/avoid. Add `prefer` to the relevant cell descriptions with a status badge consistent with the existing gaps. Also correct `why-monolingual-is-first-class.mdx` line 25, which enumerates glossary policies as "must/should/avoid" only.

#### Acceptance Criteria

- [x] `docs-audit.md` Policy-editor row (and Glossary-panel row if applicable) mentions `prefer` alongside must/should/avoid.
- [x] `why-monolingual-is-first-class.mdx` line 25's policy enumeration includes `prefer`.
- [x] No new matrix rows added — only existing row cells edited (per spec.md Constraints: frozen row list).

#### Technical Notes

Reference: `arkhe/specs/056-prefer-glossary-policy/spec.md`. Re-grep exact current line numbers before editing.

#### Verification

```bash
grep -n -i "prefer" docs/skrebe/10-product/docs-audit.md packages/skrebe-web/content/docs/explanation/why-monolingual-is-first-class.mdx
```

**Expected:** at least one match in each file, in the policy-enumeration context

---

### T-07: Add desktop-shell scope-clarity line to docs-audit.md

**Type**: task
**Priority**: P3 (low)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `docs/skrebe/10-product/docs-audit.md`

#### Description

`docs-audit.md`'s scope statement explicitly carves out non-web-surface products (`/papia` ASR, `@papia/text-cli`, `@papia/vscode-papia`, ALUPEC catalog — line 21) but is silent on `packages/desktop-shell` (specs 054/055), which shipped after the audit was drafted and also loads the hosted web app rather than being a new web route. Add one line naming it alongside the existing carve-outs so its absence reads as a decision, not an oversight.

#### Acceptance Criteria

- [x] The "Out of scope" bullet list names `packages/desktop-shell` with a one-line justification (loads the hosted web app via `loadURL()`, no new web route).
- [x] No new matrix row added.

#### Technical Notes

Reference: `arkhe/specs/054-adr0027-desktop-shell/spec.md`, `arkhe/specs/055-adr0027-managed-sidecar/spec.md`.

#### Verification

```bash
grep -n -i "desktop-shell" docs/skrebe/10-product/docs-audit.md
```

**Expected:** at least one match

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 - No Dependencies, all independent]
        T01[T-01: BYOK model table]
        T02[T-02: BYOK tier guidance]
        T03[T-03: reviewed-skip fix]
        T04[T-04: Open beside / Review Log]
        T05[T-05: mode-agnostic AI Draft]
        T06[T-06: prefer policy]
        T07[T-07: desktop-shell scope note]
    end
```

**Legend:**

- All 7 tasks are in Wave 1 and can run in parallel — each touches a disjoint set of files (T-01/T-02 share one file but non-overlapping sections; T-05/T-06 share one file but non-overlapping sections).
- No critical path beyond individual task effort.

---

## Summary

| Wave      | Tasks                                    | Effort              | Dependencies |
| --------- | ---------------------------------------- | ------------------- | ------------ |
| 1         | T-01, T-02, T-03, T-04, T-05, T-06, T-07 | S, S, M, M, M, S, S | none         |
| **Total** | 7                                        | ~4 hours            |              |
