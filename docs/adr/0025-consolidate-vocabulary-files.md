# ADR-0025: Consolidate `papia.dictionary.json` into `papia.vocabulary.txt`

**Date:** 2026-06-09
**Status:** Accepted (2026-06-09 — drives consolidation PR)
**Deciders:** Joaquim Costa
**Supersedes:** ADR-0014 (Proposed)
**Related ADRs:** ADR-0014 (papia vocabulary architecture — superseded), ADR-0021 (glossary/dictionary contracts)
**Related commits:** PR #112 (introduced `papia.dictionary.json` as a focused field-retro fix on 2026-05-26)

## Context

After PR #112 (2026-05-26), a project that wants the ALUPEC linter to stop flagging brand/technical/foreign tokens has four Papia-namespaced files at its root:

| File                    | Purpose                                              | Schema                           | Consumers                                               |
| ----------------------- | ---------------------------------------------------- | -------------------------------- | ------------------------------------------------------- |
| `papia.config.json`     | Technical config (AI provider, dialect, strict-spec) | JSON, Zod                        | All Papia surfaces                                      |
| `papia.glossary.json`   | Translation policy (`must`/`should`/`avoid`)         | JSON, Zod, locked v1.0           | vscode-papia, skrebe-web, text-cli (roadmap)            |
| `papia.dictionary.json` | ALUPEC orthography suppression (brand/tech tokens)   | JSON, Zod                        | text-cli (lint/fix only)                                |
| `papia.vocabulary.txt`  | cSpell unknown-word suppression (Kriolu vocab)       | plain text, sorted, `#` comments | cSpell (via `.cspell.json`), vscode-papia (writer only) |

The bottom two rows are the **same mental category** — _"this is a word I'm using in this project, don't flag it"_ — split across two files only because they target different linters (ALUPEC vs cSpell).

ADR-0014 (Status: **Proposed**) intentionally created `papia.vocabulary.txt` as the descriptive-vocabulary file. It listed `papia.vocabulary.txt` consumers as "cSpell, Skrebe vocab-recognition (roadmap)" but **omitted text-cli**. The implicit evolution path was _"text-cli should eventually consume `papia.vocabulary.txt`."_ PR #112 instead introduced a parallel JSON file. The commit was a focused field-retro fix and did not reference ADR-0014.

ADR-0014's own escape hatch ("If we ever conclude in 12 months that a unified file is the right answer, mechanical migration is trivial") was effectively triggered 17 days in.

A second, larger gap surfaces alongside: `papia.dictionary.json` is read by `papia lint`/`papia fix` but not by vscode-papia's ALUPEC pipeline or skrebe-web's editor. The user-visible consequence is that the same `papia.dictionary.json` entry silences a finding in the CLI but not in the editor — drift between surfaces despite a shared `@papia/text-core` linter.

## Decision

**Consolidate descriptive vocabulary into one file: `papia.vocabulary.txt`.** Deprecate `papia.dictionary.json` over two releases. Wire the consolidated reader through every ALUPEC consumer.

### Three-file project root

After this ADR, a Papia project has three (and only three) namespaced files at its root:

| File                   | Mental category            | Role                                                                               |
| ---------------------- | -------------------------- | ---------------------------------------------------------------------------------- |
| `papia.config.json`    | **Settings**               | Technical config — AI provider, dialect, strict-spec                               |
| `papia.glossary.json`  | **Normative vocabulary**   | Translation policy — `must`/`should`/`avoid`                                       |
| `papia.vocabulary.txt` | **Descriptive vocabulary** | Recognition — words this project uses, suppressed by all linters (ALUPEC + cSpell) |

The natural triplet _settings / policy / recognition_ maps to _config / glossary / vocabulary_. A reader can guess each file's purpose without docs.

### `papia.vocabulary.txt` becomes the single source of truth

The file format does not change. It remains:

- UTF-8, LF line endings, trailing newline
- One Kriolu / foreign / brand word per line
- Sorted case-insensitive via `Intl.Collator('pt', { sensitivity: 'base' })`
- `#`-prefixed lines are comments (cSpell-compatible)
- Banner comment auto-written on first creation, manual edits preserved

The `parseVocabulary` / `serializeVocabulary` / `sortedInsert` helpers move from `packages/vscode-papia/src/alupec/vocabulary-file.ts` to `@papia/text-core` so all surfaces can consume the same parser. The VS Code–specific writer (`applyVocabularyEdit`) stays in `vscode-papia` — it's the only surface that writes interactively.

