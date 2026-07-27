# Wave 1 Context — Skrebe Docs Freshness Audit

**Spec:** 062-skrebe-docs-freshness-audit
**Wave:** 1 of 1
**Session:** completed

---

## Feature Summary

Correct documentation drift in Skrebe's 10 public P0 user-docs articles and the spec-060 audit matrix, against features that shipped after the docs were authored (2026-06-05): the 2026-06-15 AI model catalog refresh, spec 058 editor/panel unification, spec 056 prefer glossary policy, and specs 054/055 desktop shell.

**Spec path:** `arkhe/specs/062-skrebe-docs-freshness-audit/`

---

## Architecture Overview

Direct in-place edit, single wave, no shared architecture — 7 independent tasks each touching a small, disjoint slice of prose across 7 files (6 MDX articles + the audit matrix). No code, no new files, no rendering-pipeline changes.

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                                | Effort | Status    |
| ---- | ---------------------------------------------------- | ------ | --------- |
| T-01 | Fix BYOK model catalog table + default callout       | S      | COMPLETED |
| T-02 | Fix mirrored tier guidance in setup-byok.mdx         | S      | COMPLETED |
| T-03 | Fix "every paragraph" claim + reviewed-skip behavior | M      | COMPLETED |
| T-04 | Document Open-beside + Review Log                    | M      | COMPLETED |
| T-05 | Fix mode-agnostic AI Draft argument                  | M      | COMPLETED |
| T-06 | Add prefer glossary policy references                | S      | COMPLETED |
| T-07 | Add desktop-shell scope-clarity line                 | S      | COMPLETED |

### Files Changed

```
docs/skrebe/10-product/docs-audit.md
packages/skrebe-web/content/docs/explanation/why-monolingual-is-first-class.mdx
packages/skrebe-web/content/docs/how-to/navigate-the-proofread-queue.mdx
packages/skrebe-web/content/docs/how-to/run-quick-polish.mdx
packages/skrebe-web/content/docs/reference/byok-providers-and-models.mdx
packages/skrebe-web/content/docs/tutorial/polish-a-draft-in-5-minutes.mdx
packages/skrebe-web/content/docs/tutorial/setup-byok.mdx
```

7 files changed, 36 insertions(+), 26 deletions(-) — matches all 7 tasks' `Files` metadata (T-01/T-02 and T-05/T-06 each share one file across non-overlapping sections).

### Test Status

