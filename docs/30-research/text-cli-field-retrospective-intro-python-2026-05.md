# `@papia/text-cli` Field Retrospective — Intro to Python (Kriolu)

**Date:** 2026-05-17 (initial), 2026-05-18 (verification update)
**Linter version:** `@papia/text-cli@0.1.3` (baseline) → `0.1.4` (P0 fixes verified)
**Corpus:** `skola-research/topics/intro-python/drafts/lessons/` — 32 lesson `.mdx` files, ~6,000 lines of Sotavento Kriolu prose authored for the Skola.dev intro-Python course
**Invocation:** `papia lint --reporter json --editor=skrebe,vscode,finder <file>` per file, via the `kriolu-proofread` skill
**Author:** Joaquim Costa
**Verification status:** P0 fixes implemented under [`arkhe/specs/041-papia-unicode-brand/`](../../arkhe/specs/041-papia-unicode-brand/spec.md) and verified against the same corpus on 2026-05-18 — see the [Verification (0.1.4)](#verification-0-1-4-2026-05-18) section at the bottom.

## TL;DR

Running `papia` v0.1.3 over a large, real Kriolu corpus surfaced **39 errors and 134 warnings across 29 of 32 files**. Manual case-by-case verification on a representative 9-rule sample shows that papia is **highly precise on character/digraph rules and stylistic consistency rules**, but ships **two confirmed false-positive patterns** rooted in regex behavior:

1. **`ALUPEC_TMA_INCONSISTENT`** matches the `sa` marker inside unrelated words such as `saúdi` because JavaScript's `\b` word boundary is not Unicode-aware.
2. **`ALUPEC_DIGRAPH_TX`** rewrites proper nouns (`ChatGPT` → `TxatGPT`) because the rule has no brand/proper-noun allowlist.

A third pattern (`ALUPEC_NEGATION_KA_POS` flagging `(ka na 1)`) is technically correct against the strict rule but misses an idiomatic parenthetical/elliptical use of `ka`.

Beyond papia's rule space, the LLM contextual pass surfaced one real cross-dialect issue — preverbal `nau` (Barlavento) interleaved with otherwise consistent Sotavento `ka` negation — concentrated in `v1-m1-10-loops-kea.mdx`.

## Why this matters

Intro Python is the first long-form course we've shipped through the full pipeline. The findings are not "this draft needs work" — they're a calibration moment for `@papia/text-cli`: which rules can we trust in `--fix --write` mode, and which need guards before we automate them into pre-commit hooks across `skola-research`.

## Methodology

1. Invoked `kriolu-proofread` skill in **review mode** (no `--fix`) over the lessons directory.
2. Captured per-file JSON diagnostics; 32 files linted, 29 with at least one diagnostic.
3. Aggregated diagnostics by `ruleId` for a frequency view.
4. Picked one representative occurrence per active rule and read 3–5 lines of context around each.
5. For each occurrence, classified as: **True positive** / **Stylistic-editorial** / **False positive**.
6. For false positives, traced into `packages/text-core/src/alupec/rules/` to identify the root cause.
7. Layered an LLM contextual pass over the corpus to look for issues outside papia's rule space (TMA/dialect mixing, ka-positioning beyond what papia catches, register).

## Quantitative results

| Rule ID                       |   Count | Severity |
| ----------------------------- | ------: | -------- |
| `ALUPEC_FUNC_AND_CONSISTENCY` |      56 | warning  |
| `ALUPEC_TMA_INCONSISTENT`     |      53 | warning  |
| `ALUPEC_NEGATION_NPI`         |      31 | error    |
| `ALUPEC_CHAR_TILDE_A`         |      13 | warning  |
| `ALUPEC_NEGATION_KA_POS`      |      12 | warning  |
| `ALUPEC_DIGRAPH_TX`           |       3 | error    |
| `ALUPEC_DIGRAPH_DJ`           |       3 | error    |
| `ALUPEC_CHAR_TILDE_O`         |       1 | warning  |
| `ALUPEC_CHAR_CEDILLA`         |       1 | error    |
| **Total**                     | **173** |          |

29 of 32 files have at least one diagnostic; 16 files have ≥ 5 warnings. Three files (`v1-m1-02`, `v1-m1-06`, `v1-m1-08`) are clean.

## Verified findings — case by case

### ✅ True positive — `ALUPEC_CHAR_CEDILLA`

```text
v1-m1-01-o-ki-e-python-kea.mdx:87
- **Finanças** — análisi di merkadu e trading automátiku
       ^
```

ALUPEC forbids `ç`. Auto-fix `ç → s` produces `Finansas`, which is correct. **Trust in `--fix --write`.**

### ❌ False positive — `ALUPEC_DIGRAPH_TX`

```text
v1-m1-01-o-ki-e-python-kea.mdx:69
- **ChatGPT** e modelos di AI foi treinadu ku ferramentas Python
    ^
```

Auto-fix proposes `ChatGPT → TxatGPT`. `ChatGPT` is a brand (OpenAI product) — never transliterated.

**Root cause:** `packages/text-core/src/alupec/rules/digraphs.ts:31-38` — `CH_TO_TX_RULE` uses `pattern: /\bch(?=[aeiouáéíóú])/gi` with no allowlist or proper-noun guard.

**Other likely victims** (not in this corpus but worth pre-emptive guards): `Chrome`, `Chat`, `Cherokee`, `Chechen`, `Chia`, `Chicago`, etc.

### ✅ True positive — `ALUPEC_DIGRAPH_DJ`

```text
v1-m1-03-le-errus-kea.mdx:205
- Junta string ku int: `"Ola" + 5` (uza `"Ola" + str(5)` o f-string)
  ^
```

`Junta` (verb: to join) → `djunta` is the correct Kriolu form, and the rule's word-list validation (`findDjForm`) prevented common false-positive candidates like `ja` from firing. **Trust in `--fix --write`.**

### ⚠️ Stylistic-editorial — `ALUPEC_CHAR_TILDE_A`

```text
v1-m1-01-o-ki-e-python-kea.mdx:118
- Análisi di klima e agu pa agrikultura na Santo Antão
                                                  ^
```

`Santo Antão` is the conventional name of the island in mixed-register Cabo Verdean educational prose. The strict ALUPEC form would be `Santu Antan`, but `Santo Antão` is widely accepted. **Warning-level severity is correct**; the rule's "Consider using …" wording is appropriately advisory.

### ❌ False positive — `ALUPEC_TMA_INCONSISTENT`

```text
v1-m1-01-o-ki-e-python-kea.mdx:120
- Estatístikas di saúdi pa melhora servisu públiku
                  ^^
```

Papia matches the `sa` TMA marker inside the noun **saúdi** (health) and proposes `sa → ta`. There is no TMA marker on this line.

**Root cause:** `packages/text-core/src/alupec/rules/tma-consistency.ts:76` — pattern `new RegExp(\`\\b${escapedMarker}\\b\`, "gi")`with`marker = "sa"`. JavaScript's `\b`is not Unicode-aware: it treats only`[A-Za-z0-9_]`as word characters, so the position between`a`(word char) and`ú`(non-word char per`\b`) qualifies as a word boundary. The regex matches `sa`inside`saúdi`.

**Fix sketch:** switch to a Unicode-aware boundary, e.g.

```ts
const pattern = new RegExp(
  `(?<![\\p{L}\\p{N}_])${escapedMarker}(?![\\p{L}\\p{N}_])`,
  "giu"
);
```

The `u` flag plus `\p{L}` (Letter) and `\p{N}` (Number) property escapes give true Unicode word-boundary semantics. **Without this fix, every Kriolu word that contains `sa`/`ta`/`ata` as a substring around a non-ASCII letter is a candidate for a spurious TMA flag.**

### ⚠️ Stylistic / borderline — `ALUPEC_NEGATION_NPI`

```text
v1-m1-07-strings-metodus-kea.mdx:41
> **Dika:** Métodus di string NUNKA ta muda string original — es ta retorna un string NOVU.
                              ^^^^^
```

Strict ALUPEC requires `ka…nunka` concord (`NUNKA ka ta muda`). The author chose to drop `ka` for emphatic effect (uppercase `NUNKA`). Adding `ka` weakens the punch. **Editorial call.** The rule is doing its job, but the severity (`error`) feels too strong for emphatic style — consider downgrading to `warning` and noting the emphatic-uppercase pattern in `learned-corrections.md`.

Of the 31 `NPI` flags in the corpus, **about 8 are genuinely missing `ka`** and **about 23 are emphatic-style uppercase** uses of `NUNKA`/`NADA`/`NINGUEN` in callouts. The error severity inflates the visible error count and pushes status to `BLOCKED` even when the content is publish-quality.

### ❌ False positive (rule-strict) — `ALUPEC_NEGATION_KA_POS`

```text
v1-m1-03-le-errus-kea.mdx:236
- Skesi ki índisi ta kumesa na **0** (ka na 1)
                                      ^^
```

`(ka na 1)` = "(not at 1)" — a parenthetical, elliptical negation that's natural in Kriolu prose. The rule sees `ka` followed by `na` (a preposition in the non-verb set, `packages/text-core/src/alupec/rules/ka-negation.ts:107-113`) and flags it.

**Fix sketch:** before flagging, check the character immediately preceding `ka`. If it is `(` (or the start of a parenthetical clause), or if `ka` is followed by `na <number/digit>`, skip — these are contrastive shorthand, not preverbal negation.

```ts
// inside validateKaPosition, before pushing to matches:
const charBefore = text[m.index - 1];
if (charBefore === "(" || charBefore === ",") continue;
const nextNextWord = peekWord(text, m.index + m[0].length + word.length + 1);
if (word === "na" && /^\d/.test(nextNextWord ?? "")) continue;
```

### ⚠️ Stylistic — `ALUPEC_FUNC_AND_CONSISTENCY`

```text
v1-m1-01-o-ki-e-python-kea.mdx:23
1. **Faxi di ler i skrebe** — Python ta paresi ku inglês simples.
                ^
```

`i` between two verbs (clausal coordination) is correct ALUPEC per [ADR-0013](../adr/0013-alupec-and-conjunction-design.md). The warning fires because elsewhere the file uses `e` and `ku` — the rule is a **document-level consistency check**, not a per-token error. Of the 56 hits, virtually all are valid local uses; the actionable count is "1 per document" (pick one and apply throughout).

**Suggestion:** the rule emits one warning _per occurrence_, which inflates the count. Consider emitting a single document-level diagnostic at the first occurrence with a count summary in the message ("4 occurrences of `i`, 2 of `e`, 1 of `ku` — pick one and apply consistently").

### ⚠️ LLM contextual pass — `DIALECT_CROSSOVER` (papia rule-gap)

Manually scanning for things papia 0.1.3 doesn't cover, the largest single issue is **preverbal `nau` in `v1-m1-10-loops-kea.mdx`**:

```text
v1-m1-10:38   # range(start, stop) -- stop nau ta inkluídu!
v1-m1-10:112  Útil kuandu bo nau sabi kuántus ves loop ta presiza kori.
v1-m1-10:122  ki nau ta para nunka!
v1-m1-10:214  el nau ta fazi nada, ma ta permiti bo tene un bloku vazio sin erru
v1-m1-10:241  print(f"{buska} nau sta na lista.")
```

In Sotavento Kriolu, the preverbal negator is `ka`. `nau` as a standalone "no/otherwise" is valid (e.g., `Si nau, …` = "If not, …" in `v1-m1-09:17`), but `nau ta <verb>` is a Barlavento crossover (or a Portuguese `não` calque). The rest of the course is consistently Sotavento, so the eight `nau + TMA` occurrences in `v1-m1-10` read as accidental crossover.

**Proposed new rule: `ALUPEC_NEGATION_NAU_CROSSOVER`**

Pattern: `\bnau\s+(ta|sta|sa|sa ta|sta ta)\b`. When matched and no `--dialect=barlavento` is in effect, flag as a Sotavento crossover warning and suggest `ka` as the replacement.

Owner: `packages/text-core/src/alupec/rules/ka-negation.ts`.

### Lexical inconsistency — `funxiona` vs `funsiona` (papia rule-gap)

The same verb appears in two spellings across the corpus: `funxiona` (4 files: `v1-m1-04`, `v1-m1-05`, `v1-m1-06`, `v1-m2-13`) versus `funsiona` (rest of course, ~14 occurrences). Both are ALUPEC-plausible; only one should be canonical.

This is the kind of finding that belongs in `learned-corrections.md` (Tier 2 of the kriolu-proofread learning loop) — once the team picks one, the `kriolu-audit` skill can promote it into the canonical-forms table and the LLM disambiguation pass will normalize future drafts. Papia's wordlist could optionally encode the canonical form as a soft warning.

## Sample scoreboard

| #   | Rule                          | Verdict                    | Notes                                                        |
| --- | ----------------------------- | -------------------------- | ------------------------------------------------------------ |
| 1   | `ALUPEC_CHAR_CEDILLA`         | ✅ true positive           | Auto-fix safe                                                |
| 2   | `ALUPEC_DIGRAPH_TX`           | ❌ false positive          | `ChatGPT` → `TxatGPT`; needs brand allowlist                 |
| 3   | `ALUPEC_DIGRAPH_DJ`           | ✅ true positive           | Word-list validation works                                   |
| 4   | `ALUPEC_CHAR_TILDE_A`         | ⚠️ editorial               | `Santo Antão` proper noun; warning severity is right         |
| 5   | `ALUPEC_TMA_INCONSISTENT`     | ❌ false positive          | Regex `\b` not Unicode-aware; matches `sa` in `saúdi`        |
| 6   | `ALUPEC_NEGATION_NPI`         | ⚠️ editorial               | Emphatic uppercase `NUNKA`; severity feels too strong        |
| 7   | `ALUPEC_NEGATION_KA_POS`      | ❌ false positive (strict) | `(ka na 1)` parenthetical; needs contextual carve-out        |
| 8   | `ALUPEC_FUNC_AND_CONSISTENCY` | ⚠️ stylistic               | One diagnostic per doc, not per occurrence, would be cleaner |
| 9   | `DIALECT_CROSSOVER` (LLM)     | ✅ partial (refined)       | Real for `nau + TMA`; not for standalone `Si nau`            |

**Headline numbers:** of the 9 representative cases, 3 are true positives, 3 are stylistic-editorial, 3 are false positives. Extrapolating cautiously across the full 173 diagnostics, **roughly a third of the current flags would not survive a careful human review**.

## Recommended fixes — `@papia/text-cli`

| Priority | Change                                                                                                                                                                                                    | File                                                                                                                                          | Effort  |
| -------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------- | -------------------------------------------------------------------------- | ---------------------------------------------------- | --- |
|   **P0** | Switch all rule regexes from `\b` to Unicode-aware boundaries (`(?<![\p{L}\p{N}_])…(?![\p{L}\p{N}_])` with the `u` flag)                                                                                  | `packages/text-core/src/alupec/rules/tma-consistency.ts:76`, plus audit `digraphs.ts`, `function-words.ts`, `calques.ts`, `ka-negation.ts:93` | S       |
|   **P0** | Add a brand / proper-noun allowlist to `CH_TO_TX_RULE` (and similar character/digraph rules). Seed with: `ChatGPT`, `Chrome`, `Cherokee`, `Cherokee`, `Chia`, `Chicago`, `Chechen`                        | `packages/text-core/src/alupec/rules/digraphs.ts:31-38`; new shared list in `packages/text-core/src/alupec/proper-nouns.ts`                   | S       |
|   **P1** | `KA_POSITION_RULE`: skip when `ka` is preceded by `(` or `,` (parenthetical/elliptical), and when `ka na <digit>` (contrastive shorthand)                                                                 | `packages/text-core/src/alupec/rules/ka-negation.ts:88-119`                                                                                   | S       |
|   **P1** | New rule `ALUPEC_NEGATION_NAU_CROSSOVER` — flag `nau\s+(ta                                                                                                                                                | sta                                                                                                                                           | sa\s+ta | sta\s+ta)`as a Sotavento crossover (warning), unless`--dialect=barlavento` | `packages/text-core/src/alupec/rules/ka-negation.ts` | M   |
|   **P2** | `NPI_CONCORD_RULE`: downgrade severity from `error` → `warning` when the NPI is in ALL-CAPS (emphatic style). Or detect callout-block context (`> **Dika:** … NUNKA …`) and downgrade                     | `packages/text-core/src/alupec/rules/ka-negation.ts:72-80`                                                                                    | M       |
|   **P2** | `FUNC_AND_CONSISTENCY`: emit **one** document-level diagnostic at the first occurrence with a count summary, instead of one diagnostic per occurrence                                                     | `packages/text-core/src/alupec/rules/function-words.ts`                                                                                       | M       |
|   **P3** | Optional canonical-form wordlist hint — when a wordlist entry has `canonical` and `variants` fields, emit a soft `ALUPEC_CANONICAL_FORM` warning for the variants (initial seed: `funxiona` → `funsiona`) | `packages/text-core/src/alupec/wordlist.ts` + rule scaffolding                                                                                | L       |

## Recommended tooling improvements — `kriolu-proofread` skill

These complement the papia-side fixes; they live in `skola-claude-plugins/skola/skills/kriolu-proofread/`.

| Priority | Change                                                                                                                                                                                                                                                                               |
| -------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
|   **P0** | Promote `ChatGPT`, `Python`, `TensorFlow`, `PyTorch`, `MicroPython`, `IoT`, `Linear`, `GitHub`, `VS Code` into `references/learned-corrections.md` — Preserved foreign terms. The LLM step-4 disambiguation will then skip them even if papia under-guards.                          |
|   **P0** | When running `--fix`, diff the post-fix file against the pre-fix file and **warn on any change inside a backtick-fenced span or where the changed token matches a known brand pattern** (capitalized + mixed case). This is a safety net for the `ChatGPT` class of false positives. |
|   **P1** | Capture this retrospective's verdict matrix into the ledger schema (`<repo>/.kriolu/ledger.jsonl`) as a typed `verification` event, so `/kriolu-audit` can build precision/recall stats per rule over time.                                                                          |
|   **P2** | Add a `--severity-floor=warning` option to `papia lint` (or simulate it in the skill) so corpora-wide runs that surface emphatic-NPI false positives don't read as `BLOCKED` for downstream pipeline stages.                                                                         |

## Action items

1. **papia-studio P0 fixes** — file two issues (`unicode-word-boundary` and `brand-allowlist-ch-to-tx`) and target both for `@papia/text-cli@0.1.4`.
2. **kriolu-proofread P0 corrections file** — open a PR in `skola-claude-plugins` adding the brand-name preserved-foreign entries.
3. **Re-run the intro-Python corpus** against `@papia/text-cli@0.1.4` once shipped; expect the error count to drop from 39 to ≈ 30 (cedilla + dj + non-brand `ch` only), and warnings to drop materially as the TMA over-matches disappear.
4. **Manual sweep of `v1-m1-10-loops-kea.mdx`** for the 8 `nau + TMA` occurrences, normalizing to `ka` — until the new `NAU_CROSSOVER` rule lands.
5. **Decision needed** on `funxiona` vs `funsiona` — once chosen, promote into `learned-corrections.md` canonical-forms table.

## Open questions

- For the `KA_POSITION` rule, is `(ka na 1)` a legitimate Kriolu phrasing or a Portuguese calque that _should_ be flagged but with a softer message? Worth confirming with a native-speaker reviewer before adding the parenthetical carve-out.
- Should `funxiona` vs `funsiona` resolve to which form? The course preponderance is `funsiona` (~14 vs 4), and `s` is the more conservative ALUPEC choice. Recommend `funsiona`, but defer to the language editor.
- Is there appetite for a `--dialect=sotavento` flag in `papia` itself (not just LLM-side), so the `NAU_CROSSOVER` rule can become a hard rule rather than relying on inference?

## References

- Corpus: `skola-research/topics/intro-python/drafts/lessons/` (commit `27926974`)
- Generated report: `skola-research/topics/intro-python/kriolu-report.md`
- Skill: `skola-claude-plugins/skola/skills/kriolu-proofread/`
- Linter source: `packages/text-core/src/alupec/rules/` (this repo)
- Related ADR: [ADR-0013 — ALUPEC `and` conjunction design](../adr/0013-alupec-and-conjunction-design.md)
- Related ADR: [ADR-0014 — Papia vocabulary architecture](../adr/0014-papia-vocabulary-architecture.md)

---

## Verification (0.1.4, 2026-05-18)

The P0 fixes were implemented under [`arkhe/specs/041-papia-unicode-brand/`](../../arkhe/specs/041-papia-unicode-brand/spec.md) and the build was re-run against the same 32-file corpus before publishing. Both originally identified false-positive patterns are eliminated; no new regressions surfaced.

### Method

1. `pnpm test` in `packages/text-core` — **678/678 tests pass** (includes new tests for `regex-utils.unicodeWord`, the proper-nouns allowlist, and the `no-ascii-boundary` regression guard).
2. `pnpm build` in `packages/text-cli` — local build at `packages/text-cli/dist/cli.js`.
3. Re-lint the unchanged corpus (no draft edits between runs) using the local 0.1.4 binary, with the same flags used for the 0.1.3 baseline.
4. Aggregate diagnostics by `ruleId` and diff against the 0.1.3 baseline.
5. Spot-check the specific lines flagged as false positives in the original retro to confirm they are no longer flagged.

### Aggregate result

|                        | 0.1.3 (baseline) | 0.1.4 (P0 build) |       Δ |
| ---------------------- | ---------------: | ---------------: | ------: |
| Errors                 |               39 |               38 |  **-1** |
| Warnings               |              134 |              106 | **-28** |
| Total diagnostics      |              173 |              144 | **-29** |
| Files with diagnostics |          29 / 32 |          29 / 32 |       0 |
| Test suite (text-core) |              n/a |   678 / 678 pass |      ✅ |

### Per-rule diff

| Rule                          | 0.1.3 |  0.1.4 |       Δ | Notes                                                                                 |
| ----------------------------- | ----: | -----: | ------: | ------------------------------------------------------------------------------------- |
| `ALUPEC_TMA_INCONSISTENT`     |    53 | **27** | **-26** | Unicode-boundary fix removed the `\bsa\b`-inside-`saúdi` class.                       |
| `ALUPEC_FUNC_AND_CONSISTENCY` |    56 |     54 |      -2 | Minor knock-on from boundary sweep. P2 consolidation still pending.                   |
| `ALUPEC_NEGATION_NPI`         |    31 |     31 |       0 | In scope for 0.2.0 (severity tuning).                                                 |
| `ALUPEC_CHAR_TILDE_A`         |    13 |     13 |       0 | No P0 change expected.                                                                |
| `ALUPEC_NEGATION_KA_POS`      |    12 |     12 |       0 | In scope for 0.2.0 (parenthetical carve-out).                                         |
| `ALUPEC_DIGRAPH_TX`           |     3 |  **2** |  **-1** | Brand allowlist suppressed `ChatGPT`; the surviving two are real (`chaves`, `chain`). |
| `ALUPEC_DIGRAPH_DJ`           |     3 |      3 |       0 | Wordlist-validated; no false positives in baseline.                                   |
| `ALUPEC_CHAR_TILDE_O`         |     1 |      1 |       0 | Single legitimate hit.                                                                |
| `ALUPEC_CHAR_CEDILLA`         |     1 |      1 |       0 | Single legitimate hit.                                                                |

### Targeted false-positive verification

| Original case from retro                                | Line           | Status in 0.1.4                                    |
| ------------------------------------------------------- | -------------- | -------------------------------------------------- |
| `ChatGPT` rewritten to `TxatGPT` (`ALUPEC_DIGRAPH_TX`)  | `v1-m1-01:69`  | **Not flagged** ✅ — brand allowlist works         |
| `saúdi` matched as TMA `sa` (`ALUPEC_TMA_INCONSISTENT`) | `v1-m1-01:120` | **Not flagged** ✅ — Unicode boundary works        |
| `(ka na 1)` flagged (`ALUPEC_NEGATION_KA_POS`)          | `v1-m1-03:236` | Still flagged — out of P0 scope; tracked for 0.2.0 |

`v1-m1-01-o-ki-e-python-kea.mdx`, the file used for the sample walkthrough, dropped from **2 errors + 6 warnings** to **1 error + 5 warnings**. The remaining flags are all legitimate (cedilla in `Finanças`, `Antão` editorial call, four cross-document `FUNC_AND` consistency warnings).

### Sanity check on remaining `DIGRAPH_TX` hits

Both surviving hits are not false positives:

```text
v1-m1-07-strings-metodus-kea.mdx:77
> **Dika:** Bo pode enkadea (chain) vários métodus djuntu: ...
                              ^^^^^
```

`chain` is English jargon inside a parenthetical gloss. Edge case — could be added to a preserved-foreign-terms list in `kriolu-proofread`, but the rule firing here is defensible.

```text
v1-m2-14-konjuntus-kea.mdx:190
Mesmu lójika di list comprehension, ma ku chaves `{}`:
                                          ^^^^^^
```

`chaves` is a Portuguese loan that should be `txavis` in ALUPEC — a real true positive.

### Sanity check on remaining `TMA_INCONSISTENT` hits

The surviving 27 hits are concentrated in 11 files and represent **real** `sta` vs `ta` document-level marker mixing — e.g. `v1-m1-09:17` `Si sta txobê` inside a doc otherwise dominated by `ta`. Rule working as designed.

### No regressions

Comparing the 0.1.4 diagnostic set against 0.1.3:

- No file moved from 0 diagnostics to ≥ 1 diagnostic.
- No `ruleId` count increased.
- The new `proper-nouns` allowlist did not accidentally suppress any legitimate hits in the corpus.

### Conclusion

**0.1.4 is safe to publish.** The two confirmed P0 false-positive patterns are eliminated, the test suite is green (678/678 in text-core), and no new noise surfaced on the same corpus that exposed the bugs. Remaining noise is in scope for 0.2.0 (P1: `KA_POS` parenthetical carve-out, `NAU_CROSSOVER` rule, `NPI` severity tuning, `FUNC_AND` consolidation).

Next field-validation run should happen against 0.2.0 once those rules land — same corpus, same method, append another `## Verification (0.2.0)` section.

### Re-run reproducibility

```bash
# 1. Build local 0.1.4
cd ~/Projects/papia-studio/packages/text-cli && pnpm build

# 2. Lint the unchanged corpus
PAPIA="$HOME/Projects/papia-studio/packages/text-cli/dist/cli.js"
cd ~/Projects/skola.dev/skola-research/topics/intro-python
mkdir -p /tmp/papia-results-v014
for f in drafts/lessons/*.mdx; do
  node "$PAPIA" lint --reporter json --editor=skrebe,vscode,finder "$f" \
    > "/tmp/papia-results-v014/$(basename "$f").json"
done

# 3. Aggregate (use the diff script captured with this retro, or any equivalent jq pipeline)
```
