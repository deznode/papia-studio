# Tasks 032 — vscode-papia v0.2: Kriolu Detection + CSpell Dictionary

**Spec:** [032-vscode-papia-kriolu-detection](spec.md)
**Plan:** [plan.md](plan.md)

---

## Wave 1 — Detection helper foundation (Workstream A)

### T-01: Create `kriolu-detection.ts` module

**Status:** SELECTED
**Files:**

- `packages/vscode-papia/src/utils/kriolu-detection.ts` (NEW)

**Exports:**

- `type DetectionMode = 'auto' | 'always' | 'never'`
- `function hasKrioluFilename(fsPath: string): boolean` — uses `path.basename` + regex `/(^|\.)kea\.(md|mdx)$/i`.
- `function parseFrontmatterLang(text: string): string | undefined` — slices leading frontmatter via reused `FRONTMATTER_RE`, matches `/^(?:language|lang):\s*([a-z][a-z0-9-]*)\s*$/mi`, returns lowercased value or `undefined`.
- `function isKrioluDocument(input: { fsPath: string; getText: () => string; mode: DetectionMode }): boolean`

**Acceptance:**

- Module exports compile under strict TS.
- No VS Code import — pure helpers.
- Reuses `FRONTMATTER_RE` from `markdown-parser.ts` (re-export or local copy with comment cross-ref).

### T-02: Unit tests for detection

**Status:** SELECTED
**Files:**

- `packages/vscode-papia/src/utils/__tests__/kriolu-detection.test.ts` (NEW)

12 table-driven cases:

| #   | fsPath            | getText()                                   | mode   | Expected                      |
| --- | ----------------- | ------------------------------------------- | ------ | ----------------------------- |
| 1   | `/x/kea.mdx`      | `''`                                        | auto   | true                          |
| 2   | `/x/kea.md`       | `''`                                        | auto   | true                          |
| 3   | `/x/intro.kea.md` | `''`                                        | auto   | true                          |
| 4   | `/x/intro.md`     | `''`                                        | auto   | false                         |
| 5   | `/x/intro.md`     | `'---\nlanguage: kea\n---\n'`               | auto   | true                          |
| 6   | `/x/intro.md`     | `'---\nlang: kea\n---\n'`                   | auto   | true                          |
| 7   | `/x/intro.md`     | `'---\nlanguage: en\n---\n'`                | auto   | false                         |
| 8   | `/x/intro.md`     | `'---\nlanguage: KEA\n---\n'`               | auto   | true (case-insensitive value) |
| 9   | `/x/kea.mdx`      | `''`                                        | never  | false                         |
| 10  | `/x/intro.md`     | `''`                                        | always | true                          |
| 11  | `/x/intro.md`     | `'---\nlanguage: kea\n'` (no closing `---`) | auto   | false                         |
| 12  | `/x/intro.md`     | `'---\r\nlanguage: kea\r\n---\r\n'` (CRLF)  | auto   | true                          |

**Acceptance:** `pnpm -C packages/vscode-papia test` passes; all 12 cases pass.

---

## Wave 2 — Wire detection gate + settings + release scaffolding (Workstream A)

### T-03: Integrate gate into `lint-active.ts`

**Status:** SELECTED
**Files:**

- `packages/vscode-papia/src/commands/lint-active.ts` (MODIFY)

**Changes:**

- Extend `LintActiveDeps` with `resolveDetectionMode: () => DetectionMode`.
- In `lintAndSet` (line 73), after `isSupportedDocument(doc)` returns true, call `isKrioluDocument({ fsPath: doc.uri.fsPath, getText: () => doc.getText(), mode: deps.resolveDetectionMode() })`. On `false`: `collection.delete(doc.uri)` and return.
- In `relintAll` (line 118-122), apply same gate per doc.

**Acceptance:** Existing `lint-active.test.ts` cases still pass after deps shape extended.

### T-04: Integrate gate into `lint-workspace.ts`

**Status:** SELECTED
**Files:**

- `packages/vscode-papia/src/commands/lint-workspace.ts` (MODIFY)

**Changes:**

