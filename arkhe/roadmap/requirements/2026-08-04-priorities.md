# Priorities — Skrebe Pre-Release UX Findings

**Generated:** 2026-08-04 · `/roadmap:pm prioritize`
**Stories:** [`skrebe-ux-findings-stories.md`](./skrebe-ux-findings-stories.md) (UX-001 … UX-018)
**Source review:** [`docs/skrebe/10-product/skrebe-ux-review-2026-08-04.md`](../../../docs/skrebe/10-product/skrebe-ux-review-2026-08-04.md)

**Scale.** Value: **H** = affects the announcement or a core promise · **M** = affects returning
translators · **L** = polish. Effort: **S** < 1 day · **M** 1–3 days · **L** 3+ days.

---

## Ranked Backlog

| #   | Story                                                 | Finding      | Epic | Value | Effort | Deps                          | MoSCoW                 |
| --- | ----------------------------------------------------- | ------------ | ---- | ----- | ------ | ----------------------------- | ---------------------- |
| 1   | UX-001 · Hide unreviewed dictionary entries           | `P0-1`       | A    | **H** | S      | None                          | **Must**               |
| 2   | UX-002 · Truthful mode copy                           | `P0-3`       | A    | **H** | S      | None                          | **Must**               |
| 3   | UX-004 · `lang="kea"` on Kriolu                       | `A11Y-1`     | A    | **H** | S      | None                          | **Must**               |
| 4   | UX-003 · Readable findings                            | `P1-2`       | A    | **H** | S      | None                          | **Must**               |
| 5   | UX-005 · Contrast minimums                            | `A11Y-3`     | A    | **H** | S      | Visual pass                   | **Must**               |
| 6   | UX-006 · Disambiguate copula `e` from conjunctive `e` | `P0-2`       | B    | **H** | L      | ⚠️ Rule work, not a flag flip | **Should**             |
| 6b  | UX-019 · Catch the uniformly-wrong document           | `P0-2`       | B    | M     | M      | UX-006                        | **Could**              |
| 7   | UX-007 · Auto-open Issues on findings                 | `P1-4`       | D    | **H** | S      | None                          | **Should**             |
| 8   | UX-008 · Seed starter glossary                        | `G-1`        | F    | **H** | M      | Linguistic authoring          | **Should**             |
| 9   | UX-009 · Name every control                           | `A11Y-5/6/8` | E    | M     | M      | None                          | **Should**             |
| 10  | UX-010 · Skip link, headings, titles                  | `A11Y-2/7/9` | E    | M     | M      | None                          | **Should**             |
| 11  | UX-011 · Unify nav registries                         | `P1-1`       | C    | M     | M      | Marketplace decision          | **Should**             |
| 12  | UX-012 · Label the desktop rail                       | `P1-5`       | D    | M     | S      | None                          | **Should**             |
| 13  | UX-013 · CTA hierarchy                                | `P1-6`       | D    | M     | S      | None                          | **Should**             |
| 14  | UX-014 · Single glossary empty state                  | `P1-7`       | F    | L     | S      | UX-008                        | **Could**              |
| 15  | UX-015 · Fix-in-message + autofix                     | `P1-3`       | —    | M     | M      | Wordlist lookup               | **Could**              |
| 16  | UX-016 · First-run sample document                    | `G-2`        | —    | M     | M      | None                          | **Could**              |
| 17  | UX-017 · Type floor                                   | `A11Y-4`     | —    | L     | S      | UX-005                        | **Could**              |
| 18  | UX-018 · Polish sweep (`V-1`…`V-9`)                   | `V-*`        | —    | L     | M      | None                          | **Could**              |
| —   | Marketplace: ship content or pull it                  | —            | —    | —     | —      | Product decision              | **Won't** (this cycle) |

---

## Value / Effort Matrix

### Do first — high value, small effort

`UX-001` `UX-002` `UX-003` `UX-004` `UX-005` `UX-007` `UX-012` `UX-013`

Eight stories, all Small. Five are the announcement gate. **UX-007 (auto-open Issues) is the
highest-leverage non-blocker in the list** — a one-line behavior change that makes the product's core
differentiator visible instead of invisible.

### Schedule — high value, larger effort

`UX-006` `UX-008`

**UX-006 is no longer a launch blocker** — not because it stopped mattering, but because it can't be
done in time. Measured 2026-08-04: `AND_COPULA_RULE` flags every standalone `e`, including the
copula, so `El e un mudjer` (correct Kriolu) fires a warning. The default cannot move until
syntactic disambiguation exists. That is rule work, not a flag flip. Reclassified **Must → Should**,
effort **M → L**.

**UX-008 needs an author, not an engineer** — someone has to write the canonical policy set. Note it
must exclude `e`; see the story's "Do not seed" section.

### Fill — medium value, medium effort

`UX-009` `UX-010` `UX-011`

Real debt. UX-011 is the one that keeps compounding: every destination added today has to be added
twice, in two icon systems.

### Later — low value

`UX-014` `UX-017` `UX-018`

---

## Sequencing Notes

**UX-005 before UX-017.** Retuning the faint-foreground token changes what is legible at 9px;
deciding the type floor afterwards uses real numbers instead of guesses.

**UX-006 before UX-019.** Detecting "used `e` for and throughout" is impossible without first being
able to tell that `e` from the copula.

**There is no shortcut around UX-006.** An earlier draft of this backlog proposed a seeded `e`→`ku`
**prefer** policy as a hedge if UX-006 slipped. That was wrong: `prefer` is token-level and
autofixable (spec 056), so the policy would rewrite the copula `e` ("is") into `ku`. Withdrawn.
The demo script should avoid `e`-as-"and" until UX-006 lands.

**UX-012 pairs with `V-2`.** The desktop rail has room for labels precisely because of the dead space
flagged in the polish sweep — fixing one uses the space the other complains about.

---

## Open Decisions

Two items are blocked on a call I can't make:

1. **UX-006 — how much disambiguation is enough to ship?**
   Not "flip or prompt" — that framing was wrong. The rule flags the copula today, so the question
   is how confident the heuristic must be before the default moves. Recommended posture: **prefer
   false negatives**. A rule that stays silent on ambiguous `e` and fires only on clear NP or clausal
   coordination is worth more than one that catches everything and cries wolf on `El e un mudjer`.
   Set a precision target against the eval corpus before implementation starts.

2. **UX-011 — does Marketplace stay in the product?**
   It ships one preset and is reachable only from the editor. "Unify the nav" is blocked on this
   answer: promote it everywhere, or pull it until it has content.

---

## Relationship to Existing Roadmap

- **Spec 064 (lexicon build pipeline)** — the real fix for the 755 wrong glosses. UX-001 is the
  presentation gate and ships independently.
- **Launch readiness audit (2026-07-29)** — its P0-3 is this backlog's UX-001. Recorded there as
  "accepted"; the Skrebe announcement plan re-elevated it to a hard gate, and this review concurs.
- **Skrebe announcement plan** — its two named gates map to **UX-001** (dictionary filter) and the
  `/papia` card relabel (out of scope here — landing-page work, not app work).
- **Spec 020 (mobile responsive)** — `Complete`. This review confirms it live: bottom sheets with
  snap points, a labelled tab bar, and no horizontal overflow at 375px. The index row claiming
  "Not started" was stale and has been corrected.
