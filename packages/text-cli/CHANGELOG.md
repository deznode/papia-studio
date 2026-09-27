# Changelog

All notable changes to the `@papia/text-cli` package are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.5.0] — 2026-09-27

Minor release. It adds `--strict-spec`, the `prefer` glossary policy and a new spelling rule that `papia fix` applies automatically, and it moves `papia suggest` to a current Gemini model. **Two changes can break a CI job that passed on 0.4.1:** Node 22 is now required, and `papia lint` checks text inside `{…}` again.

### Breaking

- **Node.js 22 or later is required** (was 20.10). `engines.node` is now `>=22.0.0`, following the `nanoid` 6 runtime dependency. Node 20 reached end of life in April 2026.
- **`papia lint` checks text inside `{…}` again.** Before, any `{…}` span was skipped, which hid real errors. Now all ALUPEC rules run there, including the seven error-level ones (such as `ALUPEC_DIGRAPH_TX` and `ALUPEC_CHAR_CEDILLA`). So `papia lint` can exit 1 on a file that passed under 0.4.1. **This applies to `.mdx` files run through the CLI as well**: the CLI does not pass an MDX mode, so JSX-style `{…}` expressions are linted like prose. `{…}` inside an HTML/JSX tag is still skipped.

### Added

- **`--strict-spec` flag** on `lint`, `fix` and `suggest`. It turns on the spec-strict "and" rules: `ALUPEC_FUNC_AND_COPULA` (warning) and `ALUPEC_FUNC_AND_NP_NUDGE` (info). **`alupec.strictSpec: true` in `papia.config.json` is now honoured too.** 0.4.1 accepted that key but ignored it, so projects that already set it will start seeing these findings.
- **`ALUPEC_VARIANT_CORRECTION`**: flags known non-standard spellings (warning) and **`papia fix` rewrites them** to the canonical form. Examples: `tchobe → txobe`, `trabaja → trabadja`, `kasa → kaza`, `fla-m → flam`, and a stray final accent on verbs (`mandá → manda`, `pegá → pega`).
- **`prefer` glossary policy** in `papia.glossary.json`: flags a disfavored Kriolu form (warning) and `papia fix` replaces it with `targets[0]`. A `prefer` match also hides other ALUPEC findings on the same span. Applies to `lint` and `fix`. In 0.4.1 a glossary containing `prefer` failed validation and the command exited 2.

### Changed

- **`papia suggest` defaults to `gemini-3.1-flash-lite`** (was `gemini-2.5-flash`). Google now serves the Gemini 2.5 family only to accounts that used it before, so with a new API key the old default could fail. A `papia.config.json` that sets `aiModel` is unaffected.
- **`ALUPEC_CALQUE_MAS` no longer rewrites `mas → ma`.** `mas` is correct Kriolu for "more"; it only means "but" through Portuguese interference, so the rule now just warns, with a message asking whether "but" was meant. In `--format json` the finding no longer carries a `fix`.
- **`kaza` is now the headword and `kasa` its variant** (they were swapped), so `papia fix` rewrites `kasa → kaza`. `kaza` is recorded as both "house" and the verb "to marry", so `El ka kaza ku el` ("he doesn't marry her") is not flagged.

### Fixed

- **`ka atxa` ("doesn't find") is no longer flagged** by `ALUPEC_NEGATION_KA_POS`. `atxa` was recorded as a noun; it is the verb "find".

## [0.4.1] — 2026-06-11

Patch release: rebuilds against `@papia/text-core` ALUPEC refinements that flow through `papia lint` / `fix` / `suggest`. No `packages/text-cli/` source changes — the bundled rule engine updated.

### Changed