- Add `resolveDetectionMode: () => DetectionMode` to `LintWorkspaceDeps`.
- Add `skipped: number` to `LintWorkspaceSummary`.
- In worker (line 92), after decoding text, call `isKrioluDocument({ fsPath: uri.fsPath, getText: () => text, mode: deps.resolveDetectionMode() })`. On false: bump `skipped` (need a counter accessible from `onProgress`); skip `setDiagnostics`.
- Update final toasts to surface `skipped` when > 0: `"Linted X/Y files (Z skipped non-Kriolu)"`.

**Acceptance:** Existing `lint-workspace.test.ts` passes; new test asserts `skipped` count.

### T-05: Integrate gate into `extension.ts` + status-bar

**Status:** SELECTED
**Files:**

- `packages/vscode-papia/src/extension.ts` (MODIFY)
- `packages/vscode-papia/src/ui/status-bar.ts` (MODIFY)

**Changes:**

- Add `readDetectionMode()` helper in `extension.ts` (mirrors `readLintOptions`).
- Wire `resolveDetectionMode` into `registerLintActive` and `runLintWorkspace` deps.
- In `alupec.lint` command body (line 67-79), apply gate before lint with `mode === 'always'` bypass.
- In `status-bar.ts`: add optional `isKrioluActive: () => boolean` to `AttachStatusBarOptions` and `StatusBarDeps`. In `refreshStatusBar` (line 108): after the existing language check, if `isKrioluActive` provided and returns false, hide and bail.
- Wire `attachStatusBar` deps with the new predicate.

**Acceptance:** TS compiles; status-bar unit tests pass; new test asserts hidden when `isKrioluActive: () => false`.

### T-06: Add `alupec.detectKriolu` setting

**Status:** SELECTED
**Files:**

- `packages/vscode-papia/package.json` (MODIFY)

**Changes:**

- Add to `contributes.configuration.properties`:
  ```json
  "alupec.detectKriolu": {
    "type": "string",
    "default": "auto",
    "enum": ["auto", "always", "never"],
    "enumDescriptions": [
      "Lint files marked as Kriolu (filename matches *.kea.{md,mdx} or frontmatter language: kea)",
      "Lint every Markdown/MDX file (legacy v0.1.0 behavior)",
      "Disable ALUPEC linting entirely"
    ],
    "description": "Kriolu detection mode for the ALUPEC linter."
  }
  ```
- Bump `version` from `"0.1.0"` to `"0.2.0"`.

**Acceptance:** `pnpm -C packages/vscode-papia build` produces a valid package.json; setting visible in VS Code Settings UI when sideloaded.

### T-07: Update CHANGELOG + README

**Status:** SELECTED
**Files:**

- `packages/vscode-papia/CHANGELOG.md` (MODIFY)
- `packages/vscode-papia/README.md` (MODIFY)

**Changes:**

- CHANGELOG: add `[0.2.0] — 2026-05-03` block under `[Unreleased]` with:
  - **Breaking** subsection: ALUPEC now lints only Kriolu files by default. Set `alupec.detectKriolu: 'always'` to restore v0.1.0 behavior.
  - **Added** subsection: `alupec.detectKriolu` setting; `@papia/cspell-kea` dictionary package.
  - **Changed** subsection: workspace lint surfaces `skipped` count.
- README: add "Detection" section with conventions table; "CSpell coexistence" pointer.

**Acceptance:** Version, date, breaking notice, migration guidance all present.

### T-08: Wave 2 quality gates

**Status:** SELECTED
**Files:** none

**Commands:**

- `pnpm -C packages/vscode-papia test` → green
- `pnpm -C packages/vscode-papia build` → no errors
- `pnpm -C packages/vscode-papia typecheck` → no errors
- `pnpm -C packages/vscode-papia lint` → no errors

**Acceptance:** All commands return exit code 0.

---

## Wave 3 — CSpell dictionary package (Workstream B)

### T-09: Create generator script

**Status:** SELECTED
**Files:**

- `packages/text-core/scripts/build-cspell-dict.mjs` (NEW)

**Behavior:**

- Read `packages/text-core/src/alupec/alupec-wordlist.json`.
- For each entry, collect: `entry.word`, `entry.dialect_variants.badiu[]`, `entry.dialect_variants.sanpajudu[]`, `entry.orthographic_variants[]`.
- Filter out any entry containing `ç`, `ã`, `õ`, `ñ`.
- Lowercase, dedupe via `Set`, sort with `Intl.Collator('pt')`.
- Emit to `packages/cspell-kea/kea.txt` with header `# Generated from @papia/text-core wordlist v<wordlist.version> — do not edit by hand`.

