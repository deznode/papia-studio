## Summary

`ALUPEC_NEGATION_NPI` (`packages/text-core/src/alupec/rules/ka-negation.ts`, `validateNpiConcord`) over-flags. It requires `ka` in any sentence containing an NPI (`ningen/nada/nunka/ninhun`), but the concord requirement has real exceptions it doesn't model. A 32-lesson Kriolu corpus (Skola `intro-python`) surfaced **14 false positives across 4 classes** after every true positive was fixed — i.e. these 14 are the rule's full residual FP set on real published-quality content.

The rule already carries precedent for carve-outs: FR-008 (emphatic-uppercase downgrade) on this same rule, and FR-006 (parenthetical/elliptical contrastive skip) on the sibling `KA_POSITION` rule. This issue proposes extending that pattern to close the NPI gaps.

## Rule location & current behavior

- Rule: `NPI_CONCORD_RULE` / `validateNpiConcord` in `packages/text-core/src/alupec/rules/ka-negation.ts:54-108`
- Current logic: split into sentences; if a sentence has no `ka` token, every NPI match in it is flagged (`severity: error`).
- Tested-intentional baseline (`packages/text-core/src/alupec/ka-negation.test.ts`): `"El nunka faze es."` **is** flagged; `"El ka nunka faze es."` is clean. So any change to `nunka` handling is a deliberate design change, not a bugfix — flagged here for maintainer + native-speaker decision.

## False-positive classes (corpus evidence)

### Class A — `sen`/`sem` is the negative licenser (4 FPs) — clean gap

`sen`/`sem` ("without") already licenses the NPI; `ka` is neither present nor wanted. The rule only scans for `ka`, so it misfires.

| Evidence (Skola intro-python) | Text                                                                              |
| ----------------------------- | --------------------------------------------------------------------------------- |
| m1-01 L178                    | `Sen instala nada, bu pode kore Python…` (Without installing anything…)           |
| m3-18 L20                     | `…sem presiza importa nada.` (without needing to import anything)                 |
| m4-27 L52                     | `…sem faze nada estraordinária.` (without doing anything extraordinary)           |
| m4-32 L19                     | `Bo kumesa sem sabe nada di programasun…` (You started without knowing anything…) |

**Proposed FR-A:** treat `sen`/`sem` as an alternative negative licenser — if a `sen|sem` token precedes the NPI in the same sentence, suppress the concord requirement.

### Class B — bare `nunka` imperative / elliptical contrast (7 FPs)

No finite clause for concord to attach to — imperative or elliptical (`senpri X, nunka Y`). Parallel to FR-006's elliptical-contrastive carve-out, but on the NPI rule.

| Evidence   | Text                                                             |
| ---------- | ---------------------------------------------------------------- |
| m1-09 L45  | `Nunka skexi dois-pontus…` (Never forget the colon) — imperative |
| m1-09 L378 | `Sénpri uza ==…, nunka =` — elliptical contrast, no verb         |
| m2-11 L130 | `…senpri atribui un lista, nunka un string diretu.` — elliptical |
| m2-14 L303 | `…nunka {} pa set vazio` — elliptical                            |
| m3-16 L265 | `…nunka inverte!` — imperative                                   |
| m3-21 L166 | `## .gitignore: Nunka Manda .venv pa Git!` — imperative heading  |
| m4-30 L38  | `Nunka inventa bo propriu dunder nomis…` — imperative            |

**Proposed FR-B:** exempt bare `nunka` when it heads an imperative or an elliptical contrast (no finite TMA-marked verb in the segment, or preceded by `,`/`(` with no verb — reuse the FR-006 lookback).

### Class C — NPI inside a parenthetical / apposition noun-list (1 FP)

`nada` is a noun in a gloss list, not a verbal NPI. FR-006 already handles this exact shape for `KA_POSITION`; the NPI rule needs the same lookback.

| Evidence   | Text                                         |
| ---------- | -------------------------------------------- |
| m1-05 L253 | `…di "falsy" (vazi, zeru, nada), i valores…` |

**Proposed FR-C:** port the FR-006 `(`/`,` lookback into `validateNpiConcord` — skip an NPI whose nearest preceding non-space char is `(` or `,` within a parenthetical/apposition list.

### Class D — preverbal `nunka` + finite clause (2 FPs) — needs linguistic ruling

`nunka` is inherently negative; preverbal `nunka` + finite verb without `ka` is attested in the literary norm but dialectally variable. Maintainer/native call.

| Evidence  | Text                                                                           |
| --------- | ------------------------------------------------------------------------------ |
| m1-10 L57 | `…ma nunka txiga na 5!` (…but never reaches 5)                                 |
| m3-18 L22 | `…bo nunka más ta skrebe for i in range(len(lista))…` (you never again write…) |

**Proposed FR-D (discuss):** decide whether preverbal `nunka` requires `ka`. If concord stays mandatory, keep flagging (these become true positives needing a rewrite); if optional, downgrade to `warning` or exempt. Recommend native validation before changing.

## Out of scope / counter-evidence (keep flagging)

The rule correctly flags preverbal **`nada` subjects** — Capeverdean concord requires `ka` there (`Nada ka ta kontise`). The same corpus had 3 such true positives, all fixed by inserting `ka` (e.g. `nada ta akontese` → `nada ka ta akontese`). Any fix must NOT suppress this case — `nada`/`ningen`/`ninhun` as negative _arguments_ still require concord. The carve-outs above are specifically: `sen`/`sem` licensing (A), no-finite-clause `nunka` (B), apposition lists (C). Only Class D touches argument-position concord, and only for `nunka`.

## Suggested deliverable

An arkhe spec (FR-A/B/C, with FR-D gated on native validation) extending `validateNpiConcord`, plus `ka-negation.test.ts` fixtures from the corpus rows above. Downstream, this removes the need for a non-existent per-rule/inline-ignore in `papia lint` (v0.4.0 has none) — these FPs currently cannot be suppressed at the consumer (Skola), only documented.

---

_Filed from Skola `skola-research` corpus normalization (KRIOLU-STYLE.md §5). Evidence file:line refer to `topics/intro-python/drafts/lessons/v1-_.mdx` at skola-research commit 9d2b5fa7.\*
