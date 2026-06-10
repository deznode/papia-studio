# ADR-0014: Papia Project Vocabulary — Separate File over Glossary Schema Extension

**Date:** 2026-05-13
**Status:** Superseded by ADR-0025 (2026-06-09)
**Deciders:** Joaquim Costa
**Related spec:** [arkhe/specs/039-vscode-papia-cspell-vocab/](../../arkhe/specs/039-vscode-papia-cspell-vocab/)
**Related ADRs:** ADR-0012 (IDE-first platform architecture); Spec 036 W5 (papia.glossary.json watcher, shipped 2026-05-12)

## Context

The vscode-papia v0.3.0 release introduces a CodeAction on `cSpell`-sourced unknown-word diagnostics that lets users accept a Kriolu word as "valid in this project." Such a word needs to persist somewhere project-owned (version-controllable, visible to other Papia tooling, durable across sessions).

A real-world example surfaced when reviewing skola-research content: a Python-in-Kriolu course's `brief.mdx` shows 80+ cSpell unknown-word diagnostics on valid Kriolu terms like `Sintaxi` (syntax), `programasun` (programming), `komunidadi` (community), `paresi` (seems). Some are domain-specific to the course (programming vocab); others are general Kriolu missing from the canonical `@papia/text-core` wordlist.

Two natural homes exist:

- **`papia.glossary.json`** — existed since Spec 036 (locked v1.0 on 2026-05-12, one day before this ADR). Schema: `{ id, source: English, targets: [Kriolu], policy: "must" | "should" | "avoid" }`. Already read by vscode-papia, written by Skrebe's `<ProjectPanel>`, on the roadmap for `@papia/text-cli` to consume. **Purpose: enforce _translation policy_**.

- **A new project vocabulary file** — would list Kriolu words recognized in this project, monolingually, with no translation policy attached. **Purpose: provide _descriptive_ recognition for spell-checking and future tooling**.