### Every ALUPEC consumer reads it

| Surface                                           | Today                                    | After ADR-0025                                                                              |
| ------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| `text-cli lint`/`fix`                             | reads `papia.dictionary.json`            | reads `papia.vocabulary.txt` (primary) + `papia.dictionary.json` (deprecated, with warning) |
| `text-cli suggest`                                | no userWords wiring                      | reads same as `lint`/`fix`                                                                  |
| `vscode-papia` ALUPEC pipeline (`lint-active.ts`) | no userWords wiring                      | reads `papia.vocabulary.txt` (already writes it)                                            |
| `skrebe-web` editor (FS-mode)                     | merges IndexedDB userWords + corrections | also merges `papia.vocabulary.txt` (FS-mode only — IDB mode has no workspace root)          |
| `skrebe-web` editor (IDB mode)                    | unchanged                                | unchanged                                                                                   |

`papia.dictionary.json` continues to load for two releases (text-cli 0.4.x and 0.5.x) so existing users see no breakage. text-cli emits a single stderr deprecation line per invocation when both files are present, recommending migration. After 0.5.x, the JSON loader is removed; the migration is a one-shot `jq` or hand-edit.

### Migration mapping (for existing `papia.dictionary.json` users)

The JSON schema permitted either bare strings or `{word, english?, notes?}` objects. Conversion:

```json
// papia.dictionary.json
{
  "version": "1.0",
  "words": [
    "VS Code",
    { "word": "MicroPython", "english": "Python on microcontrollers" }
  ]
}
```

becomes

```
# Papia project vocabulary — Kriolu words recognized in this project.
# Generated and managed by vscode-papia. Manual edits preserved.
# See ADR-0025.

MicroPython  # Python on microcontrollers
VS
Code
```

Note three lossless properties and one **intentional** loss:

