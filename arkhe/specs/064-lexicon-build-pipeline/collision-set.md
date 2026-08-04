# `SUPPLEMENTAL_WORDS` collision set

**Spec:** 064-lexicon-build-pipeline · **Task:** T-01 · **Established:** 2026-08-03
**Input:** `packages/data-pipeline/data/extraction-stage1.json` (frozen artifact, T-04)
**Cross-checked against:** `arkhe/specs/064-lexicon-build-pipeline/baseline.json` (T-05)

---

## Result

| Metric                                                        | Value  |
| ------------------------------------------------------------- | ------ |
| `SUPPLEMENTAL_WORDS` entries                                  | 36     |
| Distinct headwords among them (no internal duplicates)        | 36     |
| Extraction headwords after `clean_entries` + `verify_entries` | 3,170  |
| **Collide with extraction → supplemental record discarded**   | **18** |
| **No collision → supplemental record appended**               | **18** |
| Collisions where the _supplemental_ record wins               | **0**  |

**Phase 2's ~18 estimate was numerically correct.** It inferred collision from a `confidence`
mismatch against the declared `0.9`, and every colliding entry does in fact carry a rewritten
confidence — so the proxy landed exactly. It was still the wrong instrument: it recovered only 35 of
36 entries by regex and could not have distinguished "collided" from "appended then modified
downstream." The number is now measured rather than inferred.

**Every collision is won by the extraction record**, because `main()` extends supplemental entries
onto the end of the list (`build_wordlist:1247`) and `deduplicate_entries()` keeps the **first**
occurrence (`:758-773`). `FILL_GAPS` must reproduce exactly this: lose on collision, append
otherwise.

---

## Full enumeration (all 36)

Columns 4 and 5 are `english / confidence`. Column 5 is the **final** value in `baseline.json`,
i.e. after every later stage, not the value at merge time.