- **`ALUPEC_NEGATION_NPI` scoped to negative arguments** (spec `053-alupec-npi-concord-carveouts`, shipped in `@papia/text-core`). The rule no longer treats all four NPIs identically:
  - `ningen` / `nada` / `ninhun` remain negative arguments requiring strict `ka` concord (preverbal subjects unchanged).
  - **`nunka` recategorized from strict-concord argument to negative adverb.** Bare `nunka` in imperatives and elliptical contrasts (`Nunka skexi …`, `senpri X, nunka Y`) is now exempt; preverbal `nunka` + finite clause without `ka` downgrades `error` → `warning`.
  - A `sen` / `sem` ("without") token now licenses a following NPI in the same clause (`Sen instala nada` → clean), scoped so a code-call boundary (`sem list(), nada …`) still flags the real preverbal-subject error.
  - An NPI inside a parenthetical gloss list (`(vazi, zeru, nada)`) is no longer flagged.
  - Closes the 14 false-positive residual set from the Skola `intro-python` corpus.
- **`getFullWord` is now Unicode-aware.** Word-boundary expansion (used for `userWords` / proper-noun allowlist matching) uses the Unicode word-char class instead of ASCII `\w`, so a Kriolu word is no longer split at its diacritics (e.g. `nhambú`, `ságu`) when checked against the allowlist.

### Added

- **Diagnostics carry `data.word`** — the full word containing the matched span (rules match narrow fragments like `qu` inside `Joaquim`). Additive: JSON consumers gain the field; existing `start` / `end` ranges and `data.found` are unchanged.

## [0.4.0] — 2026-06-09

Consolidate descriptive vocabulary into `papia.vocabulary.txt` per ADR-0025; deprecate `papia.dictionary.json`.

### Added

- **`papia.vocabulary.txt` is now the canonical project word allowlist.** Loaded by `lint`, `fix`, and `suggest` for ALUPEC `userWords` suppression. Plain-text format (cSpell-compatible) — one Kriolu / brand / technical / foreign token per line, sorted case-insensitive, `#`-prefixed comments allowed. Discovery via independent walk-up, like `papia.glossary.json`. Companion `loadProjectVocabulary()` in `src/config/load-vocabulary.ts` mirrors `loadProjectDictionary()`.
- **`suggest` now passes `userWords` through to the linter.** Previously, `suggest` flagged tokens already in the project allowlist before the LLM round-trip — wasted calls. Now those diagnostics are suppressed up-front, same as `lint`/`fix`.
- **`LoadConfigResult` gains `vocabularySource: string | null`** alongside the existing `dictionarySource`. Consumers can attribute suppressions back to either file when needed.
- **`LoadConfigResult.deprecationWarnings: string[]`** — single-line human-readable hints accumulated during load. `lint`, `fix`, and `suggest` surface them to stderr as `papia <cmd>: <hint>`.

### Changed

- **`LoadConfigResult.userWords` is now the merged set of `papia.vocabulary.txt` + `papia.dictionary.json` entries.** Case-insensitive dedup; vocabulary entries win on collision. Existing code that destructures `cfg.userWords` continues to work without changes.
- **`papia.dictionary.json` is deprecated.** It still loads (back-compat) but emits one stderr deprecation line per invocation pointing at the migration to `papia.vocabulary.txt`. Removal planned for `0.6.x`. See [ADR-0025](../../docs/adr/0025-consolidate-vocabulary-files.md) for the consolidation rationale and the migration mapping.

### Migration

