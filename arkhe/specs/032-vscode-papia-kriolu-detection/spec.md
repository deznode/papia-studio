# Spec 032 — vscode-papia v0.2: Kriolu Detection Gate + CSpell Dictionary

**Spec ID:** 032-vscode-papia-kriolu-detection
**Status:** In Progress
**Created:** 2026-05-03
**Predecessor:** [031-adr0012-phase2-vscode](../031-adr0012-phase2-vscode/) (vscode-papia v0.1.0)
**Source plan:** `/Users/jcosta/.claude/plans/now-that-we-have-validated-cupcake.md` (from /core:discuss session)

---

## Summary

The `vscode-papia` extension v0.1.0 lints **every** Markdown/MDX file unconditionally. This produces noise for users editing English/Portuguese docs in mixed-language repos, and conflicts with `streetsidesoftware.code-spell-checker` (CSpell), which flags valid Kriolu words as misspelled.

This spec adds a Kriolu-detection gate to the extension (v0.2.0) and ships a CSpell-compatible Kriolu dictionary as a sibling workspace package (`@papia/cspell-kea`).

---

## Problem Statement

### Problem 1: Over-broad activation

Current behavior (v0.1.0):

- Activation: `onLanguage:markdown` + `onLanguage:mdx`
- Every `.md` / `.mdx` file is linted with ALUPEC rules.
- In repos with English READMEs, English docs explaining Kriolu projects, or mixed content, every non-Kriolu file gets noisy diagnostics.

### Problem 2: CSpell coexistence

Users running `streetsidesoftware.code-spell-checker` see all valid Kriolu words flagged as misspelled because CSpell has no Kriolu dictionary. The two extensions don't talk to each other.

---

## Goals

1. Lint only files that are explicitly marked as Kriolu (opt-in).
2. Provide a sanctioned escape hatch (`alupec.detectKriolu: 'always'`) for Kriolu-only repos.
3. Match Kriolu detection to conventions already in use across `skola.dev`, `nosilha`, etc.
4. Ship a CSpell-compatible dictionary so CSpell users can stop seeing false positives on Kriolu words.
5. No new runtime dependencies in `vscode-papia`.

## Non-Goals

- Auto-detection of Kriolu by **content analysis** (running ALUPEC against text to guess language). Too unreliable for short or mixed docs.
- Bundling/embedding the CSpell dictionary inside the `vscode-papia` VSIX.
- Publishing `@papia/cspell-kea` to the npm registry in this iteration.
- Mixed-language documents (English doc with Kriolu code samples) — out of scope; users lint the whole file or none.

---

## Detection Rules (Definition of "Kriolu file")

A document is treated as Kriolu **iff any** of these are true:

1. **Filename match** (case-insensitive): basename matches regex `/(^|\.)kea\.(md|mdx)$/i`.
   - Matches: `kea.md`, `kea.mdx`, `intro.kea.md`, `lesson-01.kea.mdx`.
   - Does **not** match: `intro.md`, `kea-words.md`.

2. **Frontmatter language tag**: a leading YAML frontmatter block contains a `language: kea` or `lang: kea` line (case-insensitive on key, lowercased value).

3. **Override**: `alupec.detectKriolu` setting is `'always'` (forces every supported file to be linted).

If `alupec.detectKriolu` is `'never'`, no document is treated as Kriolu (full disable).

The default is `'auto'` (rules 1 + 2 apply).

---

## Functional Requirements

### FR-1 Detection helper

Provide `isKrioluDocument({ fsPath, getText, mode })` that returns `boolean`:

- `mode === 'never'` → always `false`.
- `mode === 'always'` → always `true`.
- `mode === 'auto'` (default) → `hasKrioluFilename(fsPath) || parseFrontmatterLang(getText()) === 'kea'`.

### FR-2 Live linting respects the gate

`lint-active.ts` calls the gate after the existing `isSupportedDocument` check. Non-Kriolu docs:

- Have any prior diagnostics cleared (`collection.delete(uri)`).
- Are not re-linted on edit/save.

### FR-3 Workspace lint command respects the gate

`alupec.lintWorkspace` (run-on-demand) reads each file and calls the gate. Non-Kriolu files are counted as `skipped` and not linted. The completion toast surfaces the count.

