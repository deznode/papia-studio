# Lexicon Build Sources

Where the words in `alupec-wordlist.json` come from, which source wins when two disagree, and how to
add or correct an entry.

**Status:** Active (spec 064, ADR-0032 Spec 1)
**Implementation:** `SOURCES` in `packages/data-pipeline/src/extract_dictionary.py`
**Related:** [ADR-0032](../../adr/0032-one-normative-home-per-kriolu-claim.md) · [ADR-0011](../../adr/0011-typed-variant-fields.md) · [`packages/data-pipeline/README.md`](../../../packages/data-pipeline/README.md)

## The one rule

**`packages/text-core/src/alupec/alupec-wordlist.json` is generated. Never edit it.**

A hand-edit is silently reverted by the next build, and CI rejects any wordlist that does not match
its inputs. To change the corpus, edit a source below and rebuild:

```bash
cd packages/data-pipeline
uv run python -m src.extract_dictionary build
```

## Source order

Precedence is **declared**, not inferred from the order merge calls appear in the build. Rank decides
conflicts; a lower rank loses to a higher one on the same headword.

<!-- sources-table:start -->

| Rank | Source                                | Policy             | What it is for                                                                    |
| ---- | ------------------------------------- | ------------------ | --------------------------------------------------------------------------------- |
| -1   | `data/supplemental-words.json`        | `fill-gaps`        | Restore a headword the PDF contains but the parser missed. Loses to extraction.   |
| 0    | `data/extraction-stage1.json`         | `base`             | The corpus. Regenerated only by an explicit `extract` run — never edited by hand. |
| 1    | `arkhe/audit/wordlist-additions.json` | `curator-override` | Add or correct a normative entry. Wins over extraction.                           |

<!-- sources-table:end -->

Paths in rank −1 and 0 are relative to `packages/data-pipeline/`; rank 1 is relative to the repo root.

The two curator sources sit on **opposite sides** of extraction, and that is the point.
_Supplementing_ an extraction and _correcting_ one are different acts with different authority:

- A supplemental record is a **guess at what the parser dropped**. If extraction also has the
  headword, extraction is the better record and the supplemental one is discarded. Today **18 of the
  36** supplemental records are inert for exactly this reason — see
  [`collision-set.md`](../../../arkhe/specs/064-lexicon-build-pipeline/collision-set.md).