| Headword              | Verdict         | Winner origin | Supplemental record  | Final record in `baseline.json`                     | Note                         |
| --------------------- | --------------- | ------------- | -------------------- | --------------------------------------------------- | ---------------------------- |
| `abandona`            | **LOSES**       | extraction    | Abandon / 0.9        | [GLOSS LEAKAGE] [OCR ARTIFACT] Da kumida Feel / 0.0 | extraction + [GLOSS LEAKAGE] |
| `abensua`             | **LOSES**       | extraction    | Bless / 0.9          | Bless / 1.0                                         | extraction verbatim          |
| `adikiri`             | **LOSES**       | extraction    | Acquire / 0.9        | Acquire / 1.0                                       | extraction verbatim          |
| `akordu`              | **LOSES**       | extraction    | Agreement / 0.9      | Agreement / 1.0                                     | extraction verbatim          |
| `axix`                | **LOSES**       | extraction    | Hashish / 0.9        | Hashish / 1.0                                       | extraction verbatim          |
| `baradju`             | **LOSES**       | extraction    | Card / 0.9           | Card / 1.0                                          | extraction verbatim          |
| `demokrasia`          | **LOSES**       | extraction    | Democracy / 0.9      | Democracy / 1.0                                     | extraction verbatim          |
| `dogola`              | **LOSES**       | extraction    | Decapitate / 0.9     | Decapitate / 1.0                                    | extraction verbatim          |
| `induvidu`            | **LOSES**       | extraction    | Individual / 0.9     | [GLOSS LEAKAGE] Idiot / 0.0                         | extraction + [GLOSS LEAKAGE] |
| `ingis`               | **LOSES**       | extraction    | Sustain / 0.9        | Sustain / 1.0                                       | extraction verbatim          |
| `inutil`              | **LOSES**       | extraction    | Useless / 0.9        | Useless / 1.0                                       | extraction verbatim          |
| `kapasidadi`          | **LOSES**       | extraction    | Capacity / 0.9       | Capacity / 1.0                                      | extraction verbatim          |
| `lobu`                | **LOSES**       | extraction    | Godchild / 0.9       | [GLOSS LEAKAGE] Gecko / 0.0                         | extraction + [GLOSS LEAKAGE] |
| `moku`                | **LOSES**       | extraction    | All / 0.9            | All / 1.0                                           | extraction verbatim          |
| `parida`              | **LOSES**       | extraction    | Mirror / 0.9         | [GLOSS LEAKAGE] Mirror / 0.0                        | extraction + [GLOSS LEAKAGE] |
| `petu kasadu`         | **LOSES**       | extraction    | Asthma / 0.9         | Asthma / 0.95                                       | extraction verbatim          |
| `pintxa`              | **LOSES**       | extraction    | Interest / 0.9       | [GLOSS LEAKAGE] Interest / 0.0                      | extraction + [GLOSS LEAKAGE] |
| `sonbra`              | **LOSES**       | extraction    | Shade / 0.9          | Shade / 1.0                                         | extraction verbatim          |
| `adijetivu`           | wins (no rival) | supplemental  | Adjective / 0.9      | Adjective / 0.9                                     | appended verbatim            |
| `aparelhu di cd`      | wins (no rival) | supplemental  | CD player / 0.9      | CD player / 0.9                                     | appended verbatim            |
| `derete`              | wins (no rival) | supplemental  | DDT / 0.9            | DDT / 0.9                                           | appended verbatim            |
| `dizaseti`            | wins (no rival) | supplemental  | Seventeen / 0.9      | Seventeen / 0.9                                     | appended verbatim            |
| `familha`             | wins (no rival) | supplemental  | Family / 0.9         | Family / 0.9                                        | appended verbatim            |
| `folga`               | wins (no rival) | supplemental  | Day off / 0.9        | Day off / 0.9                                       | appended verbatim            |
| `guarda di siguransa` | wins (no rival) | supplemental  | Security guard / 0.9 | Security guard / 0.9                                | appended verbatim            |
| `kaxa automatiku`     | wins (no rival) | supplemental  | ATM / 0.9            | ATM / 0.9                                           | appended verbatim            |
| `kaza`                | wins (no rival) | supplemental  | House / 0.9          | House / 0.9                                         | appended verbatim            |
| `koloka`              | wins (no rival) | supplemental  | Set / 0.9            | Set / 0.9                                           | appended verbatim            |
| `lakrau`              | wins (no rival) | supplemental  | Scorpion / 0.9       | Scorpion / 0.9                                      | appended verbatim            |
| `nhordés`             | wins (no rival) | supplemental  | God / 0.9            | God / 0.9                                           | appended verbatim            |
| `padri`               | wins (no rival) | supplemental  | Priest / 0.9         | Priest / 0.9                                        | appended verbatim            |
| `setenta`             | wins (no rival) | supplemental  | Seventy / 0.9        | Seventy / 0.9                                       | appended verbatim            |
| `setimu`              | wins (no rival) | supplemental  | Seventh / 0.9        | Seventh / 0.9                                       | appended verbatim            |
| `séti`                | wins (no rival) | supplemental  | Seven / 0.9          | Seven / 0.9                                         | appended verbatim            |
| `zebra`               | wins (no rival) | supplemental  | Zebra / 0.9          | Zebra / 0.9                                         | appended verbatim            |
| `zéru`                | wins (no rival) | supplemental  | Zero / 0.9           | Zero / 0.9                                          | appended verbatim            |

Accounting for the 18 losers against `baseline.json`: **13** appear verbatim as the extraction
record; **5** appear as the extraction record with a `[GLOSS LEAKAGE] ` prefix and `confidence: 0.0`
applied downstream by `blank_leaked_glosses()`, which runs _after_ dedup. 13 + 5 = 18. In **zero**
cases does the supplemental gloss reach the output for a colliding headword.

---

## Findings that bear on T-06 and T-07

### 1. `kaza` does not collide with extraction — which is precisely why #174 bites

`kaza` is in the **append** half. There is no `kaza` in the extraction corpus at all; the headword
exists in the wordlist _only_ because `SUPPLEMENTAL_WORDS` puts it there at `confidence: 0.9`.

That is the mechanism behind #174, and it is one step subtler than "two sources disagree":

1. `SUPPLEMENTAL_WORDS` (stage 4) **appends** `kaza`.
2. `wordlist-additions.json` (stage 8) finds `kaza` already present, so it takes the
   `apply_wordlist_additions` **extension** path.
3. That path unions list fields and leaves every scalar untouched — so the curator's
   `alupec_verified: true` is silently dropped.