### FR-4 Manual lint command respects the gate

`alupec.lint` (the right-click "Lint Active File" command) honors detection. With `alupec.detectKriolu: 'always'` it bypasses detection (matching v0.1.0 behavior).

### FR-5 Status bar visibility

The ALUPEC status bar item is hidden for non-Kriolu documents (in `auto` mode). It already hides for non-md/mdx files; this extends the rule.

### FR-6 New setting

Add `alupec.detectKriolu`:

- Type: enum `['auto', 'always', 'never']`
- Default: `'auto'`
- Title: "Kriolu detection mode"
- Description: documents the three modes and the rollback path.

### FR-7 CSpell dictionary

A new workspace package `@papia/cspell-kea`:

- Contains `kea.txt` (one Kriolu word per line, sorted, deduped, lowercase).
- Contains `cspell-ext.json` describing the dictionary for CSpell.
- Generated from `packages/text-core/src/alupec/alupec-wordlist.json` via a script.
- Includes `entry.word`, `entry.dialect_variants.{badiu,sanpajudu}[]`, `entry.orthographic_variants[]` from each entry.
- Has a header comment: `# Generated from @papia/text-core wordlist v<version> — do not edit by hand`.

### FR-8 Generator script

`packages/text-core/scripts/build-cspell-dict.mjs`:

- Reads the wordlist.
- Emits `packages/cspell-kea/kea.txt` (relative to text-core package).
- Deterministic output (sorted with `Intl.Collator('pt')`).
- Excludes any entry containing forbidden ALUPEC characters (`ç`, `ã`, `õ`, `ñ`).

---

## Non-Functional Requirements

- **No new dependencies** in `vscode-papia`. Frontmatter parsing uses regex only (reuses `FRONTMATTER_RE` from `markdown-parser.ts`).
- **Performance**: detection short-circuits on filename (O(1) basename regex). Frontmatter parse only on cache miss; only the leading frontmatter block is read.
- **Backward compatibility**: existing Kriolu-only repos can set `alupec.detectKriolu: 'always'` to restore v0.1.0 behavior.
- **Determinism**: dictionary generation is reproducible across runs.

---

## Acceptance Criteria

- [ ] `kea.mdx` (real-world fixture from skola.dev) is linted by default.
- [ ] `intro.md` with `language: kea` frontmatter is linted.
- [ ] `intro.md` with `lang: kea` (alias) is linted.
- [ ] `intro.md` with no marker produces no diagnostics in `auto` mode.
- [ ] `intro.md` with `language: en` frontmatter is silenced.
- [ ] Setting `alupec.detectKriolu: 'always'` lints every md/mdx file.
- [ ] Setting `alupec.detectKriolu: 'never'` disables linting entirely.
- [ ] Status bar item is hidden when active doc is not Kriolu (auto mode).
- [ ] `alupec.lintWorkspace` reports `Linted X/Y Kriolu files (Z skipped)`.
- [ ] `pnpm -C packages/text-core build:cspell-dict` produces `packages/cspell-kea/kea.txt` with ~3000+ entries.
- [ ] `kea.txt` is sorted, deduped, contains no forbidden chars (`ç`, `ã`, `õ`, `ñ`).
- [ ] `vscode-papia` package version bumped to `0.2.0`.
- [ ] CHANGELOG `[0.2.0]` block documents the breaking change + migration via `'always'`.
- [ ] All existing tests still pass (`pnpm test`).
- [ ] New unit tests for `kriolu-detection.ts` cover all 12 cases in the test plan.
- [ ] Spec addendum added to spec 031.

---

## Real-World Fixture

The fixture file confirming the bare-basename + `language:` (not `lang:`) conventions:

```
/Users/jcosta/Projects/skola.dev/skola-research/content/courses/intro-python/lessons/01-o-ki-e-python/kea.mdx
```

Frontmatter excerpt:

```yaml
---
title: "O ki é Python"
language: kea
courseSlug: intro-python
...
---
```

Both detection paths (filename + frontmatter) match this file.

---

## Out of Scope / Future

- Auto-configure command (`ALUPEC: Configure CSpell coexistence`).
- npm registry publish of `@papia/cspell-kea`.
- Per-region linting in mixed-language docs.
- Telemetry on detection-mode usage.
