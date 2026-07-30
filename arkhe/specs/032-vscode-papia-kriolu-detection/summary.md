# Spec 032 — Implementation Summary

**Spec:** [032-vscode-papia-kriolu-detection](spec.md)
**Plan:** [plan.md](plan.md)
**Tasks:** [tasks.md](tasks.md)
**Status:** Code-complete (2026-05-03). Pending operator manual smoke + tag.

---

## What shipped

### vscode-papia v0.2.0 (Workstream A)

- **Detection helper** at `packages/vscode-papia/src/utils/kriolu-detection.ts` — pure module, no VS Code dependency.
  - `hasKrioluFilename(fsPath)` — regex `/(^|\.)kea\.(md|mdx)$/i` on basename. Matches both `kea.mdx` (per-lesson) and `intro.kea.mdx` (suffix).
  - `parseFrontmatterLang(text)` — slices YAML frontmatter via reused regex, then matches `language:`/`lang:` (case-insensitive on key, lowercased value, no new dependency).
  - `isKrioluDocument({ fsPath, getText, mode })` — short-circuits on filename, falls back to frontmatter; respects `mode` overrides.
- **Gate wired into 3 entry points:**
  - `lint-active.ts` — live linting (open/change/save)
  - `lint-workspace.ts` — bulk lint command (with new `skipped` count in summary)
  - `extension.ts` — `alupec.lint` manual command
- **Status bar** — accepts an `isKrioluActive` predicate; hides for non-Kriolu docs in `auto` mode.
- **New setting** — `alupec.detectKriolu`: `'auto' | 'always' | 'never'`, default `auto`. `always` reproduces v0.1.0 behavior.
- **Version bumped** → `0.2.0`. CHANGELOG and README updated with Detection + CSpell coexistence sections.
- **VSIX built** → `packages/vscode-papia/vscode-papia-0.2.0.vsix` (145.6 KB).

### @papia/cspell-kea v2.0.0 (Workstream B)

- **Generator** at `packages/text-core/scripts/build-cspell-dict.mjs` — flattens word + dialect_variants + orthographic_variants from the ALUPEC wordlist, lowercases, dedupes via Set, sorts via `Intl.Collator('pt')`, drops entries with forbidden chars (ç, ã, õ, ñ).
- **Generator script** wired as `pnpm -C packages/text-core build:cspell-dict`.
- **Dictionary file** at `packages/cspell-kea/kea.txt` — **3265 entries** committed. Header comment names source wordlist version (`v2.0.0`).
- **Workspace package** scaffolded at `packages/cspell-kea/` with `package.json` (`@papia/cspell-kea`, v2.0.0, `private: false`), `cspell-ext.json` CSpell descriptor, and a usage README.

### Cross-cutting (Workstream C)

- `arkhe/specs/031-adr0012-phase2-vscode/spec.md` — appended a "v0.2 Addendum" section linking to spec 032.

---

## Test coverage added

### Detection helper (Wave 1)