**Acceptance:** Running `node packages/text-core/scripts/build-cspell-dict.mjs` from repo root produces a deterministic kea.txt.

### T-10: Generator unit test

**Status:** SELECTED
**Files:**

- `packages/text-core/scripts/__tests__/build-cspell-dict.test.ts` (NEW)

**Cases:**

- Tiny fixture wordlist with known entries → expected sorted/deduped output.
- Header comment present on line 1.
- No forbidden chars in output.
- Two runs produce identical output.

### T-11: Scaffold `@papia/cspell-kea` package

**Status:** SELECTED
**Files:**

- `packages/cspell-kea/package.json` (NEW)
- `packages/cspell-kea/cspell-ext.json` (NEW)
- `packages/cspell-kea/README.md` (NEW)

**Contents:**

- `package.json`: `name: "@papia/cspell-kea"`, `version: "2.0.0"`, `private: false`, `files: ["kea.txt", "cspell-ext.json"]`, `description`, `repository`, `license` (UNLICENSED for now).
- `cspell-ext.json`: CSpell descriptor naming the dictionary `kea`, path `./kea.txt`.
- `README.md`: usage with `.cspell.json` snippet:
  ```jsonc
  {
    "import": ["@papia/cspell-kea/cspell-ext.json"],
    "overrides": [
      { "filename": "**/{*.kea,kea}.{md,mdx}", "dictionaries": ["kea"] },
    ],
  }
  ```
- Note limitations: proper nouns, neologisms, unverified dialect words may still flag.

### T-12: Generate + commit `kea.txt`

**Status:** SELECTED
**Files:**

- `packages/cspell-kea/kea.txt` (GENERATED, COMMITTED)

**Steps:**

1. Add `"build:cspell-dict": "node scripts/build-cspell-dict.mjs"` to `packages/text-core/package.json`.
2. Run `pnpm -C packages/text-core build:cspell-dict`.
3. Verify ~3000+ lines, sorted, deduped.

### T-13: Cross-link from vscode-papia README

**Status:** SELECTED
**Files:**

- `packages/vscode-papia/README.md` (MODIFY)

**Add:** "CSpell coexistence" subsection pointing at `@papia/cspell-kea`.

---

## Wave 4 — Cross-cutting docs + final gates

### T-14: Spec 031 addendum

**Status:** SELECTED
**Files:**

- `arkhe/specs/031-adr0012-phase2-vscode/spec.md` (MODIFY)

**Add:** "v0.2 Addendum (Spec 032)" section briefly summarizing:

- Detection rules (filename + frontmatter).
- Opt-in default.
- `alupec.detectKriolu` setting.
- CSpell coexistence via `@papia/cspell-kea`.
- Link to [spec 032](../032-vscode-papia-kriolu-detection/spec.md).

### T-15: Wave 4 final quality gates

**Status:** SELECTED
**Files:** none

**Commands:**

- `pnpm test` (all packages) → green
- `pnpm lint` → green
- `pnpm -C packages/vscode-papia package` → produces `vscode-papia-0.2.0.vsix`

**Acceptance:** All exit code 0; VSIX file generated.

### T-16: Manual end-to-end smoke (deferred to user)

**Status:** SELECTED
**Files:** none

**Steps documented for user:**

1. Install the VSIX in a fresh VS Code window.
2. Open `/Users/jcosta/Projects/skola.dev/skola-research/content/courses/intro-python/lessons/01-o-ki-e-python/kea.mdx` → expect diagnostics + status bar visible.
3. Open a regular `README.md` → expect no diagnostics, status bar hidden.
4. Set `alupec.detectKriolu: 'always'` → README.md now lints.

---

## Status Summary

| Wave | Tasks      | Status   |
| ---- | ---------- | -------- |
| 1    | T-01, T-02 | SELECTED |
| 2    | T-03..T-08 | SELECTED |
| 3    | T-09..T-13 | SELECTED |
| 4    | T-14..T-16 | SELECTED |

Total: 16 tasks across 4 waves.
