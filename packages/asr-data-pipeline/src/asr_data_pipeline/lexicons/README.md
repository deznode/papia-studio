# Kriolu Pronunciation Dictionary — design notes

This directory holds the MFA pronunciation dictionary for the Papia ASR
alignment quality spike. The dictionary file (`kriolu_lexicon.dict`) is in
strict MFA format — `word<TAB>phone1 phone2 phone3 ...` per line, **no
comments or blank lines allowed**. MFA's `DictionaryModel` parser crashes on
`#` comment lines and treats partial lines as malformed entries. This file
holds the human-readable context that used to live in the `.dict` header.

## Format

```
word<TAB>phone1 phone2 phone3 ...
```

One entry per line. Multiple pronunciations of the same word go on
consecutive lines. No comments, no blank lines.

## Phoneset

Phoneset: `portuguese_mfa` — the combined Brazil + Portugal MFA model
(IPA-style). Empirically captured 2026-05-22 from `mfa model inspect
acoustic portuguese_mfa`:

- Model version: `2.0.0rc4.dev19+ged818cb.d20220404` (trained 2022-05-28)
- Full inventory (44 phones; see `docs/papia-asr/30-research/mfa-install.md` § 3):

```
a ɐ ɐ̃ b β c d dʒ ð e ẽ ɛ f ɡ ɣ ɟ i ĩ j j̃ k l ʎ m n ɲ
o õ ɔ p ɾ ʁ s ʃ t tʃ u ũ v w w̃ x z ʒ
```

`ɨ` is also in the inventory (EP schwa, unused in Kriolu).

## Design notes

- **/dʒ/** (ALUPEC `dj`) is encoded as the single phone `dʒ`, not the split
  `d ʒ`. `portuguese_mfa` has it as a single token because Brazilian
  Portuguese retains the affricate and the combined model was trained on
  it.
- **/tʃ/** (ALUPEC `tx`) is encoded as the single phone `tʃ`, same reason.
- **Nasal vowels**: open `ɐ̃` (NOT `ã` — the model uses open-mid central,
  the Portuguese convention), plus `ẽ ĩ õ ũ`.
- **Plosive g** is IPA `ɡ` (U+0261), not ASCII `g` (U+0067).
- When uncertain, multiple pronunciations go on separate lines.
- Uses Sotavento/Brava-leaning forms (e.g. `on` for Portuguese `ão`).

## Caveats

- If you re-download `portuguese_mfa`, re-verify the phoneset above with
  `mfa model inspect acoustic portuguese_mfa`.
- If any phone below is not in the model's phoneset, MFA will error during
  align — swap to the model's actual symbols.
- This is a STARTER. Expect to expand to ~500-1000 words for full GRN
  coverage. Track unknown words MFA flags during `mfa validate`.

## Source word list

Informed by:

- Peace Corps Kriolu-English Dictionary (extracted in `packages/data-pipeline`)
- High-frequency function words from APiCS Brava survey
- Common verb/noun stems from `research/kriolu-asr-research.md`

## Entry organization

Entries appear in the `.dict` in the following order (no comments mark the
sections — this is the structural index):

1. **Subject pronouns + clitics** (`n`, `mi`, `bu`, `el`, `nu`, `nhos`, `es`)
   — Note: 1sg pronoun is conventionally capitalized `N` in ALUPEC, but
   `alupec_normalize.normalize()` lowercases all transcripts before MFA
   lookup, so the lexicon has it lowercase.
2. **Function words** — TMA markers, prepositions, conjunctions, particles
   (`ki`, `ku`, `di`, `na`, `pa`, `ka`, `ta`, `sta`, `sa`, `ja`, `e`, `ó`,
   `si`, `ma`, `mas`, `so`, `pamodi`, `puk`, `porke`, `kantu`, `undi`,
   `kuma`).
3. **High-frequency verbs** (`ser`, `tene`, `ten`, `bai`, `bem`, `ben`, `faze`,
   `fazi`, `kume`, `bebe`, `papia`, …).
4. **Nouns**: people, body, family, time, place (`kaza`, `agu`, `pon`,
   `tera`, `dia`, …).
5. **Numbers** (`un`, `dos`, `tres`, `kuatru`, `sinku`, `ses`, `seti`,
   `oitu`, `novi`, `des`).
6. **Adjectives** (`bon`, `mau`, `grandi`, `piknin`, `pikinin`, `bunitu`, …).
7. **Adverbs / quantifiers / common** (`ai`, `li`, `la`, `asin`, `agora`, …).
8. **Defensive PT-residue alternates** (final block — see below).

## Defensive PT-residue alternates

The final block of the `.dict` contains rows that are NOT canonical ALUPEC —
they exist as a catch-net for Portuguese-influenced spellings that survive
`alupec_normalize.normalize()` unchanged because the over-firing intervocalic
`s→z` and word-final `e→i` rules were removed (see
`../alupec_normalize.py:66-73` for the rationale and the regression tests at
lines 300-320 that guard against re-adding them).

Each row points to the _same phones_ as the canonical ALUPEC entry — only
the orthography differs. This lets MFA find a match when the operator misses
a PT-residue token during the ALUPEC pre-cleaning pass, without us
pretending the regex can handle the long tail.

| Defensive form | Canonical | PT origin                |
| -------------- | --------- | ------------------------ |
| `kasa`         | `kaza`    | PT `casa` → c→k → `kasa` |
| `grande`       | `grandi`  | PT `grande` untouched    |
| `tarde`        | `tardi`   | PT `tarde` untouched     |
| `gente`        | `genti`   | PT `gente` untouched     |
| `sete`         | `seti`    | PT `sete` untouched      |
| `nove`         | `novi`    | PT `nove` untouched      |
| `sempre`       | `sempri`  | PT `sempre` untouched    |
| `longe`        | `lonji`   | PT `longe` untouched     |
| `pobre`        | `pobri`   | PT `pobre` untouched     |
| `tempo`        | `tempu`   | PT `tempo` untouched     |

**Audit policy**: prune any row whose canonical counterpart never OOVs
during `mfa validate` runs against the GRN corpus. Expand the set when
`mfa validate` flags new high-frequency PT-residue OOVs whose canonical form
is already in the dictionary.

## Why this file exists (and not inline comments)

MFA's `DictionaryModel` parser (`montreal_forced_aligner/models.py:1172`)
does `_, line = line.split(maxsplit=1)` with no comment handling. A bare `#`
line raises `ValueError: not enough values to unpack`. A `# something` line
gets parsed as `word=#` with the rest as phones, which then poisons acoustic
lookup during `mfa align`. The only safe move is to keep the `.dict`
comment-free and put the design notes here.
