# ALUPEC Orthography Rule Expansion Specification

**ID:** 046-alupec-ortho-rules
**Created:** 2026-05-24
**Status:** Complete

---

## Overview

Expand the ALUPEC linter (`@papia/text-core`) to close orthographic coverage gaps — eliminate bare `c`/`q` (Portuguese interference), add missing forbidden diacritics (`ñ`, circumflex/grave), surface the existing `strictSpec` "and" rules in the skrebe-web UI, and correct the `kriolu-audit` skill's `ñ` documentation drift. New rules flow through `@papia/text-cli` to all consumers. Phase 1 (rules-first) of the Kriolu plugin extraction plan.

---

## Requirements

### FR-001: `c→k` / `q→k` substitution rule (full c+q elimination)

**Description:** ALUPEC has no bare `c` or `q`. Add a rule (or rule family) that flags Portuguese `c`/`q` spellings, modeled on `CH_TO_TX_RULE` (high-confidence `validate()` pattern, NOT wordlist-gated — discovery confirmed the wordlist has no c-form variants to confirm against). Covered transforms:

- `ca` / `co` / `cu` / `c`+consonant → `k` (e.g. `kaza`, `kor`, `kuza`, `klaru`)
- `ce` / `ci` → `s` (e.g. `sidadi`, `sentru`)
- `qu` + `e`/`i` → `k` (silent u: `que`→`ki`, `aquel`→`akel`)
- `qu` + `a`/`o` → `ku` (`kuatu`, `kuandu`)
- bare `q` → `k`

Already handled elsewhere, MUST NOT double-fire: `ch`→`tx` (DIGRAPH_TX), `ç`→`s` (CHAR_CEDILLA).

**Acceptance Criteria:**

- [x] Flags `casa`, `como`, `nunca`, `claru`, `que`, `aquel`, `cidade` in target Kriolu text
- [x] Does NOT flag `ch`-words (owned by DIGRAPH_TX) or `ç`-words (owned by CEDILLA)
- [x] Suppressed inside `skipMask` regions (code fences, inline code, HTML/JSX, frontmatter)
- [x] Suppressed for proper nouns / brand allowlist via `isProperNoun(getFullWord(...))` (e.g. `Cabo`, `Chrome`, `ChatGPT`, `Cisco`)
- [x] Suppressed for parenthetical English glosses via `isParentheticalGloss` (e.g. `enkadea (chain)`)
- [x] Suppressed when the full word is in the user dictionary
- [x] Unit tests cover each transform branch + each negative/carve-out

### FR-002: Defuse-first autofix posture for FR-001

**Description:** Per spec-042, ship the `c`/`q` rule as **`warning` severity with NO `expected`** (no autofix) in this release. No `computeExpected` case, no `validateDigraphMatch` entry. Autofix may be added in a later patch once field-tested.
**Acceptance Criteria:**

- [x] Annotations from the rule carry `severity: "warning"` and `data.expected === undefined`
- [x] `papia fix` does not mutate `c`/`q` matches (no fix emitted)
- [x] A test asserts no autofix is produced for this rule

### FR-003: Add `ñ` forbidden-character rule (error + autofix)

**Description:** Add `ALUPEC_CHAR_TILDE_N` to `FORBIDDEN_CHAR_RULES`: pattern `/ñ/gi`, `error` severity, with autofix `ñ→nh` wired in `linter.ts::computeExpected` and case-preserving via the existing `applyFix` chokepoint. Export from `index.ts`.
**Acceptance Criteria:**

- [x] `niño`-style text flags `ñ` as error and autofixes to `nh` (`ninho`)
- [x] Case preserved (`Ñ`→`Nh`, all-caps handled by `preserveCase`)
- [x] Rule appears in `ALL_ALUPEC_RULES` and surfaces in `papia lint`/`fix`
- [x] Unit tests: positive, autofix value, skipMask suppression

### FR-004: Add circumflex/grave review rules (warning, no autofix)