- Multi-word entries (`"VS Code"`) split into separate tokens. `getFullWord()` boundary is non-word characters, so the JSON behavior was _already_ matching only `VS` and `Code` separately — the JSON shape was misleading users into thinking the string was a phrase.
- Optional `english` metadata becomes a trailing `#` comment. cSpell ignores trailing-`#`; the linter's parser strips it before suppression matching.
- Sort order is enforced (cSpell expects it; ALUPEC matching doesn't care). The deprecation warning hints at this.
- `version` is dropped — the format is line-based and has no schema version. If a future change needs versioning, a `# papia-vocab-version: 2` directive comment can carry it.

## Considered Options

### Option A: Status quo (4 files)

Keep `papia.dictionary.json` and `papia.vocabulary.txt` as separate files. Wire the missing consumers (vscode-papia + skrebe-web) to read `papia.dictionary.json` and continue not reading `papia.vocabulary.txt`.

Rejected: enshrines the unintentional split. Two files mean drift — adding `MicroPython` to one but not the other becomes a recurring footgun. Users with both linters active edit two files with overlapping content.

### Option B: Merge everything into `papia.config.json`

A single config file with `vocabulary: string[]`, `glossary: {...}`, `dictionary: string[]` sections.

Rejected for three independent reasons: (1) cSpell can only natively consume plain-text dictionaries via its `dictionaryDefinitions` mechanism — JSON requires a custom plugin or derive step; (2) merging the locked `papia.glossary.json` v1.0 schema breaks every existing consumer (Skrebe `<GlossaryCheck>`, vscode-papia linter, ADR-0021 cross-references); (3) mixes update cadences (config is set-once; vocabulary churns per session) into one merge-conflict surface.

### Option C: Two new files — `papia.vocab.json` (descriptive) + status quo for the rest

Merge `papia.dictionary.json` and `papia.vocabulary.txt` into a new JSON file. Same cSpell-can't-read-JSON problem as Option B. Adds a third descriptive file in transition.

Rejected: JSON-vs-cSpell is the load-bearing constraint. Plain text wins by default.

### Option D: Symlink `papia.dictionary.json` → derive at build time from `papia.vocabulary.txt`

Too clever, breaks platform-portability (Windows/Cygwin symlink semantics), and a derive step adds an invalidation surface for marginal benefit.

Rejected.

## Consequences

### Positive

- **Three-file project root.** Settings / policy / recognition. Discoverable, memorable.
- **Cross-surface parity.** A vocabulary entry suppresses findings in the CLI, the VS Code extension, and the Skrebe-web editor identically. No drift.
- **cSpell integration directness preserved.** Plain-text format means cSpell continues to read the file via its standard `dictionaryDefinitions` mechanism — no custom plugin, no derive step, no cache invalidation.
- **One parser, one walk-up, one merge.** `@papia/text-core` carries the canonical implementation; every consumer reuses it.
- **Skrebe-web FS-mode gets project vocabulary for free.** The existing per-document `userWords` (IndexedDB) merges with the project-root vocabulary, mirroring the natural editorial workflow ("this is a project-wide term" vs "this is a one-off in this draft").
- **`vscode-papia` writer code unchanged.** Spec 039's CodeAction continues to write `papia.vocabulary.txt`; it now also suppresses ALUPEC findings for free.

### Negative / tradeoffs accepted

- **Existing `papia.dictionary.json` users must migrate.** One stderr line per invocation for two releases nudges them; after that, the JSON file is silently ignored. We accept the minor inconvenience because the population is small (the file shipped 2026-05-26 and is unreleased in npm at the time of this ADR — only contributors with HEAD installations have authored one).
- **Loss of structured `english`/`notes` metadata.** The fields were optional, rarely populated, and not consumed by suppression logic. Trailing `#` comments preserve them lossily but visibly.
- **`papia.vocabulary.txt` is now consumed by two linter pipelines (ALUPEC + cSpell).** A future cSpell version that changes its dictionary file format could force a fork. Mitigated by the format being plain text and stable for years.

### Neutral

- **ADR-0014 status changes from "Proposed" to "Superseded by 0025."** The two-axis (normative/descriptive) framing it established remains correct; only the per-linter file split changes.
- **`papia.dictionary.json` schema (`papia-dictionary-schema.ts`), parser (`load-dictionary.ts`), and tests stay in the tree.** They become deprecated-but-functional for two releases; removal is a clean delete commit later.

## Implementation notes

1. Promote `parseVocabulary` / `serializeVocabulary` / `sortedInsert` / `sortWords` from `vscode-papia/src/alupec/vocabulary-file.ts` to `@papia/text-core/src/config/papia-vocabulary.ts`. Pure functions, zero VS Code API surface — already factor-ready.
2. Add `findVocabularyUp(start)` to `@papia/text-core/node` (Node-only subpath; mirrors `findConfigUp` / `findGlossaryUp`).
3. `text-cli/src/config/load.ts` gains a vocabulary loader; `LoadConfigResult.userWords` becomes a deduplicated merge of `vocabulary.txt` + `dictionary.json` entries (vocabulary takes precedence on case-insensitive collision).
4. `text-cli/src/commands/suggest.ts` wires `cfg.userWords` into `linter.lint({ userWords })`.
5. `vscode-papia/src/alupec/commands/lint-active.ts` calls a new `loadProjectVocabulary(folder)` helper and passes `userWords` into both `linter.lint()` calls (document scope + per-region).
6. `skrebe-web/src/app/(app)/editor/[id]/page.tsx`: when `mode === "fs"`, read `papia.vocabulary.txt` from the workspace root via the existing `FsAdapter`, parse with the promoted helper, and merge into `allUserWords` (line 241).
7. CHANGELOG entries for text-core, text-cli (deprecation note), vscode-papia, skrebe-web. README and CLAUDE.md updated with the 3-file table.
8. The kriolu-proofread skill (`plugins/kriolu`) docs reference `papia.vocabulary.txt`; the existing `papia.dictionary.json` mention gets a deprecation footnote.

## Open questions deliberately deferred

- **Should the writer-side (vscode-papia CodeAction) prompt for "ALUPEC suppression too" alongside "cSpell suppression"?** Today, the CodeAction surfaces on cSpell-sourced diagnostics only. After ADR-0025, a single write to `papia.vocabulary.txt` suppresses both linters — so the existing prompt remains correct without text changes. A future enhancement could surface a similar CodeAction on ALUPEC `userWords`-eligible diagnostics. Out of scope here.
- **Should `papia.vocabulary.txt` support per-rule scoping (e.g., `MicroPython @c-hard,c-soft`)?** No real demand surfaced. The current full-word, all-rules semantic matches the internal `userWords` chokepoint and keeps the format trivially readable. Defer until a concrete request appears.
- **Should we also expose a `loanwords` key in `papia.config.json` for ergonomics?** Considered briefly during deliberation; rejected — would create a fourth way to express the same thing and break the "vocabulary lives in one place" invariant this ADR establishes.