- An additions record is a **normative claim by a human**. It outranks extraction, because a curator
  asserting `alupec_verified: true` should not be silently downgraded to a variant merge — which is
  what used to happen ([#174](https://github.com/joaquimscosta/papia-studio/issues/174)).

## Merge policies

### `base`

Establishes the entry list. Loaded, never merged into.

### `fill-gaps`

New headwords only. If the headword already exists, **every field on the existing entry is kept** and
only `variants` union in.

### `curator-override`

Fields you **explicitly write** replace the existing value. Fields you **omit** are left alone.

This distinction is not cosmetic. `WordEntry` has defaults — `alupec_verified: false`,
`confidence: 0.8`, `dialect: "badiu"` — so "set to the default" and "not mentioned" look identical by
value. The merge uses Pydantic's `model_fields_set`, which records what you actually typed. Two
consequences a curator should know:

- Omitting `confidence` on a record for an entry with `confidence: 0.9` leaves it at `0.9`. It does
  **not** fall back to `0.8`.
- Writing `"confidence": 0.8` explicitly **does** apply, even though `0.8` is the default.

| Field group                                                                     | Behaviour           |
| ------------------------------------------------------------------------------- | ------------------- |
| `english`, `pos`, `dialect`, `alupec_verified`, `confidence`, `sense`, `origin` | override if set     |
| `orthographic_variants`, `synonyms`, `dialect_variants.badiu` / `.sanpajudu`    | union, ordered      |
| `word`                                                                          | the merge key       |
| `variants`                                                                      | ignored — see below |

`variants` is legacy in-memory state that ADR-0011's v2 cutover removed from published output. Under
`fill-gaps` it still unions, because the stages that read it have not run yet. Under
`curator-override` it is ignored, because by then every consumer of it has already run — accepting it
would be an empty promise.

## Known limitation: homographs

The merge is keyed on the **headword alone**. `WordEntry` has no sense-disambiguation field, so two
senses of one spelling are two records with the same `word` — `ku` is both "butt" (noun) and
"and / with" (conj).

A curator record for a homograph targets **one arbitrary sense**, and the two policies do not even
pick the same one:

| Policy             | Targets              | Because                                     |
| ------------------ | -------------------- | ------------------------------------------- |
| `fill-gaps`        | the **first** record | matches `deduplicate_entries()`' keep-first |
| `curator-override` | the **last** record  | `by_word` retains the last on rebuild       |

Both match the behaviour they replaced, and both are pinned by tests so a change to either is
deliberate. **If you need to correct one sense of a homograph, check which record you are hitting
before assuming it worked.** Sense-aware keying needs the concept layer and belongs to
[ADR-0032](../../adr/0032-one-normative-home-per-kriolu-claim.md) Spec 2.

### Adding a new sense: `_new_sense`

To add a **second** record for a headword that already exists, set `"_new_sense": true`. Without it
your record merges into the existing entry and overwrites it — which for a homograph means
**silently deleting a real word**.

This is what `ku` needs. `ku` is both a noun ("butt", from the Peace Corps extraction) and the NP
coordinator ("and / with"). The conjunction record carries `_new_sense` so both survive:

```json
{
  "word": "ku",
  "english": "and / with",
  "pos": "conj",
  "alupec_verified": true,
  "_new_sense": true,
  "_source_note": "…why this exists, and why it needs _new_sense…"
}
```

`_new_sense` is merge control, not entry data — like every `_`-prefixed key it never reaches the
published wordlist. A record using it must supply `english`, because it creates an entry rather than
amending one.

**Use it only for a genuinely distinct sense.** If you meant to correct the existing entry, leave it
out; adding it produces a duplicate headword instead of a correction.

## How to add or change an entry

**Decide which source first** — the choice is about provenance, not convenience:

| You want to…                                                           | Use                       |
| ---------------------------------------------------------------------- | ------------------------- |
| Recover a word that is in the PDF but missing from the wordlist        | `supplemental-words.json` |
| Add a word that is **not** in the PDF at all                           | `wordlist-additions.json` |
| Correct a gloss, POS, dialect, or confidence that extraction got wrong | `wordlist-additions.json` |
| Mark an entry `alupec_verified`                                        | `wordlist-additions.json` |
| Link orthographic variants or synonyms                                 | `wordlist-additions.json` |

Both files are JSON arrays. Every record needs `word`; `english` is required only when the record
introduces a **new** headword. Every record must carry a `_source_note` explaining why it exists —
`_`-prefixed keys are curator metadata and never reach the published wordlist.

```json
{
  "word": "trabadja",
  "english": "Work (verb)",
  "pos": "verb",
  "dialect": "common",
  "alupec_verified": true,
  "confidence": 1.0,
  "orthographic_variants": ["trabaja"],
  "_source_note": "ALUPEC: dj is canonical for /dʒ/."
}
```

Then rebuild and **review the wordlist diff before committing it**. A source edit that moves more
entries than you intended is the failure mode this whole pipeline exists to make visible.

## Adding a new source

Add a row to `SOURCES` declaring `name`, `rank`, `path`, `policy` and `rationale`. There is no other
way in — `merge_source()` is the only merge entry point and dispatches on the declared policy, so a
source cannot be introduced by appending another merge call. `_validate_sources()` runs at import and
rejects duplicate ranks, duplicate names, unsorted declarations, and any table without exactly one
`base`.

The table in this document is checked against `SOURCES` by
`test_sources_doc_parity`; drift fails CI.