**Description:** Add warning-only forbidden-char rules for `â ê î ô û à` (Portuguese stress marks; ALUPEC uses only acute accents). No `computeExpected` cases — mirrors `TILDE_A_RULE` (contextual, no autofix). May be a single rule with a character-class pattern or per-character rules — implementer's choice, but messages must name the offending mark.
**Acceptance Criteria:**

- [x] `â ê î ô û à` each flagged as `warning` in target text
- [x] No autofix emitted (`data.expected === undefined`)
- [x] Does NOT flag valid acute accents `á é í ó ú`
- [x] Suppressed inside skipMask regions
- [x] Unit tests cover each mark + the acute-accent negative

### FR-005: Surface `strictSpec` in the skrebe-web UI (settings toggle, default OFF)

**Description:** Add a `strictSpec` user preference (default `false`) on the `/settings` page. `useAnnotations` reads it and passes `createLinter({ policy: { strictSpec } })` so `AND_COPULA_RULE` + `AND_NP_NUDGE_RULE` fire in "Check my Kriolu" when enabled. Mirrors vscode-papia's opt-in.
**Acceptance Criteria:**

- [x] `/settings` exposes a labeled strictSpec toggle, default OFF, persisted with other preferences
- [x] When OFF: `e`-as-and and NP-nudge do not appear in Check results (current behavior preserved)
- [x] When ON: `AND_COPULA` (warning) and `AND_NP_NUDGE` (info) appear
- [x] Setting change re-runs checks (linter re-created with new policy)
- [x] Toggle copy explains the e-copula false-positive trade-off

### FR-006: Correct the `kriolu-audit` skill `ñ` drift

**Description:** `.claude/skills/kriolu-audit/SKILL.md` (description line ~8 and Level-1 forbidden-chars bullet ~41–43) claims `ñ` is caught. Once FR-003 lands the claim becomes true; verify the wording matches reality (ñ = error-level forbidden char) and tighten any remaining inaccuracy (e.g. note li/ni digraphs are wordlist-gated warnings, not errors).
**Acceptance Criteria:**

- [x] SKILL.md `ñ` claims are accurate against the shipped rule set
- [x] No remaining claim of a rule that doesn't exist

### FR-007: Document the TILDE_A consistency decision

**Description:** `TILDE_A` deliberately stays `warning` + no autofix (ã→an is contextual) while sibling `ç`/`õ` are error+autofix. Record this rationale so it doesn't read as an oversight (code comment is already present; ensure it's clear, and note in plan/ADR).
**Acceptance Criteria:**

- [x] Rationale captured in code comment and spec/ADR; no code change to TILDE_A behavior

---

## Constraints

### Performance

- No hard wall-clock budgets in unit tests (CLAUDE.md: gate any perf guard on `process.env.CI`).
- New rules run per-document on each debounced check; `c/q` pattern must use `matchAll` with the shared module-level regex (no per-lint cloning), consistent with existing rules.

### Security

- None (pure text analysis, no I/O or untrusted execution).

### Compatibility

- Additive only: no changes to existing rule IDs, severities (except none here), or the `ALL_ALUPEC_RULES` contract beyond appending.
- New rule IDs follow the `ALUPEC_<FAMILY>_<NAME>` convention.
- Warrants a `@papia/text-cli` minor bump + re-publish (downstream kriolu-proofread pins ≥0.2.0). Bump/publish ceremony is out of scope for the code waves; flagged for the summary.
- skrebe-web settings change must not break existing persisted preferences (additive field, default OFF).

### Dependencies

- `@papia/text-core` (rules), `@papia/text-cli` (surface), `packages/skrebe-web` (settings + useAnnotations), `.claude/skills/kriolu-audit` (doc).
- JS `\b` is ASCII-only — use the existing `UNICODE_WORD_BEFORE`/`unicodeWord` helpers with the `u` flag for all new patterns (project learning `js_word_boundary_ascii_only`).

---

## Out of Scope

- Autofix for `c/q` (deferred per FR-002 defuse-first).
- Lower-tier orthographic gaps from the gap analysis: intervocalic `s→z` voicing, double-consonant collapse (`rr/ss/ll`), silent initial `h`. Future spec.
- The Kriolu plugin extraction itself (Phase 2 of the larger plan).