- For each entry in `papia.dictionary.json` `words`, add the bare string (or `word` field) to `papia.vocabulary.txt`, one per line. Sort case-insensitive; `#`-prefixed comments are allowed.
- Multi-word entries split into separate tokens — the JSON shape was already matching only the constituents (the linter's `getFullWord()` stops at non-word characters), so `"VS Code"` was always behaving as `["VS", "Code"]`. The `.txt` format makes this explicit.
- Optional `english` / `notes` metadata migrates to a trailing `# comment` on the word line.

## [0.3.0] — 2026-05-25

### Added

- **`--reporter=kriolu` output format.** New reporter that emits the canonical "Kriolu Proofread Report" markdown — the single source of truth for the report shape consumed by the `kriolu-proofread` Claude Code skill (and Skola's Gate 7). Deterministic given `(diagnostics, summary, generatedAt)`. Honors `--editor`/`--editor-url-template`/`--skrebe-host` for per-diagnostic deep links, and surfaces the `papia` version in the report header. Diagnostics are grouped per file into `### Errors` / `### Warnings` / `### Info` sections.
- **ALUPEC orthography rules from spec-046 now surface via `papia lint`** (shipped in `@papia/text-core`): `c`/`q` elimination toward `k`/`s`, forbidden `ñ` (use `nh`), and forbidden circumflex/grave diacritics. The opt-in strict-spec `ku`-coordination nudge (`ALUPEC_FUNC_AND_NP_NUDGE`) is emitted at `info` severity.

### Fixed

- **`kriolu` reporter no longer drops `info`-only runs.** The clean-run sentinel now keys off the actual diagnostic list rather than the error/warning summary counters (which exclude `info`), so a run whose only findings are `info`-severity renders those diagnostics instead of falsely reporting "✅ No ALUPEC violations found". `info` diagnostics are also no longer mislabeled and counted under `### Warnings`; they get a dedicated `### Info` block and an `**Info:**` header line.

## [0.2.0] — 2026-05-18

### Fixed

- **TMA autofix safety (FR-001).** `ALUPEC_TMA_INCONSISTENT` no longer offers an autofix. Previously, `papia fix` would conflate `sta`/`sta na` (statal/locative copula) with the aspect marker `ta`, producing semantically wrong rewrites in field corpora (`sta na lista` → `ta lista`; `Sta kenti!` → `ta kenti!`). The diagnostic remains useful for review; only `expected` is suppressed so `papia fix` is a no-op for this rule. Closes regression classes A and B from the 2026-05 field retrospective.
- **Capitalization preservation across all autofixes (FR-004).** `Linter.applyFix` now wraps the replacement string with the existing `preserveCase(source, target)` helper. Every existing and future rule inherits capitalization preservation at the chokepoint — sentence-initial, start-of-list-item, inside-parens-after-uppercase, and fully-uppercase emphatic spans are all preserved. Closes regression class C from the 2026-05 field retrospective (`### Merge (Junta) Disionárius` → `### Merge (Djunta) Disionárius` instead of `### Merge (djunta) Disionárius`).
- **TMA disambiguation at the rule (FR-002, FR-003).** `collectTMAMarkers` now consults the immediately following token: occurrences of `sta`/`ta`/`sata`/`tita` followed by a stative adjective (`kenti`, `bon`, `koretu`, `frésku`, `karu`, `barátu`, `prontu`, `serteza`, `klaru`, `siguru`), locative `na` (`sta na lista`), or sentence-final punctuation are excluded from the marker count and from diagnostic emission. The multi-word marker `sta na` is removed from the marker set entirely — its locative use dominates in corpus data, and the rare progressive use cannot be disambiguated by spelling alone. Real progressives like `el sta ta korre` continue to be detected via the multi-word `sta ta` marker.
- **`ALUPEC_DIGRAPH_TX` skips English-jargon translation glosses (FR-007).** Parenthetical glosses like `enkadea (chain)`, `kade (cache)`, `muda (change)` are now skipped via a new `isParentheticalGloss` heuristic. Standalone `chiga`/`chora`-style violations still fire. Closes regression class D from the 2026-05 field retrospective.

### Added

- **`ALUPEC_NEGATION_NAU_CROSSOVER` rule (FR-005).** Warns when Barlavento-style `nau + TMA` appears in non-Barlavento text (e.g. `nau ta para nunka`, `nau sta na lista`). Suppressed when the project sets `--dialect=barlavento`. Review-only: no autofix.
- **`isParentheticalGloss` helper + `PARENTHETICAL_JARGON` allowlist** in `@papia/text-core`. Seed list: `chain`, `cache`, `change`, `channel`, `chunk`, `chart`, `check`. Downstream tools can compose against this set rather than fork it.

### Changed

- **`ALUPEC_NEGATION_KA_POS` parenthetical carve-out (FR-006).** The rule no longer flags `ka` immediately preceded by `(` or `,` (parenthetical / elliptical contrastive shorthand), nor `ka na <digit>` patterns.
- **`ALUPEC_NEGATION_NPI` per-match severity (FR-008).** Emphatic uppercase NPIs (`NUNKA`, `NADA`, `NINGEN`, `NINHUN` — fully uppercase, ≥ 2 chars) are now `warning` instead of `error`, with `data.emphatic_uppercase: true` so reporters can compose a "downgraded — emphatic style" hint.
- **`ALUPEC_FUNC_AND_CONSISTENCY` is now document-level (FR-009).** Instead of one diagnostic per minority occurrence, the rule emits **one** diagnostic at the first non-dominant occurrence with `data.related_positions` (`Array<{ start, end }>`) carrying the remaining offsets and `data.count_summary` (`{ i, e, y }`) carrying the per-variant counts. **Breaking for downstream JSON consumers:** the annotation count for `ALUPEC_FUNC_AND_CONSISTENCY` drops from N to 1 per document. The rule's static message is now `"Mixed 'and' forms — pick one and apply consistently throughout the document."` — reporters compose the user-visible count summary from `data.count_summary`.

### Internal

- **`RuleMatch` interface gained optional `severity?` and `data?` fields.** The linter pipeline merges these into the emitted annotation alongside `{found, expected}` so rules can attach extra context (e.g. `data.related_positions`, `data.count_summary`, `data.emphatic_uppercase`) or override severity per-match.
- **`@papia/text-core`** bumped `0.1.2` → `0.1.3` (bundled).

### Notes

- Field retrospective driving these fixes: [`docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`](../../docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md), `## Verification (0.1.4 fix-mode)` section. A follow-up `## Verification (0.2.0 fix-mode)` placeholder is appended and will be filled in once `papia fix` is re-run against the intro-Python corpus.
- Cross-repo: the `kriolu-proofread` skill in `skola.dev/skola-claude-plugins` is updated in a follow-up PR after the npm publish of `@papia/text-cli@0.2.0`.

## [0.1.4] — 2026-05-17

### Fixed

- **Unicode-aware word boundaries across all ALUPEC rule regexes.** Previously, JavaScript's ASCII-only `\b` caused false positives wherever a rule keyword sat adjacent to a non-ASCII letter. The most visible case from the 2026-05 intro-Python field retrospective: `ALUPEC_TMA_INCONSISTENT` matched the `sa` marker inside `saúdi` because the position between `a` and `ú` qualifies as a `\b` boundary. Same class of bug affected `ka` inside `kachupa` / `Pakaná`, the calque rules (`mas`, `porque`, `não`), and the `AND_CONSISTENCY` candidate scan. Bundled `@papia/text-core` upgrade: `0.1.1` → `0.1.2`.
- **`ALUPEC_DIGRAPH_TX` no longer rewrites brand names.** Tokens like `ChatGPT`, `Chrome`, `Cherokee`, `Chia`, `Chicago`, `Chechen` are now skipped via a small proper-noun allowlist (case-insensitive). Previously, `ChatGPT` was rewritten to `TxatGPT`. The allowlist is exported from `@papia/text-core` so downstream tools (the kriolu-proofread skill, the VS Code extension) can compose against it rather than fork it.

### Notes

- Field retrospective driving these fixes: [`docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`](../../docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md). The retro also documents P1/P2/P3 follow-ups (ka parenthetical carve-out, NAU_CROSSOVER rule, NPI per-match severity, FUNC_AND consolidation, canonical-form wordlist) — those land in `0.2.0` and `0.3.0`.
- A regression-guard test now bans raw `\b` in rule source files; new rule authors must use `unicodeWord()` / `UNICODE_WORD_BEFORE` / `UNICODE_WORD_AFTER` from `regex-utils.ts`.

## [0.1.3] — 2026-05-15

### Fixed

- `ALUPEC_DIGRAPH_TX` (and sibling `DIGRAPH_DJ` / `LH` / `NH` rules) no longer fire on English/HTML/CSS tokens that happen to contain a trigger digraph but live inside fenced code blocks, inline code spans, HTML/JSX tags, JSX/MDX expressions, or YAML frontmatter. Previously, linting a typical web-foundations Markdown cheatsheet would surface `<meta charset="utf-8">`, `` `charset` ``, and CSS selectors like `li:first-child` inside ` ```css ` fences as ALUPEC errors. The skip-mask infrastructure introduced in spec-038 for the AND-conjunction rules is now shared across the entire rule pipeline. Bundled `@papia/text-core` upgrade: `0.1.0` → `0.1.1`.

### Notes

- In-prose false positives (e.g. an English word in a Markdown heading) are **not** addressed by this fix; the skip-mask design is structural, not semantic. Tracked as separate follow-up work.

## [0.1.2] — 2026-05-15

### Changed

- ALUPEC linter: removed the `ALUPEC_FUNC_I_TO_E` rule (the autofix mapped Kriolu `i` "and" → `e`, which is the copula "is" — a Portuguese-influenced false fix that flipped semantics, e.g. `lé i skrebi` "read **and** write" → `lé e skrebi` "read **is** write"). Replaced with a consistency-first design — see ADR-0013 and spec 038.
- Bundled `@papia/text-core` upgrade brings the three replacement rules into the CLI: `ALUPEC_FUNC_AND_CONSISTENCY` (default-on warning, fires only on intra-document inconsistency between `i`/`e`/`y` for "and"; no autofix, no winner picked), plus `ALUPEC_FUNC_AND_COPULA` and `ALUPEC_FUNC_AND_NP_NUDGE` (info-level, opt-in via `alupec.strictSpec: true` in `papia.config.json`).

### Notes

- Downstream consumers pinned to `@papia/text-cli@^0.1.1` (e.g. the `/skola:kriolu-proofread` skill) automatically pick up the fix on the next `npx` resolution. Reports previously polluted by `ALUPEC_FUNC_I_TO_E` warnings should clear.

## [0.1.1] — 2026-05-12

### Added

- JSON reporter now emits per-diagnostic editor URLs when `--editor=…` or `--editor-url-template=…` is set. Each diagnostic gets an optional `editors: { skrebe?, vscode?, finder?, custom?: string[] }` field. Lets downstream consumers (skola.dev pipeline-app, future LSP, CI gates) read deep-link URLs from JSON without re-implementing the URL builders. The `editors` field is omitted entirely when no editor flags are passed, preserving byte-identical output for existing JSON consumers.
- `--editor` flag now applies to `--reporter=json` (previously markdown-only).

### Changed

- `papia lint --reporter=json --editor=…` no longer emits the "editor flags have no effect" warning (it now has effect). Pretty reporter still warns.

## [0.1.0] — 2026-05-12

First public npm release — [`@papia/text-cli`](https://www.npmjs.com/package/@papia/text-cli).

### Added

- `papia lint` — flag ALUPEC orthography violations in a Cape Verdean Kriolu Markdown file or stdin stream. Reporters: `pretty` (eslint-style, default), `json`, `markdown`, `template`. Exit codes: `0` clean, `1` violations, `2` runtime error.
- `papia fix` — apply auto-fixable ALUPEC corrections; `--write` rewrites files in place. Exit codes: `0` clean pass, `1` unfixable violations remain, `2` runtime error or `--write` with stdin.
- `papia suggest` — call an LLM (Gemini via `@papia/llm-core`) for replacement suggestions on each violation. Pretty reporter appends `→ Suggestion: …`; JSON reporter adds `aiSuggestion` per diagnostic.
- Skrebe deep-link emission in the `markdown` reporter via `--editor=skrebe` (named editor registry) and `--editor-url-template=<tpl>` (escape hatch). Implements the Skrebe Deep-Link Contract — see `docs/skrebe/20-architecture/deep-link-contract.md`.
- Configuration walk-up: discovers `papia.config.json` from the input file's directory upward. API key resolution precedence: `apiKey.literal` → `apiKey.envVar` → OS keychain (not implemented in v1) → provider default env var.
- Project-glossary loading via `papia.glossary.json` walk-up; terms stay consistent across CLI, Skrebe, and `vscode-papia`.
- Self-contained ESM bundle via `tsup` with `noExternal: [/^@papia\//]` — installs cleanly outside this monorepo.
