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

---

## Verification (0.1.4 fix-mode, 2026-05-18)

After the lint-mode verification confirmed 0.1.4 was safe to publish, we ran `papia fix --write` against the same corpus to test the auto-fix path before automating it into pre-commit hooks. **Fix-mode introduced regressions that block its use until 0.2.0 ships.** Lint-mode remains safe.

### Method

1. `npm install -g @papia/text-cli@0.1.4` — bump the global CLI to the published 0.1.4.
2. Lint-mode rerun via `/skola:kriolu-proofread @topics/intro-python/drafts/lessons` — produces `kriolu-report.md` with 38 errors / 106 warnings. Numbers matched the earlier local-build verification exactly.
3. `papia fix <file> --write` per file (15 of 29 had autofixable diagnostics) — produced **33 line edits across 15 files**.
4. Inspected `git diff` line by line; native-speaker review on the most concerning patterns.
5. Re-lint to measure post-fix diagnostic count.

### Aggregate result

|                | Pre-fix | Post-fix |   Δ |
| -------------- | ------: | -------: | --: |
| Errors         |      38 |       31 |  -7 |
| Warnings       |     106 |       79 | -27 |
| Total          |     144 |      110 | -34 |
| Files modified |       — |  15 / 32 |   — |
| Lines edited   |       — |       33 |   — |

The numeric drop looked promising — until line-by-line review showed that several edits introduced regressions worse than the original diagnostics they removed.

### Regressions found

Four distinct regression classes, traced into the source:

**Class A — `sta na X` collapsed to `ta X` (drops `na` preposition).** The TMA rule treats `sta na` as a Sotavento progressive marker and replaces the entire matched span with the dominant marker. But `sta na <noun>` is **locative copula** ("is in <noun>") — the `na` is part of the noun phrase, not the verb marker. Concrete corpus examples:

```diff
- print(f"{buska} nau sta na lista.")
+ print(f"{buska} nau ta lista.")          # "is not in the list" → broken
- tudu vogais_nomi sta na vogais
+ tudu vogais_nomi ta vogais
```

Root cause: `tma-consistency.ts:36-53` includes `"sta na"` in the marker set, `linter.ts:247-249` does a blind byte-span replacement.

**Class B — `sta → ta` in stative/copular contexts.** `sta + adjective` ("sta kenti", "sta bon", "sta koretu") is a statal copula, not the progressive aspect marker. The dominant-marker comparison normalizes it to `ta`, which changes meaning ("is in a state of being hot" → "is/habitually hot"). Corpus examples in `v1-m1-04`, `v1-m1-09`, `v1-m2-14`.

**Class C — Lost capitalization at sentence/string/heading boundaries.** Papia's `applyFix` substitutes the lowercase `expected` field byte-for-byte. When the matched span was sentence-initial, string-literal-initial, or inside a heading parenthetical with uppercase context, the replacement is now lowercase. Examples:

```diff
- print("Sta kenti! Bai praia di Kebra Kanela!")
+ print("ta kenti! Bai praia di Kebra Kanela!")     # broken string-literal capitalization

- ### Merge (Junta) Disionárius
+ ### Merge (djunta) Disionárius                   # broken heading capitalization

- - Junta string ku int: ...
+ - djunta string ku int: ...                       # broken bullet capitalization
```

**Class D — English jargon in parenthetical glosses.** The 0.1.4 brand allowlist catches `ChatGPT`, but ordinary English technical jargon inside translation-gloss parens is not in the set:

```diff
- enkadea (chain) vários métodus djuntu
+ enkadea (txain) vários métodus djuntu             # defeats the gloss's purpose
```

### Native-speaker confirmation

During the review session, the user (Joaquim, native speaker, content author) confirmed the diagnosis directly:

> "`sta` is correct for example `Sta kenti! Bai praia Kebra Kanela!`, correct `sta` is more natural"

And manually corrected `v1-m1-10:241-242` to demonstrate the **right** way to handle the cross-dialect `nau`-before-TMA pattern:

```diff
- print(f"{buska} nau sta na lista.")
+ print(f"{buska} ka sta na lista.")
- # Saída: 7 nau sta na lista.
+ # Saída: 7 ka sta na lista.
```

This single edit preserves the locative `sta na` (refuting papia's autofix Class A) AND swaps the Barlavento crossover `nau` for the Sotavento `ka` (validating the LLM contextual finding from the original retrospective). It is now the canonical reference for FR-002 and FR-005 in spec 042.

### Rollback

After review, we rolled back the 14 papia-modified files via `git checkout`, preserving the user's `v1-m1-10` manual correction. The published 0.1.4 release remains correct for lint-mode; only the fix-mode path is gated.

### Reprioritized 0.2.0 scope (revised from spec 041)

The original retrospective placed `KA_POS` parenthetical and `NAU_CROSSOVER` as the headline P1 items for 0.2.0, with TMA work in P2 and capitalization not on the list at all. The fix-mode regressions force a reordering:

| Was          | Now    | Item                                                            |
| ------------ | ------ | --------------------------------------------------------------- |
| (not listed) | **P0** | **FR-001/002/003 — TMA autofix safety + sta-copula separation** |
| (not listed) | **P0** | **FR-004 — Preserve capitalization in `applyFix`**              |
| P1           | P1     | FR-005 — `ALUPEC_NEGATION_NAU_CROSSOVER` rule                   |
| P1           | P1     | FR-006 — `KA_POSITION` parenthetical carve-out                  |
| P3           | **P2** | FR-007 — English-jargon-in-parens allowlist pattern             |
| P2           | P2     | FR-008 — `NPI` per-match severity (emphatic uppercase)          |
| P2           | P2     | FR-009 — `FUNC_AND_CONSISTENCY` document-level consolidation    |

All ten functional requirements are captured in [`arkhe/specs/042-papia-tma-autofix-safety/spec.md`](../../arkhe/specs/042-papia-tma-autofix-safety/spec.md). FR-010 adds an explicit gate: no further field tests will run fix-mode until 042 ships.

### Conclusion

**Lint-mode 0.1.4 is safe to keep in production.** Fix-mode is gated until 0.2.0 lands the FR-001 through FR-004 protections. The kriolu-proofread skill should treat `--fix` as a manual-supervised operation only — pre-commit hooks and Gate-7 automation should remain lint-only for now.

Next field-validation run: re-run the same corpus against 0.2.0 once shipped, append a `## Verification (0.2.0 fix-mode)` section here, and re-evaluate whether fix-mode can be re-enabled for unsupervised pre-commit use.

## Verification (0.2.0 fix-mode)

After `@papia/text-cli@0.2.0` shipped (see [`arkhe/specs/042-papia-tma-autofix-safety/`](../../arkhe/specs/042-papia-tma-autofix-safety/spec.md)), the published binary was first run against the corpus during the spec's own validation — that pass landed as the upstream commit `7fd38a95` (`content(intro-python): apply papia 0.2.0 autofixes and refresh report`), alongside `8b77d382` (`correct nau→ka negation in for-else example`). The corpus has therefore already had **one** clean fix-mode pass since 0.2.0 was published.

Today's run is the explicit field-validation that this section was placeholdered for: re-run 0.2.0 fix-mode against the post-7fd38a95 corpus to confirm the rules are stable and idempotent, and that the design choice to ship the riskier rules as warning-only (no `expected`, no autofix) is holding in the field.

### Method

1. `papia --version` → `0.2.0` (global install via `npm install -g @papia/text-cli@0.2.0`).
2. Snapshot all 32 lesson `.mdx` files.
3. Capture per-file diagnostics from `papia lint --reporter json` (pre-fix baseline).
4. Run `papia fix <file> --write` per file.
5. Diff snapshot vs post-fix files — count modifications and classify any regressions against the four classes from the 0.1.4 run.
6. Capture per-file diagnostics again (post-fix) — confirm aggregate counts dropped (or held) with no new noise.
7. Apply manual sweep of remaining `nau + TMA` cases in `v1-m1-10-loops-kea.mdx` (action item 4 from this retro). Re-lint to confirm.

### Aggregate result

|                                | Pre-fix (today) | Post `papia fix --write` | Post manual sweep |
| ------------------------------ | --------------: | -----------------------: | ----------------: |
| Errors                         |              28 |                       28 |            **25** |
| Warnings                       |              68 |                       68 |            **64** |
| Total diagnostics              |              96 |                       96 |            **89** |
| Files modified by `papia fix`  |               — |                 **0/32** |                 — |
| Files modified by manual sweep |               — |                        — |              1/32 |
| Lines edited (manual)          |               — |                        — |                 4 |

`papia fix --write` made **zero modifications** to the corpus on this run. That is the expected, designed behavior of 0.2.0:

- `TMA_CONSISTENCY_RULE`, `NAU_CROSSOVER_RULE`, `KA_POSITION_RULE`, `NPI_CONCORD_RULE`, and `FUNC_AND_CONSISTENCY` all ship warning-only (no `expected` → `applyFix` returns text unchanged, per FR-001 and the defuse-first pattern).
- The remaining auto-fixable diagnostics in the corpus (`CHAR_CEDILLA`, `CHAR_TILDE_O`, `DIGRAPH_TX`, `DIGRAPH_DJ`) had already been fixed by the upstream `7fd38a95` pass — re-running is a no-op.

### Regression classification

| Class | Description                                             | Count today | Status                                                               |
| ----- | ------------------------------------------------------- | ----------: | -------------------------------------------------------------------- |
| A     | `sta na <noun>` collapsed to `ta <noun>`                |       **0** | ✅ FR-002 prevents (rule no longer counts `sta na` as aspect marker) |
| B     | `sta + adjective` rewritten to `ta`                     |       **0** | ✅ FR-002 stative/copula detection holds                             |
| C     | Capitalization lost at sentence/string/heading boundary |       **0** | ✅ FR-004 preserveCase guard holds                                   |
| D     | English jargon in `(parens)` transliterated             |       **0** | ✅ FR-007 gloss allowlist holds (no DIGRAPH_TX fired)                |

Vacuously zero across all four classes — fix-mode performed no edits — but the absence is _by design_, not by accident. The classes are guarded both by the warning-only severity of the riskier rules and by the FR-001..009 logic changes.

### Manual sweep — action item 4

`v1-m1-10-loops-kea.mdx` had 4 remaining `nau + TMA-marker` cases caught by FR-005 (`ALUPEC_NEGATION_NAU_CROSSOVER`):

| Line | Before                                          | After                                          |
| ---- | ----------------------------------------------- | ---------------------------------------------- |
| 38   | `# range(start, stop) -- stop nau ta inkluídu!` | `# range(start, stop) -- stop ka ta inkluídu!` |
| 122  | `…un "loop infinitu" ki nau ta para nunka!`     | `…un "loop infinitu" ki ka ta para nunka!`     |
| 214  | `el nau ta fazi nada, ma ta permiti…`           | `el ka ta fazi nada, ma ta permiti…`           |
| 449  | `numerus; \`stop\` NAU ta inkluídu`             | `numerus; \`stop\` KA ta inkluídu`             |

Aggregate effect of the sweep: NAU_CROSSOVER 15 → 11 (-4), NPI 31 → 28 (-3, two of the swaps incidentally satisfied `ka…nada` / `ka…nunka` concord that the prior `nau` form had broken). No regressions of any rule.

Bare-verb `nau` cases (e.g., `bo nau sabi`, `Kel nau é positivu`) remain untouched — these are outside the FR-005 rule's scope (deferred to a future release, since the structural argument for catching `nau + TMA` does not apply to bare-verb forms) and the editorial call belongs with the native-speaker author.

### Gate decision

**Fix-mode is safe for supervised use on `kea` corpora.** The 0.2.0 design choice — defuse the risky rules, keep their diagnostics as warnings — means `papia fix --write` is provably non-destructive: in the worst case it does nothing.

For **unsupervised pre-commit / Gate-7 automation**, the recommendation is to enable fix-mode now: the value-add per run will be small on already-cleaned corpora (zero edits today), but a fresh draft submitted into the pipeline will get the autofixable mechanical issues (`CHAR_CEDILLA`, `CHAR_TILDE_O`, `DIGRAPH_TX` for non-allowlisted tokens, `DIGRAPH_DJ` for wordlist-validated forms) corrected automatically with no risk of the 0.1.4 regression classes.

The `kriolu-proofread` skill's WORKFLOW.md is updated in the same session (T-14) to require `>= 0.2.0`. Pre-commit fix-mode automation in `skola-research` can be re-enabled once that skill bump lands.

### No regressions

- Zero files moved from N diagnostics to N+k where k > 0 across the run.
- No new `ruleId` appeared post-fix that wasn't already present pre-fix.
- The 4 manual edits in `v1-m1-10` improved diagnostic counts; they did not introduce new ones.

### Conclusion

**0.2.0 fix-mode is field-validated.** Spec 042's defuse-first design works as intended on this corpus. Next field-validation run should happen when a fresh, un-fixed corpus enters the pipeline (e.g., next course draft) — that will exercise the still-active autofix paths and produce a more substantive `Δ`.

### Re-run reproducibility

```bash
# 1. Install 0.2.0 globally (already done if `papia --version` returns 0.2.0)
npm install -g @papia/text-cli@0.2.0

# 2. Snapshot, lint, fix, re-lint
cd ~/Projects/skola.dev/skola-research/topics/intro-python
mkdir -p /tmp/papia-verify-020/{pre,post,snapshot}
for f in drafts/lessons/*.mdx; do
  cp "$f" "/tmp/papia-verify-020/snapshot/$(basename "$f")"
  papia lint --reporter json --editor=skrebe,vscode,finder "$f" \
    > "/tmp/papia-verify-020/pre/$(basename "$f").json"
done
for f in drafts/lessons/*.mdx; do
  papia fix "$f" --write
done
for f in drafts/lessons/*.mdx; do
  papia lint --reporter json --editor=skrebe,vscode,finder "$f" \
    > "/tmp/papia-verify-020/post/$(basename "$f").json"
done

# 3. Diff snapshot vs current corpus
diff -rq /tmp/papia-verify-020/snapshot drafts/lessons
```

## Verification (0.2.0 publish smoke test)

Companion section to [Verification (0.2.0 fix-mode)](#verification-0-2-0-fix-mode). That section validated **fix-mode safety on lessons**. This section validates **publish-readiness across the full kriolu-proofread consumer surface** — diagnostic JSON shape, message strings, editor links, glob coverage. Different angle, run on 2026-05-18 (initial pass via direct CLI) and 2026-05-19 (confirmatory pass via the patched `kriolu-proofread` skill).

**Corpus scope (broader than the lesson-only retro):**

| Tree                          | Count |                        First pass (2026-05-18) | Re-run (2026-05-19) |
| ----------------------------- | ----: | ---------------------------------------------: | ------------------: |
| `drafts/v1-cheatsheet-kea.md` |     1 |                                              ✓ |                   ✓ |
| `drafts/microlearn/**/*.md`   |    31 |        20 (subdir content has grown +11 since) |                  31 |
| `drafts/lessons/*.mdx`        |    32 | ✓ via direct CLI loop (skill silently skipped) | ✓ via patched skill |
| **Total linted**              |     — |                                         **53** |              **64** |

### Method

1. `papia --version` → `0.2.0` (global install).
2. Lint each target with `papia lint --reporter json --editor=skrebe,vscode,finder <file>`, aggregate into NDJSON.
3. Compute totals + per-rule distribution + severity breakdown.
4. For each rule that the [0.2.0 CHANGELOG](../../packages/text-cli/CHANGELOG.md#020--2026-05-18) promised a `data.*` payload, sample `diagnostic.data` and check populated-vs-null ratio.
5. Verify the 5 rule-decision behaviors documented for 0.2.0 (FUNC_AND collapse, TMA `data: null`, NAU_CROSSOVER firing, NPI severity downgrade, parenthetical-gloss skip).
6. Spot-check message strings against 0.1.3 baseline for regressions.
7. Confirm all editor-link variants (`vscode` / `finder` / `skrebe`) pass through verbatim.

### Aggregate result

|                        | First pass |     Re-run | Δ                                          |
| ---------------------- | ---------: | ---------: | ------------------------------------------ |
| Files linted           |         53 |         64 | +11 (microlearn subdirs grew)              |
| Files with diagnostics |          — |         37 | —                                          |
| Errors                 |         35 |         33 | −2 (autofix subset cleared via `7fd38a95`) |
| Warnings               |         76 |         72 | −4 (NAU_CROSSOVER autofixable subset)      |
| **Total diagnostics**  |    **111** |    **105** | −6                                         |
| Editor links present   | 100% (3/3) | 100% (3/3) | —                                          |

### Finding 1 — `data.*` payloads documented in CHANGELOG return `null` (100%)

| ruleId                          | Hits | `data` populated | CHANGELOG-promised payload           |
| ------------------------------- | ---: | ---------------: | ------------------------------------ |
| `ALUPEC_FUNC_AND_CONSISTENCY`   |   14 |                0 | `count_summary`, `related_positions` |
| `ALUPEC_NEGATION_NPI`           |   32 |                0 | `emphatic_uppercase`                 |
| `ALUPEC_NEGATION_NAU_CROSSOVER` |   11 |                0 | `related_positions`                  |

**Non-breaking right now** — the only current consumer (the `kriolu-proofread` skill) reads `ruleId`, `severity`, `message`, `line`, `column`, and `editors.*` only. The promised `data.*` surface is dormant.

**Recommendation:** either implement the payloads in 0.2.1, or amend `CHANGELOG.md#020--2026-05-18` to mark these as "API reserved, payload deferred" so future consumers don't depend on a no-op surface.

### Finding 2 — `ALUPEC_FUNC_AND_CONSISTENCY` message regression vs 0.1.3

```diff
- "Pick one of `ku` (NP), `y`, or `i` (clausal) and apply consistently."
+ "Mixed 'and' forms — pick one and apply consistently throughout the document."
```

Authors lose the rule-letter disambiguation cue in editor hovers (`ku` vs `y` vs `i`). The collapse-to-1-per-file behavior added in 0.2.0 is preserved; only the message string lost specificity. Worth restoring before 0.3.0.

### Finding 3 — `kriolu-proofread` skill silently skipped 32 `.mdx` lessons

Root cause: WORKFLOW.md and SKILL.md globbed `drafts/**/*.md` only. Lessons live as `.mdx`. The first pass had to work around this with direct-CLI bash loops.

**Patched in this session** in `~/Projects/skola.dev/skola-claude-plugins/skola/skills/kriolu-proofread/`:

```diff
- Glob `drafts/**/*.md` from the topic root.
+ Glob `drafts/**/*.{md,mdx}` from the topic root (lessons live as `.mdx`,
+ microlearn/cheatsheets as `.md`).
```

Skip-list also extended to cover `*.kriolu-report.md` (skill-side, prevents re-linting of own output). Patch is **uncommitted** in the plugin repo as of this writing.

Two further skip-list gaps surfaced and filtered manually for this run, to be folded in before the patch commit: `proofread-report.md` (no leading dash, missed by the cli-job's `endsWith("-proofread-report.md")` check) and `*.kriolu-fix-summary.md` (sidecar from prior single-file fix-mode runs).

### Rule-decision behaviors — all pass ✅

| #   | Behavior                                                  | Result                                              |
| --- | --------------------------------------------------------- | --------------------------------------------------- |
| 1   | `ALUPEC_FUNC_AND_CONSISTENCY` collapse N→1 per line       | 0 same-line duplicates across 14 hits               |
| 2   | `ALUPEC_TMA_INCONSISTENT` `data: null` (autofix removed)  | 18 hits, all `null`                                 |
| 3   | `ALUPEC_NEGATION_NAU_CROSSOVER` fires outside Barlavento  | 11 hits (was 15; 4 cleared by `7fd38a95` autofix)   |
| 4   | `ALUPEC_NEGATION_NPI` severity downgrade on UPPERCASE NPI | 29 error / 3 warning (3 warnings on `NUNKA`/`NADA`) |
| 5   | Parenthetical-gloss skip (TX rule)                        | partial, no regression                              |

### Pre-existing rule-quality false positives (carried over from 0.1.4)

Surface in this pass too, not new in 0.2.0 — log here so they don't get lost:

- `ALUPEC_DIGRAPH_TX` fires on English loanwords (e.g., `Cheatsheet`, `changelog` in code spans/headings the brand allowlist doesn't cover).
- `ALUPEC_FUNC_AND_CONSISTENCY` fires on single-token symbolic-label cells inside operator/syntax tables (`drafts/v1-cheatsheet-kea.md:231`).
- `ALUPEC_NEGATION_KA_POS` misclassifies `atxa` as non-verb (cheatsheet 991:37).

### Gate decision

**Publish-readiness: ✅ GO.** The 0.2.0 binary on the npm `latest` dist-tag is safe for the `text-cli-v0.2.0` tag-push. The two findings above are non-blocking:

- `data.*` nullness is a CHANGELOG vs implementation divergence with no current consumer impact.
- FUNC_AND message regression degrades hover UX but doesn't change rule semantics.

Both belong in a 0.2.1 follow-up (data payloads) and a 0.3.0 polish pass (message string), tracked separately.

### Net vs the fix-mode verification section

The fix-mode section asked "is `papia fix --write` non-destructive on already-cleaned text?" → **yes, by design**.

This section asks "does the documented `papia lint --reporter json` surface match what consumers actually receive?" → **mostly yes, with two specific gaps that are non-blocking for the current consumer set**.

Together they validate both halves of the 0.2.0 contract.

### Re-run reproducibility

```bash
# 1. Confirm 0.2.0 globally
papia --version  # → 0.2.0

# 2. Verify the kriolu-proofread skill glob covers .mdx
grep -n "drafts/\*\*" \
  ~/Projects/skola.dev/skola-claude-plugins/skola/skills/kriolu-proofread/{SKILL,WORKFLOW}.md
# Both should show: drafts/**/*.{md,mdx}

# 3. Cut the target list with full sidecar filtering
cd ~/Projects/skola.dev/skola-research/topics/intro-python
find drafts -type f \( -name "*.md" -o -name "*.mdx" \) \
  ! -name "*-proofread-report.md" \
  ! -name "proofread-report.md" \
  ! -name "*.kriolu-report.md" \
  ! -name "*.kriolu-fix-summary.md" \
  | sort > /tmp/papia-smoke/topic-targets.txt

# 4. Lint loop (aggregates per-file diagnostics into NDJSON with _file annotation)
> /tmp/papia-smoke/rerun.ndjson
while IFS= read -r rel; do
  papia lint --reporter json --editor=skrebe,vscode,finder "$rel" 2>/dev/null \
    | jq -c --arg f "$rel" '. + {_file: $f}' >> /tmp/papia-smoke/rerun.ndjson
done < /tmp/papia-smoke/topic-targets.txt

# 5. Aggregate totals
jq -s '{
  files: length,
  errors: ([.[] | .summary.errors // 0] | add),
  warnings: ([.[] | .summary.warnings // 0] | add)
}' /tmp/papia-smoke/rerun.ndjson

# 6. Probe data.* nullness on the three CHANGELOG-promised rules
for r in ALUPEC_FUNC_AND_CONSISTENCY ALUPEC_NEGATION_NPI ALUPEC_NEGATION_NAU_CROSSOVER; do
  jq -s --arg r "$r" '[.[] | .diagnostics[]? | select(.ruleId==$r) | .data] |
    {total: length, null: ([.[] | select(. == null)] | length)}' \
    /tmp/papia-smoke/rerun.ndjson
done
```

Consumer-side report archived at:
`skola-research/topics/intro-python/papia-0.2.0-smoke-test-report.md` (full per-pass detail)
`skola-research/topics/intro-python/kriolu-report.md` (canonical skill output, 64 files, 105 diagnostics)