- **43 unit tests** in `kriolu-detection.test.ts` covering:
  - 8 positive filenames (bare `kea.md`, `kea.mdx`, suffix `*.kea.{md,mdx}`, deep paths, mixed case)
  - 8 negative filenames (`intro.md`, `kea-words.md`, `akea.md`, `kea.txt`, etc.)
  - 11 frontmatter parsing cases (both keys, CRLF, malformed, multiple-fields, case)
  - 12 table-driven `isKrioluDocument` cases × all three modes
  - 3 short-circuit assertions (don't call `getText` when not needed)

### Lint integration (Wave 2)

- **3 new tests in `lint-active.test.ts`** — auto mode skip, filename match, frontmatter match. Updated 7 existing call sites with `resolveDetectionMode` dep.
- **2 new tests in `lint-workspace.test.ts`** — mixed-file workspace with skipped count, `never` mode disables entirely.

### Generator (Wave 3)

- **9 unit tests in `build-cspell-dict.test.ts`** — header, lowercasing, dedup, forbidden-char filtering, variant flattening, determinism, empty input, malformed entries, sorted order. Wired vitest config to include `scripts/**/*.test.ts`.

---

## Quality gates (final)

| Gate                                           | Result                                                                          |
| ---------------------------------------------- | ------------------------------------------------------------------------------- |
| `pnpm -C packages/vscode-papia test`           | 186/186 passed                                                                  |
| `pnpm -C packages/vscode-papia typecheck`      | clean                                                                           |
| `pnpm -C packages/vscode-papia lint`           | clean                                                                           |
| `pnpm -C packages/vscode-papia build`          | dist/extension.js (1.0 MB; matches v0.1.0)                                      |
| `pnpm -C packages/vscode-papia package`        | `vscode-papia-0.2.0.vsix` (145.6 KB)                                            |
| `pnpm -C packages/text-core test`              | 474/474 passed (incl. 9 new)                                                    |
| `pnpm -C packages/text-core lint`              | clean                                                                           |
| `pnpm -C packages/text-core build:cspell-dict` | 3265 entries, deterministic                                                     |
| `pnpm test` (all packages)                     | 1028 tests pass across text-core, llm-core, vscode-papia, skrebe-web, inference |

---

## Manual verification handed to operator

1. Install the VSIX in a fresh VS Code window:
   ```sh
   code --install-extension packages/vscode-papia/vscode-papia-0.2.0.vsix
   ```
2. Open the real-world fixture: `/Users/jcosta/Projects/skola.dev/skola-research/content/courses/intro-python/lessons/01-o-ki-e-python/kea.mdx`. **Expected:** ALUPEC diagnostics appear; status bar shows ALUPEC item.
3. Open a regular `README.md` in the same workspace. **Expected:** no diagnostics, status bar item hidden.
4. In settings, set `"alupec.detectKriolu": "always"`. **Expected:** README.md now lints.
5. Drop a `.cspell.json` in a Kriolu workspace:
   ```jsonc
   {
     "import": ["@papia/cspell-kea/cspell-ext.json"],
     "overrides": [
       { "filename": "**/{*.kea,kea}.{md,mdx}", "dictionaries": ["kea"] },
     ],
   }
   ```
   Open `kea.mdx`. **Expected:** CSpell stops flagging valid Kriolu words like "diskubri", "Kabu", "morabeza".

---

## Files changed

**Created (12):**

- `packages/vscode-papia/src/utils/kriolu-detection.ts`
- `packages/vscode-papia/src/utils/__tests__/kriolu-detection.test.ts`
- `packages/text-core/scripts/build-cspell-dict.mjs`
- `packages/text-core/scripts/__tests__/build-cspell-dict.test.ts`
- `packages/cspell-kea/package.json`
- `packages/cspell-kea/cspell-ext.json`
- `packages/cspell-kea/kea.txt`
- `packages/cspell-kea/README.md`
- `arkhe/specs/032-vscode-papia-kriolu-detection/spec.md`
- `arkhe/specs/032-vscode-papia-kriolu-detection/plan.md`
- `arkhe/specs/032-vscode-papia-kriolu-detection/tasks.md`
- `arkhe/specs/032-vscode-papia-kriolu-detection/summary.md` (this file)

**Modified (8):**

- `packages/vscode-papia/package.json` — version bump + new setting
- `packages/vscode-papia/src/commands/lint-active.ts` — gate + new dep
- `packages/vscode-papia/src/commands/lint-workspace.ts` — gate + skipped count
- `packages/vscode-papia/src/extension.ts` — readDetectionMode + lint gate + status bar wiring
- `packages/vscode-papia/src/ui/status-bar.ts` — isKrioluActive predicate
- `packages/vscode-papia/src/commands/__tests__/lint-active.test.ts` — dep updates + new tests
- `packages/vscode-papia/src/commands/__tests__/lint-workspace.test.ts` — dep updates + new tests
- `packages/vscode-papia/CHANGELOG.md` — [0.2.0] block
- `packages/vscode-papia/README.md` — Detection + CSpell sections + new setting row
- `packages/text-core/package.json` — `build:cspell-dict` script
- `packages/text-core/vitest.config.ts` — include `scripts/**/*.test.ts`
- `arkhe/specs/031-adr0012-phase2-vscode/spec.md` — v0.2 addendum

---

## Open follow-ups

- **Operator smoke test** — install VSIX, validate against skola.dev fixture, verify CSpell coexistence flow.
- **Tag + release** — once smoke passes, follow `RELEASING.md` dual-track scheme for `vscode-papia-v0.2.0`.
- **Future: npm publish for `@papia/cspell-kea`** — deferred per spec; consider once an external user requests `pnpm add -D @papia/cspell-kea`.
- **Future: auto-configure command** — `ALUPEC: Configure CSpell coexistence` (deferred per spec).

---

## Notes

- `language:` is the canonical frontmatter key (matches existing skola.dev / nosilha content). `lang:` is accepted as an alias for ISO-639 familiarity.
- Detection respects `noUncheckedIndexedAccess` (regex match groups checked before use).
- Generator runs in plain Node (no transpile step). Test imports the `.mjs` via vitest's ESM support; `// @ts-expect-error` suppresses the missing-types warning since the script intentionally has no `.d.ts`.
- CSpell warnings on `tasks.md` itself ("papia", "Kriolu", "frontmatter") will be silenced once the user wires `@papia/cspell-kea` into their own `.cspell.json` — meta-validation that the dictionary works.