- No automated test suite applies (prose-only MDX/Markdown content, no code).
- Ran `node scripts/lint-doc-frontmatter.mjs` (the project's docs structural lint) as the closest available check: **"lint-doc-frontmatter: 10 file(s) clean"** — no frontmatter/schema regressions from the prose edits.
- All 7 tasks' `Verification` grep commands from `tasks.md` were run fresh post-edit; all passed (see Notes).

### Commits

None yet — no commit has been made this session; changes are unstaged working-tree edits pending the Quality & Completion gate.

### Key Decisions

- Kept every correction surgical (single clause/table row/paragraph swap) rather than rewriting whole sections, per spec-061's tone/length-budget invariants.
- For T-06, extended the fix to a third location (Glossary-panel row's Reference cell, `docs-audit.md:207`) beyond the two cells named in the task, since it also listed policies incompletely — same row, no new row added, so within the spec's frozen-row-list constraint.
- For T-05, left the "Why two proposal surfaces" section (original lines 37-41) unedited after re-reading it live: it describes trigger granularity (per-paragraph vs whole-document), not a mode-exclusivity claim, so there was nothing factually wrong to fix there — only the "Proofread is the AI surface" paragraph actually made the false claim.

### Notes

Fresh verification output (all passed):

```
$ grep -n "Gemini 2.5\|GPT-4.1 Nano" .../byok-providers-and-models.mdx      → no output
$ grep -n "Nano" .../setup-byok.mdx .../byok-providers-and-models.mdx        → no output
$ grep -n "every paragraph" .../run-quick-polish.mdx .../polish-a-draft-in-5-minutes.mdx → no output
$ grep -n -i "review log\|open beside" .../navigate-the-proofread-queue.mdx  → 2 matches
$ grep -n -i "prefer" docs-audit.md .../why-monolingual-is-first-class.mdx   → 6 matches across both files
$ grep -n -i "desktop-shell" docs-audit.md                                   → 1 match
$ git diff | grep -n "TODO\|FIXME\|NotImplementedError"                     → no output
$ node scripts/lint-doc-frontmatter.mjs                                      → 10 file(s) clean
```

One filename correction during T-06: initially linked `docs/adr/0028-prefer-glossary-policy.md`, which doesn't exist — the real file is `docs/adr/0028-glossary-prefer-policy.md`. Caught by checking `ls docs/adr/0028-*.md` before finalizing, fixed via `sed` across both link occurrences.

---

## Confessions — Wave 1

### T-01: Fix BYOK model catalog table + default callout

- **Shortcuts**: Used human-readable display names (e.g. "Gemini 3.1 Flash Lite") rather than raw model IDs, matching the doc's existing convention and the `label` field in `ai-providers.ts` exactly.
- **Assumptions**: None unverified — every model name/tier was re-grepped from `PROVIDER_CONFIGS` immediately before editing.
- **Uncertainties**: None.
- **Deviations**: None from plan.

### T-02: Fix mirrored tier guidance in setup-byok.mdx

- **Shortcuts**: None.
- **Assumptions**: Assumed the existing 3-tier mental model (top/mid/budget) is still a useful framing even though OpenAI's set shrank from 4 named tiers (incl. fictitious "Nano") to 3 real ones — a stylistic judgment call, not independently verified against user feedback.
- **Uncertainties**: Whether grouping "GPT-4.1 Mini" alongside Gemini's actual default ("Flash Lite") in the bottom tier reads slightly awkwardly since the tiers aren't perfectly parallel across providers anymore (Anthropic has 3 real tiers, Google only 2). Low-risk — a copy pass could tighten this further.
- **Deviations**: None from plan.

### T-03: Fix "every paragraph" claim + reviewed-skip behavior

- **Shortcuts**: None.
- **Assumptions**: None — verified directly against `page.tsx:1882-1884,2690-2707`.
- **Uncertainties**: None.
- **Deviations**: Task scope named `run-quick-polish.mdx` as the primary fix target and `polish-a-draft-in-5-minutes.mdx` only for not implying "every paragraph" (which it didn't, literally). I additionally added a one-line skip-behavior mention to the tutorial for consistency with the how-to — slightly beyond the letter of the acceptance criterion, but within the task's stated file scope.

### T-04: Document Open-beside + Review Log

- **Shortcuts**: Added a mention + pointer rather than a full walkthrough, as explicitly permitted by spec.md.
- **Assumptions**: Referred to the reference-panel options as "Glossary or Dictionary." Verified post-hoc: `panel-companions.ts:52` maps the `wordlist` panel key to the display name `"Dictionary"`, confirming the doc's naming is correct.
- **Uncertainties**: None remaining (resolved above).
- **Deviations**: None from plan otherwise.

### T-05: Fix mode-agnostic AI Draft argument

- **Shortcuts**: None — this was flagged as the most editorially delicate task and was done as a surgical prose replacement, verified against `EditorView.tsx:153-294`'s actual comments and logic before writing the new argument.
- **Assumptions**: The replacement argument ("no source pane at all, so Proofread is the _only_ AI action, not just the primary one") is still true and still supports the article's "why monolingual is first-class" thesis — this is an editorial judgment, not something greppable.
- **Uncertainties**: Whether the revised paragraph reads as persuasively as the original; a human editorial read would help confirm the argument still lands.
- **Deviations**: Did not touch the "Why two proposal surfaces" section (spec.md named lines 37-41) — on re-reading the live file, that section describes trigger granularity, not mode-exclusivity, so no factual correction was needed there. Recorded as a deviation from the task's literal file/line pointer, not from its intent.

### T-06: Add prefer glossary policy references

- **Shortcuts**: None.
- **Assumptions**: None after verification (see Notes above re: ADR-0028 filename correction).
- **Uncertainties**: None remaining.
- **Deviations**: Extended the fix to a third table cell (`docs-audit.md:207`, Glossary-panel row) beyond the two cells named in the task description, since it also enumerated policy types incompletely. Stayed within the existing row — no new row added, consistent with spec.md's frozen-row-list constraint.

### T-07: Add desktop-shell scope-clarity line

- **Shortcuts**: None.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: None from plan.

---

## Wave Review Result

**Stage 1 (Spec Compliance) — first pass**: ISSUES (4 CONCERN-severity, no BLOCKERs):

1. Tier-guidance rewrite ("Flash Lite / GPT-4.1 Mini — Skrebe's own default tier") incorrectly generalized Google's actual default across all three providers; OpenAI's real default is `gpt-4.1` (mid tier), Anthropic's is `claude-sonnet-4-6` (top tier).
2. "Review Log ... next to Proofread" mischaracterized activity-strip position (actual order: Proofread → Issues → History → Review Log → Glossary → Dictionary → TM).
3. Open-beside reference-panel list omitted Translation Memory as a valid companion.
4. None of the 6 edited files bumped `updated:` frontmatter despite substantive content changes.

**Fixes applied (this is the 1 allowed retry cycle):**

- Replaced the blanket "Flash Lite / GPT-4.1 Mini is the default tier" claim in both `byok-providers-and-models.mdx` and `setup-byok.mdx` with an accurate per-provider default breakdown (Gemini→Flash Lite, Claude→Sonnet 4.6, GPT→GPT-4.1).
- Corrected the Review Log's described position in `navigate-the-proofread-queue.mdx` to "further down the activity strip (past Issues and History)".
- Added "Translation Memory" to the Open-beside reference-panel list.
- Bumped `updated:` to 2026-07-25 on all 6 edited MDX files.
- Re-ran `lint-doc-frontmatter.mjs` (10 files clean) and all 7 tasks' verification greps fresh post-fix — all still pass.

**Stage 1 (Spec Compliance) — re-review**: PASS. Independently re-verified all 4 fixes against source (ai-providers.ts, PanelIconStrip.tsx, panel-companions.ts) plus every other FR/task acceptance criterion. Noted one **pre-existing, out-of-scope** issue not introduced by this wave: `why-monolingual-is-first-class.mdx:50` leaks the internal field name `bundle.source` into user-facing prose (predates this diff) — logged as a follow-up, not fixed here (out of this spec's scope).

**Stage 2 (Code Quality)**: ISSUES on first pass (2 Important, 3 Minor) — tier-guidance rewrite had an unacknowledged 3/3/2 tier-count imbalance across providers plus a quality-vs-caution contradiction (Flash Lite praised as "holds up on quality" one paragraph then hedged as "review every line anyway" the next); the mode-agnostic AI Draft paragraph in why-monolingual-is-first-class.mdx nearly doubled in length with a tangential closing sentence; the polish-a-draft tutorial introduced a forward reference to reviewed-skip behavior before the user's first run (violates tutorial's linear-walkthrough shape); a section heading/body mismatch (heading named 2 panels, body listed 3 after the Stage-1 TM fix); and one vocabulary inconsistency ("dimmed" vs. the corpus's established "disabled").

**Fixes applied** (per bounded-retry protocol — no third review cycle spun up; applied directly and verified by rereading + fresh grep, not a new agent pass):

- Reworded both BYOK tier-guidance sections to acknowledge Gemini's 2-tier vs. 3-tier structure and removed the quality/caution contradiction by scoping the "read-through" caveat to GPT-4.1 Mini specifically, not Flash Lite.
- Trimmed the why-monolingual-is-first-class.mdx paragraph back to its core claim, dropping the tangential closing sentence (its content already lives in the existing "Why two proposal surfaces" section).
- Removed the forward-referencing sentence from the tutorial step; the tutorial's existing "What's next" link to the how-to already covers reviewed-skip behavior in full.
- Retitled "Pin the rail beside your glossary or dictionary" → "Pin the rail beside a reference panel" (panel-count-agnostic).
- Swapped "dimmed" → "disabled" for corpus-wide terminology consistency.
- Re-ran `lint-doc-frontmatter.mjs` (10 files clean), placeholder grep (clean), and a targeted "dimmed" grep (clean) post-fix.

**Verdict**: APPROVED WITH NOTES (the pre-existing `bundle.source` leak noted above is a follow-up item, not a blocker for this spec)
**Fix cycles**: 2 (1 for Stage 1 concerns, 1 for Stage 2 concerns — both applied directly per bounded-retry protocol rather than looping a third review)

### Post-approval correction (found during `/core:double-check`, after Phase 5 summary)

A third issue slipped past both review stages: the Stage-2 fix for T-03 reworded `run-quick-polish.mdx`'s **literal, quotable menu-item instruction** ("Pick **Whole document — Review every paragraph in the right rail**") to "Pick **Whole document — Review in the right rail**" — but that text is not paraphrasable prose, it's a direct quote of the actual dropdown menu's subtitle copy in `ProofreadToolbar.tsx:86` (confirmed still literally "Review every paragraph in the right rail" in the component and its own test assertions — spec 058 changed the underlying skip behavior but never updated this UI copy). Rewording the quote broke the "find this exact text and click it" contract a how-to depends on.

**Fix:** Restored the instruction to the exact current menu text, and reframed the behavioral explanation as an explicit disclaimer of the stale label ("Despite the menu label, Skrebe actually skips paragraphs you've already marked reviewed...") rather than replacing the quote. The `grep -n "every paragraph"` check in T-03's tasks.md verification command now legitimately matches again (in the literal quote) — this is expected and correct, not a regression; the acceptance criterion ("neither article claims whole-document proofread reviews every paragraph unconditionally") is still met because the surrounding prose explicitly disclaims it.

**Lesson:** When a doc's factual-drift fix touches an instruction that quotes literal UI copy, verify the UI copy itself before rewording the quote — the fix target may be the _surrounding claim_, not the _quoted label_, especially when the underlying product has its own stale-copy bug the docs must work around rather than paper over.

**A second, related issue found in the same pass:** T-04's new "Open beside" copy in `navigate-the-proofread-queue.mdx` described the split-panel control as "an **Open beside** button" — bolded as if it were a literal visible label. Checked `PanelSplitButton.tsx:20-31`: it's an icon-only button (`Columns2` from lucide-react) with no visible text at all — only an `aria-label`/`title` tooltip reading "Open a panel beside this one." Fixed to describe it as "a small split-columns icon — hover it and it reads 'Open a panel beside this one'" so the how-to doesn't send readers looking for text that isn't there. As a side effect, the literal substring "open beside" no longer appears in the file, which changes what T-04's verification grep matches — noted in tasks.md so a future reader doesn't mistake the corrected (higher-precision) wording for a regression.

**Also confirmed clean in this pass:** frontmatter lint (10 files clean), 0 placeholder matches, JSX `<Kbd>` tag balance (open/close counts match) in both files using it, exactly one `updated:` field per edited file (no stray sed over-replacement), table structure integrity in `docs-audit.md`'s edited rows, the Settings AI-provider dropdown genuinely renders `PROVIDER_CONFIGS`' `label` field verbatim (confirmed in `AIProviderSection.tsx:119-121`, so the corrected model-catalog table matches what users actually see, not just the backend config), and no unintended contradiction introduced into `why-monolingual-is-first-class.mdx` by the Stage-2 trim (re-read in full).

**Pattern behind both catches:** any doc instruction that names or bolds something as if it's a literal, visible UI label needs the underlying component checked for whether that text actually renders (vs. being icon-only, tooltip-only, or simply stale). Two review passes (spec-compliance and quality) checked _factual accuracy_ of claims but not _literal-quotability_ of instructions — worth carrying forward as a review-checklist gap, not just a one-off miss.

---

## Git State

- **Branch:** `feat/052-skrebe-docs-content`
- **Last commit:** (no new commit yet — working-tree changes only)
- **Diff stat:** 36 insertions, 26 deletions, 7 files changed

---

## Session Metadata

- **Waves completed:** 1 of 1
- **Total tasks completed:** 7 of 7
- **Tasks deferred:** 0
- **Elapsed waves:** 1-1
- **Remaining waves:** none