The conflation question — _is a project vocabulary just a degenerate glossary entry?_ — was deliberated via `/core:think` (see [conversation thread, 2026-05-13](../../arkhe/specs/039-vscode-papia-cspell-vocab/spec.md#decision-rationale)).

## Decision

Introduce a **new file format `papia.vocabulary.txt`** at workspace root, alongside (not inside) `papia.glossary.json`. Two-axis model: glossary is _normative_, vocabulary is _descriptive_.

### File format

- **Filename**: `papia.vocabulary.txt` (mirrors `papia.glossary.json` posture — root-visible, version-controllable, NOT a dotfile).
- **Encoding**: UTF-8, LF line endings, trailing newline.
- **Content**: One Kriolu word per line, sorted case-insensitive using `Intl.Collator('pt', { sensitivity: 'base' })`.
- **Comments**: Lines beginning with `#` are comments (cSpell-compatible). A banner comment is auto-written on first creation:
  ```
  # Papia project vocabulary — Kriolu words recognized in this project.
  # Generated and managed by vscode-papia. Manual edits preserved.
  # See ADR-0014.
  ```
- **Idempotent writes**: Sorted-insert is stable; repeat inserts of the same word are no-ops; duplicates never produced.

### `.cspell.json` integration

vscode-papia auto-manages two `.cspell.json` entries (idempotent, preserves user keys):

```json
{
  "import": ["@papia/cspell-kea/cspell-ext.json"],
  "dictionaryDefinitions": [
    {
      "name": "papia-project",
      "path": "./papia.vocabulary.txt",
      "addWords": true
    }
  ],
  "dictionaries": ["papia-project"]
}
```

cSpell reads `papia.vocabulary.txt` directly via its standard `dictionaryDefinitions` mechanism — no derive step, no cache invalidation.

### Two-axis semantics (must be documented in README + CLAUDE.md)

| Axis                | Glossary                                                          | Vocabulary                                                        |
| ------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Purpose**         | Translation policy enforcement                                    | Monolingual recognition                                           |
| **File**            | `papia.glossary.json`                                             | `papia.vocabulary.txt`                                            |
| **Schema**          | Structured (Spec 036 v1.0)                                        | Plain text, one word/line                                         |
| **Required fields** | `source` (English), `targets` (Kriolu), `policy`                  | Just the Kriolu word                                              |
| **Consumers**       | vscode-papia linter, Skrebe `<GlossaryCheck>`, text-cli (roadmap) | cSpell (via `.cspell.json`), Skrebe vocab-recognition (roadmap)   |
| **Mode**            | _Normative_ — `must/should/avoid` translations                    | _Descriptive_ — these words exist in this project's Kriolu        |
| **Created via**     | Skrebe `<ProjectPanel>` "Add glossary"; manual edits              | vscode-papia CodeAction "Add to project vocabulary"; manual edits |

### Rationale

Six dimensions favored this path (see `/core:think` deliberation):

1. **Reversibility asymmetry (load-bearing).** Path 2 is purely additive — zero changes to any locked schema or existing consumer. Extending `papia.glossary.json` would break the v1.0 contract locked 2026-05-12 (one day before this decision); any TypeScript consumer doing `entry.source.toLowerCase()` would crash on the new shape. If we ever conclude in 12 months that a unified file is the right answer, mechanical migration is trivial.

2. **Schema purity.** `policy: "vocabulary"` would be a category error — vocabulary isn't a _policy_, it's a _record type_. The discriminator-with-silent-skip pattern (Skrebe's `<GlossaryCheck>` would have to silently skip vocabulary entries because they lack `source`) is a known smell.

3. **Consumer separation.** `papia text-cli glossary check` (roadmap) operates only on translation entries forever. Vocabulary, if it ever needs CLI tooling, is a separate command wrapping cSpell. Cross-cutting invariants reduced.

4. **cSpell integration directness.** Path 2's `.cspell.json` → `papia.vocabulary.txt` is a one-hop reference. A `vocabulary: string[]` field inside `papia.glossary.json` (the "hybrid" Path 1b we considered) would require either a derive-on-build cache file, a custom cSpell dictionary plugin, or duplicating the list into `.cspell.json` `words` — all add drift risk.

5. **Merge ergonomics.** Two contributors appending to a sorted `.txt` rarely conflict; appending to a JSON `entries: []` array commonly does. Diff stream for translation-policy code review stays clean (it's not muddied by vocabulary write churn).

6. **Spec hygiene.** Breaking a locked spec 24 hours after lock for an emergent UX concern teaches the team that spec-locking is negotiable in the small. That cultural cost is non-zero.

### Alternatives rejected

- **Path 1: Extend `papia.glossary.json` schema** (make `source` optional, add `policy: "vocabulary"`). Rejected for breakage + category error reasons above.
- **Path 1b: Add top-level `vocabulary: string[]` to `papia.glossary.json`**. Hybrid that addressed the schema-purity concern but still required a v1.0→v1.1 amendment and lost on cSpell integration directness.
- **Path 3: Skip Papia files; write only to cSpell `cSpell.words` workspace setting**. Word would live only in `.vscode/settings.json` cSpell config. Invisible to Skrebe, text-cli, future tooling. Wastes the strategic value of a persistent project vocabulary.

## Consequences

### Positive

- Spec 036 v1.0 stays locked. Existing consumers (Skrebe, text-cli roadmap) need zero changes.
- cSpell integration is direct with no cache invalidation.
- Two-file mental model maps cleanly to two-axis semantics (normative vs descriptive).
- Future "this was a mistake" reversal is trivially mergeable.

### Negative / tradeoffs accepted

- **Lifecycle friction**: when a vocabulary entry needs an English mapping later (`Sintaxi` → `syntax`), it moves from .txt to .json. Bounded — once-per-term event, mitigated by a planned (deferred to v0.4+) "Promote to translation entry" CodeAction.
- **Two-file mental model**: user's "it's all the glossary" framing must be split in docs into glossary (normative) vs vocabulary (descriptive). Documentation work, not engineering work.
- **Slightly more plumbing in Skrebe later** if/when it grows vocabulary recognition. Trivial — line-delimited file.

### Roadmap commitments

1. **Promote to translation entry (v0.4+)** — CodeAction in vscode-papia that takes a vocabulary entry, prompts for English `source` and `policy`, and atomically moves it from `papia.vocabulary.txt` to `papia.glossary.json` `entries[]`. Reverse migration: a "Demote to vocabulary" action that strips an entry's source/policy.

2. **Skrebe vocab-recognition (when scheduled)** — when Skrebe grows editor-side recognition of monolingual project vocabulary (independent of cSpell, since Skrebe's web app doesn't run cSpell), it MUST read `papia.vocabulary.txt`. Do NOT invent a third location.

3. **Upstream contribution flow (v0.3.0)** — "Suggest for Kriolu dictionary" CodeAction adds the word to local vocabulary AND opens a prefilled GitHub Issue against `deznode/papia-studio`. Manual cleanup post-merge is in scope; a future "Promote to upstream" CodeAction (v0.4+) will reconcile entries whose upstream Issues have merged + `@papia/cspell-kea` republished.

4. **Documentation**: README (vscode-papia and root) and CLAUDE.md must distinguish the two axes once so reviewers don't re-litigate this in six months.

### Out-of-scope (explicitly)

- Unifying glossary + vocabulary into a single file. Considered and rejected; revisit only if lifecycle-upgrade friction becomes painful (track via issue counts).
- Multi-root workspace support for vocabulary (`workspaceFolders[0]` only for v0.3.0+; matches existing glossary watcher).
- Vocabulary entries with metadata (POS, dialect, context). Plain text only; future schema extension would create the very breaking-change problem this ADR is avoiding.
- Real-time validation of vocabulary entries against ALUPEC orthography rules at insert-time. Out of scope; `vscode-papia` linter runs separately on the prose and will flag invalid words.

## References

- Spec 036 (multi-file project + project glossary): `arkhe/specs/036-adr0012-phase5-workspace/`
- Spec 038 (ALUPEC and-rule, also dated 2026-05-13): `arkhe/specs/038-alupec-and-rule/`
- Spec 039 (this work): `arkhe/specs/039-vscode-papia-cspell-vocab/`
- ADR-0012 (IDE-first platform architecture): `docs/adr/0012-ide-first-platform-architecture.md`
- CSpell custom dictionary documentation: <https://cspell.org/docs/Configuration/#dictionarydefinitions>
- VS Code custom dictionary commands: <https://streetsidesoftware.com/vscode-spell-checker/docs/commands>
