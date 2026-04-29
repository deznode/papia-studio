# Spec 028 — Outcome (Probe-driven scope-down)

**Spec:** [028-docling-2-92-parser-delta](spec.md)
**Plan:** [plan.md](plan.md) — full bisection plan, **deferred, not executed**
**Disposition:** Scope-down. Bisection deferred behind parser-correctness work.
**Decided:** 2026-04-29

---

## Decision

The full Docling 2.69 → 2.92 bisection in `plan.md` is **not being executed**. In its place, a 2-page extraction probe drove three rounds of fixes to `packages/data-pipeline/src/extract_dictionary.py` to remove lossy parsing patterns at the current Docling pin (2.69.1). The bisection and the comparison against 2.92 are postponed until the parser is clean enough that any remaining 2.92 delta is unambiguous.

## Rationale

`spec.md` framed the regression as a Docling-version problem: 4 `pnpm test:core` Data Quality Gates broke when the lock was bumped to 2.92.0. The probe-driven investigation found that those same gates are **manually-curated invariants** introduced by commit `019d377` (2026-04-07, "phase 1 wordlist data cleanup"), not properties the parser produces. Specifically:

- **29** OCR-glued entries (`english="Da kumida Feel"`, `english="Ruga Create"`) were hand-removed.
- The Portuguese calque `não` was hand-removed.
- 7 word-level non-ALUPEC accents (`ô/ê/ò/ì`) were hand-normalised; 4 variant accents likewise.

Re-running `python -m src.extract_dictionary` against the current Docling pin (2.69.1) — without the iter-3 boundary fixes — already reproduces all 4 gate failures. The Docling 2.92 bump was a coincident trigger, not the root cause. Bisecting Docling won't fix the gates; only programmatic equivalents of the manual cleanup will.

## What landed (probe-driven iter-1 → iter-3)

All in `packages/data-pipeline/src/extract_dictionary.py`. Schema additions to `WordEntry` are non-breaking (`Field(default=None)`).

| Iter | Change | 2-page sample effect |
|---|---|---|
| 1 | `_is_chrome_line()` — drops `#`-prefixed page titles and `English [Sanpajudu] Badiu` column headers in both `_is_header_or_noise` and `join_continuation_lines` | 308 → 315 entries |
| 2 | `split_kriolu_with_paren()` + `_ORIGIN_TAGS = {"P": "portuguese"}`; `WordEntry.sense` and `WordEntry.origin` populated; multi-variant brackets `[Sima, Riba]` split on `,`/`/` | 315; 79 gained `sense`, 3 gained `origin="portuguese"` |
| 3a | `_HEADWORD_POS_PATTERN` relaxed to allow single-letter headwords (`A`, `I`) | 315 → 317 |
| 3b | `_pos_escaped` rewritten so `\.` becomes `\s*\.` (tolerates `adj .`); inline `(?i:…)` on `_HEADWORD_POS_PATTERN` POS group (matches `Int.`); `"d.": "noun"` added to `POS_MAP`; `_pos_lookup` helper normalises captured group before `POS_MAP.get()` | 317 → 321 |
| 3c | `clean_entries` drops variants equal to the entry word (Sanpajudu/Badiu coincidence dedup) | (production wordlist would shed 31 self-references on next regen) |

**Test gates after iter-3:**

- `uv run pytest tests/test_extract_dictionary.py`: **102/102** (added 9 tests for the new behaviours).
- `pnpm test:core`: **386/386** — gates remain green because the wordlist was *not* regenerated as part of this iteration (see "What did not land" below).

**Probe artifacts** (chronological): `arkhe/audit/028-2page-269-{,fix1-,fix2-,fix3-,fix3a-}{1-raw.md,2-joined.txt,3-entries.json}`.

## What did not land (deliberate)

- **`packages/text-core/src/alupec/alupec-wordlist.json` was not regenerated.** A fresh regen surfaces the 4 manually-curated gates as failures (29 OCR-glued entries return; `não` returns; 7 word + 13 variant accents return). All of these exist in pre-iter-3 Docling output too — confirmed by running `join_continuation_lines` on a `git stash`'d HEAD: `Da kumida Feel` at L784, `Ruga Create` at L628, `Não (P)` at L973. The iter-3 fixes are not the cause; they merely add ~3 more boundary-correct entries to the same flawed pool.
- **Docling 2.92 comparison.** Without programmatic cleanup, any 2.92-vs-2.69 diff would be dominated by these same data-quality issues rather than by the Docling parser delta the spec set out to characterise.

## Follow-up — Programmatic wordlist cleanup (filed separately)

The right long-term move is to port commit `019d377`'s manual cleanup into `extract_dictionary.py` so the wordlist is genuinely a function of the parser. Sketch:

1. Drop entries with non-ALUPEC accents in `entry.word`: `[çãõ]` (forbidden per `packages/text-core/src/alupec/rules/forbidden-chars.ts`).
2. Normalise circumflex/grave-Portuguese accents in word and variants via `str.maketrans("ôêòì", "oeoi")` — preserves the 7 Kriolu words 019d377 kept after fixing orthography.
3. Drop entries belonging to high-frequency english clusters (e.g. `english` appearing in ≥25 entries) — catches the OCR-glued cohort without hardcoded string checks. Tune threshold against current `verify_entries` flag distribution.
4. Re-run end-to-end, confirm `pnpm test:core` 386/386 stays green, commit the regenerated wordlist.

After (4), the Docling 2.92 bisection becomes meaningful again — any regression is necessarily a parser-output difference, not a leftover of unautomated cleanup.

## Open follow-up notes

- 20 `multi_word` flags from the 2-page sample (compound headwords like `all saints day`, `arm pit`). Decision deferred: leave in wordlist as one-row-per-Kriolu-word, or route to a separate phrases collection.
- Cosmetic: `_ORIGIN_TAGS` only handles `"P"`. Other origin annotations seen in the dictionary (none in 2-page sample) may need entries.
- Plan persisted at `/Users/jcosta/.claude/plans/arkhe-specs-028-docling-2-92-parser-delt-recursive-creek.md`.

## Status of `plan.md` and `tasks.md`

Both are left in place, untouched. If the programmatic-cleanup follow-up surfaces evidence that Docling 2.92 brings a meaningful new behaviour after the parser is clean, the bisection plan can be picked up as written. If not, this `result.md` supersedes them.