Had `kaza` been absent at stage 8, the additions file would have taken the _append_ path and
`alupec_verified: true` would have landed. The bug is not that supplemental outranks the curator; it
is that being **present at all** downgrades a curator override to a variant-union. T-07 fixes it by
declaring per-field precedence instead of inferring it from presence.

### 2. Giving supplemental `CURATOR_OVERRIDE` would move 18 entries — confirmed, not estimated

The 18 losers would all take the supplemental record's `english`/`pos`/`dialect`/`confidence`.
Concretely that means `lobu` "Gecko" → "Godchild", `induvidu` "Idiot" → "Individual",
`parida` reverting off its leakage tag, and 13 entries dropping from `1.0`/`0.95` to `0.9`. Several
of those look like _improvements_ — `lobu` really does mean godchild, and "Gecko" is leaked gloss —
but making them here would violate FR-004's behaviour-preservation criterion and smuggle a corpus
change into a build-process spec. `FILL_GAPS` is correct for T-06.

**Follow-up worth filing:** five colliding headwords (`abandona`, `induvidu`, `lobu`, `parida`,
`pintxa`) resolve to a `[GLOSS LEAKAGE]`-tagged, `confidence: 0.0` extraction record while a
hand-written gloss for the same headword sits unused in the supplemental source. That is a real
data-quality finding — the wrong record won — but promoting them is a curation decision for
`wordlist-additions.json` (which outranks extraction), not a merge-policy change.

### 3. `FILL_GAPS`'s variant-merge side effect is currently vacuous — implement it anyway

`deduplicate_entries()` merges the loser's `variants` into the winner (`:767-771`). No
`SUPPLEMENTAL_WORDS` entry declares `variants`, so today this side effect moves nothing. It must
still be reproduced in `merge_source(..., FILL_GAPS)`: it is part of the contract, and a curator
adding variants to a colliding supplemental entry would otherwise find them silently discarded.

### 4. The append half never passes through `verify_entries()`

`verify_entries()` (stage 3) runs **before** the supplemental extend (stage 4), so appended
supplemental entries are never quality-flagged and keep `confidence: 0.9` exactly — confirmed for
all 18 in `baseline.json`. They also carry no `variants`, so `blank_leaked_glosses()` skips them
(`:870`). Any reordering of `FILL_GAPS` relative to stage 3 would change all 18 confidences.

---

## Reproduction

No PDF and no `docling` required — the artifact is checked in.

```bash
cd packages/data-pipeline
PYTHONPATH="$PWD" uv run python - <<'PY'
from src.extract_dictionary import (
    clean_entries, get_source, load_artifact, load_curator_source, verify_entries,
)

supplemental = load_curator_source(get_source("supplemental-words").path)
artifact = load_artifact(get_source("extraction").path)
entries = verify_entries(clean_entries([e.model_copy(deep=True) for e in artifact.entries]))

extraction_headwords = {e.word for e in entries}
collide = [s.word for s in supplemental if s.word in extraction_headwords]
append = [s.word for s in supplemental if s.word not in extraction_headwords]
print(f"collide={len(collide)} append={len(append)}")
PY
```

**Expected:** `collide=18 append=18`.

Before T-06 the same computation ran against the `SUPPLEMENTAL_WORDS` Python constant; the JSON
source replaces it without changing the result — proven by the build staying byte-identical to
`baseline.json` across the migration. The 18/18 split is asserted by
`TestSupplementalSourceMigration::test_collision_set_matches_t01` in
`packages/data-pipeline/tests/test_extract_dictionary.py`, so it fails CI if it drifts.

---

## Method note

The intersection runs against entries **after** `clean_entries()` and `verify_entries()`, which is
the state the corpus is in when the supplemental merge executes. Comparing against the raw artifact
would miss normalization-induced collisions: `clean_entries()` rewrites headwords (non-ALUPEC accent
folding, POS-prefix stripping, column-header removal) and drops entries containing `ç ã õ`.

Supplemental entries themselves are **not** cleaned — they are extended in after stage 2 — so their
headwords are compared verbatim. `nhordés`, `séti` and `zéru` keep their accents for that reason,
and all three land in the append half.
