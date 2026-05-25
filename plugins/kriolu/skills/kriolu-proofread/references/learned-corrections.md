# Learned Corrections

Curated, human-approved knowledge distilled from the audit ledger (`.kriolu/ledger.jsonl` in skola-research). This file is the **Tier 2 knowledge base** of the kriolu-proofread learning loop — raw events live with the content; the patterns proven to be canonical land here so the LLM disambiguation pass can act on them.

**This file is hand-maintained.** It only grows through reviewed diffs proposed by the `kriolu-audit` skill. Never edit during a proofreading pass.

---

## Canonical forms

Word-level decisions where there is one canonical Kriolu spelling and other observed forms must be normalized to it. The LLM step-4 disambiguation pass treats these as auto-fixable when papia leaves them as residual warnings or when no papia rule covers them.

| Canonical  | Reject | First seen | Evidence (ledger run-ids) | Notes                                          |
| ---------- | ------ | ---------- | ------------------------- | ---------------------------------------------- |
| _none yet_ |        |            |                           | First entry will come from a kriolu-audit run. |

Example future entry (do not commit until audit promotes it):

> | `funsan` | `funsun` | 2026-05-16 | `run-aa01,run-aa02,run-aa03` | Cross-file fix applied in skola-research@aa016083 |

---

## Preserved foreign terms

Words from English or Portuguese that are deliberately kept in their source orthography in Kriolu text (proper nouns, technical terms, code-block context). The LLM pass MUST NOT propose Kriolu spellings for these, and they should not surface as ALUPEC warnings on repeat occurrences.

| Term          | Source  | Context                                   | Evidence                                |
| ------------- | ------- | ----------------------------------------- | --------------------------------------- |
| `ChatGPT`     | English | OpenAI product name; never transliterated | intro-python 2026-05 retro              |
| `Chrome`      | English | Browser; never transliterated             | intro-python 2026-05 retro (preemptive) |
| `Python`      | English | Programming language name                 | intro-python 2026-05 retro              |
| `MicroPython` | English | Python variant for microcontrollers       | intro-python 2026-05 retro              |
| `TensorFlow`  | English | Google ML framework                       | intro-python 2026-05 retro              |
| `PyTorch`     | English | Meta ML framework                         | intro-python 2026-05 retro              |
| `IoT`         | English | Initialism: Internet of Things            | intro-python 2026-05 retro              |
| `Linear`      | English | Project-tracking SaaS brand               | intro-python 2026-05 retro              |
| `GitHub`      | English | Microsoft code-hosting brand              | intro-python 2026-05 retro              |
| `VS Code`     | English | Microsoft editor brand (note the space)   | intro-python 2026-05 retro              |

Note on overlap with papia: papia ≥ 0.2.0 ships an in-linter brand allowlist for `ch`-prefix tokens (`ChatGPT`, `Chrome`, `Cherokee`, `Chia`, `Chicago`, `Chechen`) used by `CH_TO_TX_RULE`, plus a `(english-gloss)` parenthetical carve-out for tokens like `(chain)` and `(cache)`. The entries above are the **LLM-side defense in depth**: they prevent the disambiguation pass from proposing Kriolu spellings for these technical/brand terms even when papia's allowlist does not (or cannot) cover them.

Example future entry (do not commit until audit promotes it):

> | `changelog` | English | Technical term in code/release contexts | Multiple drafts |

---

## Disambiguation overrides

Context-specific guidance discovered when the LLM pass got it wrong (or hesitated where it shouldn't have). These extend the rules in `common-errors.md` with situation-specific carveouts learned from real corrections.

| Rule       | Context override | Action | Evidence                                       |
| ---------- | ---------------- | ------ | ---------------------------------------------- |
| _none yet_ |                  |        | First entry will come from a kriolu-audit run. |

Example future entry (do not commit until audit promotes it):

> | `CALQUE_MAS` | Inside fenced code-block prose annotating Python syntax | Leave as-is — it's part of an English example, not Kriolu prose | 3 false positives in intro-python drafts |

---

## How to apply this file

The kriolu-proofread skill's **step 4 (LLM disambiguation)** loads this file alongside `common-errors.md`:

1. For each residual papia warning in step 3, check **Canonical forms** for an exact match — if found, apply via Edit and log `verdict: llm_fixed` with `reason: learned-correction:<canonical-form>`.
2. For each text token, check **Preserved foreign terms** — if it appears, skip any "translate to Kriolu" proposal and log `verdict: skipped` with `reason: learned-correction:preserved-foreign`.
3. For ambiguous cases, check **Disambiguation overrides** before falling through to the `common-errors.md` defaults.

Entries in this file take precedence over `common-errors.md` defaults because they represent real corrections that survived human review.

---

## How entries get here

1. The PostToolUse hook (`hooks/scripts/append_ledger.py`) appends every proofread finding to `<repo>/.kriolu/ledger.jsonl`.
2. Running `/kriolu-audit` analyzes the ledger and proposes diffs against this file under `proposed-diffs/`.
3. Human review the diff — it cites the run-ids so the source events are traceable.
4. `git apply proposed-diffs/learned-corrections-NNN.diff` and commit.

The file is intentionally kept small and high-signal. If an entry stops paying for itself (no occurrences across N audits), the audit skill proposes a removal diff.
