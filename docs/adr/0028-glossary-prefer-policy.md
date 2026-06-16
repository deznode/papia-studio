# ADR-0028: Add a Kriolu→Kriolu `prefer` glossary policy

**Date:** 2026-06-15
**Status:** Accepted (2026-06-15 — spec 056 `prefer` policy merged to `main` via PR [#146](https://github.com/deznode/papia-studio/pull/146), `3d41a5c`)
**Deciders:** Joaquim Costa
**Amends/Extends:** ADR-0025 (consolidate vocabulary files — establishes `papia.glossary.json` as the normative-vocabulary file)
**Related ADRs:** ADR-0021 (glossary/dictionary integration contracts; prompt-cache invariance), ADR-0022 (monolingual proofread mode), ADR-0025, ADR-0026 (entry-modal consolidation)
**Related:** `docs/skrebe/30-research/editor-unification-exploration-2026-06-15.md` (Thread 2 decision), `arkhe/specs/056-prefer-glossary-policy/`

## Context

`GlossaryEntry.policy` has three values:

| Policy   | Keyed on           | Matches against     | Works in monolingual?   |
| -------- | ------------------ | ------------------- | ----------------------- |
| `must`   | `source` (English) | the **source** text | **No** — no source text |
| `should` | `source` (English) | the **source** text | **No** — no source text |
| `avoid`  | `targets` (Kriolu) | the **target** text | Yes (but negative-only) |

In **monolingual proofread mode** (ADR-0022) there is no source text, so `must`/`should`
entries never fire — a proofreader's glossary is mostly dead weight. `avoid` is Kriolu-keyed
and works, but is negative-only: it can say "stop using `y`" but cannot say "…prefer `ku`
instead." It has no replacement slot.

Crucially, **only the glossary reaches both the linter and the LLM prompt** (translate +
proofread). ALUPEC consistency rules (e.g. `AND_CONSISTENCY_RULE`, spec-038) do Kriolu→Kriolu
"prefer the majority form," but they are linter-only and frequency-driven — the LLM keeps
proposing the disfavored form forever. To close the loop at the source (steer both the human's
linter view _and_ the AI's proposals), a normative Kriolu→Kriolu preference must live in the
glossary.

## Decision

**Add a fourth glossary policy, `prefer`** — a Kriolu→Kriolu normative preference. `source` is a
**disfavored Kriolu form** (flagged), `targets[0]` is the **preferred Kriolu replacement**
(suggested + auto-fixed). This reframes the glossary's identity, extending ADR-0025: from an
"English→Kriolu translation map" to a **normative vocabulary/style store** that governs both
_producing_ (translate) and _polishing_ (proofread) Kriolu, in both modes.

### How `prefer` behaves

- **Linter:** matches `source` against the **Kriolu/target** text (a third dispatch branch
  alongside `avoid`'s target-match and `must`/`should`'s source-match), severity `warning`,
  suggests `targets[0]`. Mode-agnostic by construction (never reads source text). Uses Unicode
  word boundaries (`unicodeWord`), not JS `\b`.
- **Autofix:** carries `data.found` + `data.expected` so the existing `applyFix` / `papia fix`
  pipeline replaces the disfavored span with `targets[0]`. (Autofix included in MVP per the
  spec-056 decision; `prefer` is a user-decided preference, so an auto-rewrite is defensible.)
- **Prompt:** serialized into translate **and** proofread prompts as a "PREFER X over Y" line;
  empty `prefer` set → byte-identical prompt (ADR-0021 invariance preserved on the user-prompt
  XML envelope; the system-prompt category clause is a documented, acceptable cache-bust).
- **UI:** authored in `GlossaryEntryModal` with per-policy field relabeling (both fields Kriolu:
  "Disfavored form" → "Preferred form") and a `--primary`-tinted `PREFER` chip.

### Schema versioning — keep `version: "1.0"`, widen the enum (no bump)

Adding `"prefer"` to `glossaryPolicySchema` is **additive**. The `papia.glossary.json` `version`
field gates **structural** breaks (new/removed/changed fields), not enum growth. We therefore do
**not** bump to `1.1`. Consequences:

- New `prefer` entries serialize into a `version: "1.0"` file.
- An older `@papia/text-cli` / `vscode-papia` with the pre-056 schema rejects `prefer` as an
  unknown policy and **degrades gracefully** (drops the glossary, logs a schema error) — never
  corrupts. This is acceptable because `prefer` entries can only be authored by an updated
  Skrebe.
- The "1.1" bump is reserved for a genuine structural change. (Spec 056 Fork 1.)

### Token-collision ownership — `prefer` wins over the frequency rule

A `prefer "y"→"ku"` entry overlaps the tokens (`y`/`i`/`e`) governed by the frequency-driven
`AND_CONSISTENCY_RULE` / `AND_NP_NUDGE_RULE`. Per the spec-046 RULE*OWNED_TOKENS principle, an
**explicit user decision outranks a majority-vote heuristic**: a `prefer` entry on a token
suppresses the frequency rule on that token. Implemented as a **post-filter at annotation
aggregation** (drop the ALUPEC finding when a `GLOSSARY_PREFER*\*` annotation covers the same
span) — the only seam that works uniformly across all lint consumers, since the editor does not
pass the glossary into the ALUPEC linter path. (Spec 056 Fork 2.)

## Alternatives considered

- **Bump schema to v1.1** (Fork 1, rejected): touches every reader's `z.literal` validator and
  all version-asserting tests for a change that is not structurally breaking. Saved for a real
  structural change.
- **A new `policy: "prefer"` field vs. overloading existing fields** (rejected the former):
  reusing `source`/`targets[0]` is the smallest delta and the linter already dispatches per
  policy on which text stream to match. The UI contains the overload by relabeling fields per
  policy so the curator never sees a bare `source` box.
- **Thread prefer-tokens into `RuleContext`** so rules self-skip (Fork 2 Seam A, rejected):
  cleaner conceptually but requires a `text-core` public-surface change and a `useAnnotations`
  refactor, and still cannot suppress in the editor without plumbing the glossary into the
  ALUPEC path.
- **Defer collision handling** (Fork 2 Seam C, rejected): produces noisy duplicate findings (and
  possibly duplicate fixes) on exactly the tokens most likely to receive a `prefer` entry.
- **Keep the preference in config / consistency-rules instead of the glossary** (rejected):
  config + frequency-rules + glossary is the "records that don't talk" problem tripled; only the
  glossary reaches both the linter and the LLM.

## Consequences

**Positive**

- The glossary becomes useful in monolingual mode (`avoid` + `prefer` both match Kriolu text).
- One normative record governs both translate and proofread; the AI stops re-proposing rejected forms.
- Lays the hook for the later feedback loop (research-doc Step 3), which becomes the _automatic_
  writer into the same `prefer` policy — no new store needed.

**Negative / costs**

- `prefer` entries in a `1.0` file are rejected by pre-056 readers (graceful degradation, documented above).
- A documented system-prompt cache-bust for the new `prefer` category clause.
- The pre-existing JS `\b` bug in the `must`/`should`/`avoid` linter branches is **not** fixed
  here (out of scope); the new `prefer` branch must not replicate it.

## Status tracking

- Implementation: spec `arkhe/specs/056-prefer-glossary-policy/` (waves W1–W6).
- Flip to **Accepted** when the spec-056 PR merges.
