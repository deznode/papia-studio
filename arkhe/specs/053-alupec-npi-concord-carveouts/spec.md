---
name: ALUPEC NPI Concord Carve-outs
spec_id: 053-alupec-npi-concord-carveouts
status: Complete
created: 2026-06-10
type: spec
---

# ALUPEC NPI Concord Carve-outs

**ID:** 053-alupec-npi-concord-carveouts
**Created:** 2026-06-10
**Status:** Complete

---

## Overview

Reduce false positives in the `ALUPEC_NEGATION_NPI` rule (`packages/text-core/src/alupec/rules/ka-negation.ts`, `validateNpiConcord`) by (1) recognizing `sen`/`sem` as alternative negative licensers, (2) exempting NPIs inside parenthetical apposition lists, and (3) recategorizing `nunka` from a strict-concord negative _argument_ to a negative _adverb_ with softer handling — **without** weakening the genuine concord requirement on `nada`/`ningen`/`ninhun` in argument position.

## Background

The current rule treats all four n-words (`ningen`, `nada`, `nunka`, `ninhun`) identically: any NPI in a sentence lacking a `ka` token is flagged `error`. This is correct for negative _indefinite arguments_ (`N ka faze nada`) but over-broad in three ways and mis-categorizes one word.

Evidence comes from the Skola `intro-python` corpus (32 Kriolu lessons), where after all true positives were corrected, **14 residual false positives** remained — the rule's full FP set on published-quality content. (Evidence file:line reference `skola-research` `topics/intro-python/drafts/lessons/v1-*.mdx` at commit `9d2b5fa7`.) `papia` v0.4.0 exposes no per-rule disable or inline-ignore, so these cannot be suppressed at the consumer — only fixed here.

The rule already carries carve-out precedent: **FR-008** (emphatic-uppercase per-match downgrade, on this rule) and **FR-006** (parenthetical/elliptical contrastive skip, on the sibling `KA_POSITION` rule). This spec extends that pattern.

### Linguistic basis

- `sen`/`sem` ("without") is itself a negative element that licenses NPIs; co-occurring `ka` is neither present nor grammatical (`Sen instala nada`, not `*Sen ka instala nada`).
- `nada`/`ningen`/`ninhun` are negative _indefinite arguments_ — they require strict negative concord with preverbal `ka` (incl. as preverbal subjects: `Nada ka ta kontise`). **This stays enforced.**
- `nunka` ("never") is a negative _adverb_, categorially distinct. Concord with `ka` is dialectally variable and frequently absent in imperatives, elliptical contrasts, and the literary preverbal norm. Treating it as a strict-concord argument is the core mis-categorization.

---

## Requirements

### FR-001: `sen`/`sem` negative-licenser carve-out (Class A)

**Description:** When a `sen` or `sem` token precedes an NPI within the same sentence, the NPI is licensed and MUST NOT be flagged for missing `ka`.

**Acceptance Criteria:**

- [x] `Sen instala nada, bu pode kore Python` → 0 diagnostics
- [x] `sem presiza importa nada` → 0
- [x] `sem faze nada estraordinária` → 0
- [x] `Bo kumesa sem sabe nada di programasun` → 0
- [x] Licenser must precede the NPI in the sentence (a `sen`/`sem` appearing _after_ the NPI does not license it)
- [x] `N ka faze nada` (real concord) still 0; `N faze nada` (no licenser, no ka) still flagged

### FR-002: Parenthetical-apposition carve-out (Class C)

**Description:** An NPI enclosed in a parenthetical group `( … NPI … )` is a noun in an apposition/gloss list, not a verbal NPI, and MUST NOT be flagged.

**Acceptance Criteria:**

- [x] `di "falsy" (vazi, zeru, nada), i valores…` → 0 diagnostics
- [x] Detection uses **parenthesis enclosure** (NPI sits between an unclosed `(` and the next `)`), NOT a bare comma-lookback.
- [x] **Regression guard:** `Si bo skrebe map(...) sem list(), nada ta akontese ainda` MUST still flag — here `nada` follows a closed `()` + comma and is a preverbal subject (a real error). A comma-lookback would wrongly suppress it; enclosure must not. _(Note: this exact line also contains `sem`, so FR-001 ordering matters — `sem` here is part of `sem list()` preceding `nada`; see Open Question OQ-1.)_

### FR-003: Recategorize `nunka` as a negative adverb (Classes B + D)

**Description:** Move `nunka` out of the strict-concord argument set. Bare `nunka` in imperatives and elliptical contrasts MUST NOT be flagged as `error`; preverbal `nunka` + finite clause handling is gated on native validation (see OQ-2).

**Acceptance Criteria (imperative / elliptical — exempt):**

- [x] `Nunka skexi dois-pontus` → 0
- [x] `Sénpri uza ==, nunka =` → 0
- [x] `senpri atribui un lista, nunka un string diretu` → 0
- [x] `nunka {} pa set vazio` → 0
- [x] `nunka inverte!` → 0
- [x] `## .gitignore: Nunka Manda .venv pa Git!` → 0
- [x] `Nunka inventa bo propriu dunder nomis` → 0

**Acceptance Criteria (preverbal + finite clause — OQ-2 gated):**

- [x] `ma nunka txiga na 5` and `bo nunka más ta skrebe …` resolve per the OQ-2 ruling (exempt | warning | keep error). Default pending ruling: **warning**.
- [x] Existing test `El nunka faze es.` updated to match the chosen `nunka` policy (currently asserts `error`).

### FR-004 (invariant): Preserve argument concord

**Description:** No change may suppress genuine `nada`/`ningen`/`ninhun` concord errors, including preverbal subjects.

**Acceptance Criteria:**

- [x] `nada ta akontese` (no ka, no licenser, not in parens) → still flagged `error`
- [x] `nada ta impidi bo` → still flagged
- [x] `ningen ben` (no ka) → still flagged

---

## Open Questions

- **OQ-1 (FR-001 vs FR-002 interaction):** The regression-guard line in FR-002 contains `sem list()` before `nada`. Under FR-001's "licenser before NPI" rule, `sem` would license `nada` and suppress the (real) error. Resolution: FR-001's licenser scan must skip `sem`/`sen` that is immediately bound to a parenthesized code token (`sem list()`), OR scope the licenser to a verbal complement. **Recommend:** require the licenser and NPI to be in the same clause with no intervening sentence-final/code boundary; validate against the corpus. This is the subtlest part of the implementation.
- **OQ-2 (`nunka` + finite clause severity):** ~~exempt, downgrade-to-`warning`, or keep `error`?~~ **RESOLVED 2026-06-10 → `warning`.** Preverbal `nunka` + finite clause without `ka` downgrades to `warning` (`ADVERB_NPI_SEVERITY = "warning"`) — soft surface over silence (FR-008 precedent), reversible via the single constant. Existing test `El nunka faze es.` updates from `error` → `warning`.
- **OQ-3 (severity surface):** Should imperative `nunka` be fully exempt (no diagnostic) or `info`? FR-008 precedent favors a soft surface over silence; recommend exempt for elliptical (no verb) and `warning` for finite forms.

---

## Out of Scope

- Adding a per-rule disable / inline-ignore to `papia lint` (separate consumer-side feature).
- Changes to `KA_POSITION` or `NAU_CROSSOVER` rules.
- Downstream re-lint / cleanup of the Skola corpus (consumer follows after a `papia` release).
