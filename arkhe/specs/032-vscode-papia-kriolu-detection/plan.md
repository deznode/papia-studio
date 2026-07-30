# Plan 032 — vscode-papia v0.2: Kriolu Detection Gate + CSpell Dictionary

**Spec:** 032-vscode-papia-kriolu-detection
**Status:** In Progress
**Created:** 2026-05-03

---

## Architecture

### Component map

```
┌─ packages/vscode-papia/ ─────────────────────────────────────┐
│                                                              │
│  src/extension.ts                                            │
│   ├─ activate() — wires lintActive, lintWorkspace, statusBar │
│   ├─ alupec.lint command  ──┐                                │
│   └─ readLintOptions()      │                                │
│                             ▼                                │
│  src/utils/kriolu-detection.ts  (NEW)                        │
│   ├─ hasKrioluFilename(fsPath)                               │
│   ├─ parseFrontmatterLang(text)                              │
│   └─ isKrioluDocument({ fsPath, getText, mode })             │
│                             │                                │
│                             ▼ (called by ↓ ↓ ↓)              │
│  src/commands/lint-active.ts                                 │
│   └─ lintAndSet()  + relintAll()                             │
│  src/commands/lint-workspace.ts                              │
│   └─ runLintWorkspace() worker                               │
│  src/ui/status-bar.ts                                        │
│   └─ refreshStatusBar()  (visibility predicate)              │
│                                                              │
└──────────────────────────────────────────────────────────────┘

┌─ packages/text-core/ (existing) ─────────────────────────────┐
│  src/alupec/alupec-wordlist.json   (3193 entries, v2.0.0)    │
│  scripts/build-cspell-dict.mjs     (NEW generator)           │
└──────────────────────────────────────────────────────────────┘

┌─ packages/cspell-kea/ (NEW package) ─────────────────────────┐
│  package.json    @papia/cspell-kea, v2.0.0                   │
│  cspell-ext.json CSpell descriptor                           │
│  kea.txt         Generated word list                         │
│  README.md       Usage instructions                          │
└──────────────────────────────────────────────────────────────┘
```

### Detection logic

```ts
function isKrioluDocument({ fsPath, getText, mode }): boolean {
  if (mode === "never") return false;
  if (mode === "always") return true;
  // mode === 'auto'
  if (hasKrioluFilename(fsPath)) return true; // O(1) regex on basename
  return parseFrontmatterLang(getText()) === "kea"; // O(text length) but bounded
}
```

`hasKrioluFilename` regex: `/(^|\.)kea\.(md|mdx)$/i` against `path.basename(fsPath)`.

- Matches `kea.md`, `kea.mdx`, `intro.kea.md`, `lesson-01.kea.mdx`.

`parseFrontmatterLang`:

1. Reuse `FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/` from `src/adapters/markdown-parser.ts:28`.
2. If matched, search the captured group for `/^(?:language|lang):\s*([a-z][a-z0-9-]*)\s*$/mi`.
3. Return `lower(match[1])` or `undefined`.

### Settings flow

```
VS Code settings  →  vscode.workspace.getConfiguration('alupec').get('detectKriolu')
                  →  readDetectionMode()  (new helper, mirrors readLintOptions)
                  →  passed to isKrioluDocument as `mode`
```

The setting is re-read per lint cycle (consistent with `dialect`, `treatWarningsAsErrors`).

### Status bar visibility

`refreshStatusBar` already hides the item when active editor language isn't md/mdx (line 109-120 of `status-bar.ts`). Add a second predicate: pass an `isKrioluDocument` callback into `attachStatusBar`'s deps; in `auto` mode, hide when the active md/mdx doc isn't Kriolu.

---

## File-by-file changes

### Workstream A — Detection gate (vscode-papia v0.2.0)

**Modify:**

| File                                                   | Change                                                                                                                                                                                                                                                      |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/vscode-papia/package.json`                   | `version: 0.2.0`; add `alupec.detectKriolu` enum config; activation events unchanged.                                                                                                                                                                       |
| `packages/vscode-papia/src/commands/lint-active.ts`    | Inside `lintAndSet` (line 73) call `isKrioluDocument` after `isSupportedDocument`. On false: `collection.delete(doc.uri)` and return. Same in `relintAll` (line 118-122). Update `LintActiveDeps` to require a `resolveDetectionMode: () => DetectionMode`. |
| `packages/vscode-papia/src/commands/lint-workspace.ts` | Inside the worker (line 92), after decoding, gate via `isKrioluDocument`. Add `skipped: number` to `LintWorkspaceSummary`. Update toasts: `"Linted X/Y Kriolu files (Z skipped)"`. Add `resolveDetectionMode` to deps.                                      |
| `packages/vscode-papia/src/extension.ts`               | Inside `alupec.lint` command (line 67-79), apply gate before lint. Wire `resolveDetectionMode` into `registerLintActive` and `runLintWorkspace`. Wire it into `attachStatusBar` deps too.                                                                   |
| `packages/vscode-papia/src/ui/status-bar.ts`           | Extend `StatusBarDeps` with optional `isKrioluActive: () => boolean`. Update `refreshStatusBar` (line 108): hide when supported language but `!isKrioluActive()`. Subscribe to active-editor changes already exists.                                        |
| `packages/vscode-papia/CHANGELOG.md`                   | Add `[0.2.0]` block under `[Unreleased]` with **Breaking** subsection.                                                                                                                                                                                      |
| `packages/vscode-papia/README.md`                      | Add "Detection" section + "CSpell coexistence" pointer.                                                                                                                                                                                                     |

**Create:**

| File                                                                          | Purpose                                                                                |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `packages/vscode-papia/src/utils/kriolu-detection.ts`                         | `hasKrioluFilename`, `parseFrontmatterLang`, `isKrioluDocument`, `DetectionMode` type. |
| `packages/vscode-papia/src/utils/__tests__/kriolu-detection.test.ts`          | 12 table-driven cases (filename × frontmatter × mode).                                 |
| `packages/vscode-papia/src/__tests__/fixtures/kea.mdx`                        | Bare-basename fixture (mirrors skola.dev convention).                                  |
| `packages/vscode-papia/src/__tests__/fixtures/sample.kea.md`                  | Suffix-extension fixture.                                                              |
| `packages/vscode-papia/src/__tests__/fixtures/sample-frontmatter-language.md` | `language: kea` fixture.                                                               |
| `packages/vscode-papia/src/__tests__/fixtures/sample-frontmatter-lang.md`     | `lang: kea` alias fixture.                                                             |
| `packages/vscode-papia/src/__tests__/fixtures/sample-frontmatter-en.md`       | `language: en` (negative) fixture.                                                     |

### Workstream B — CSpell dictionary package

**Modify:**

| File                              | Change                                                                  |
| --------------------------------- | ----------------------------------------------------------------------- |
| `packages/text-core/package.json` | Add `"build:cspell-dict": "node scripts/build-cspell-dict.mjs"` script. |
| `packages/vscode-papia/README.md` | Cross-link to `@papia/cspell-kea`.                                      |

**Create:**

| File                                                             | Purpose                                                  |
| ---------------------------------------------------------------- | -------------------------------------------------------- |
| `packages/text-core/scripts/build-cspell-dict.mjs`               | Reads wordlist, flattens variants, writes `kea.txt`.     |
| `packages/text-core/scripts/__tests__/build-cspell-dict.test.ts` | Asserts deterministic output, dedup, no forbidden chars. |
| `packages/cspell-kea/package.json`                               | `@papia/cspell-kea`, v2.0.0, `private: false`.           |
| `packages/cspell-kea/cspell-ext.json`                            | CSpell descriptor (`name: kea`, `path: ./kea.txt`).      |
| `packages/cspell-kea/kea.txt`                                    | Generated and committed.                                 |
| `packages/cspell-kea/README.md`                                  | Usage with `.cspell.json` snippet.                       |

### Workstream C — Spec / docs cross-cutting

**Modify:**

| File                                            | Change                                           |
| ----------------------------------------------- | ------------------------------------------------ |
| `arkhe/specs/031-adr0012-phase2-vscode/spec.md` | Add "v0.2 Addendum" section linking to spec 032. |

---

## Reusable existing code

- `FRONTMATTER_RE` at `packages/vscode-papia/src/adapters/markdown-parser.ts:28` — reuse for slicing the YAML block.
- `isSupportedDocument` at `packages/vscode-papia/src/commands/lint-active.ts:45-47` — keep semantically pure; new gate composes on top.
- `LintWorkspaceSummary` at `packages/vscode-papia/src/commands/lint-workspace.ts:39-45` — extend with `skipped`.
- `readLintOptions` at `packages/vscode-papia/src/extension.ts:222-230` — pattern for resolving settings; add a parallel `readDetectionMode`.
- `refreshStatusBar` visibility logic at `packages/vscode-papia/src/ui/status-bar.ts:108-120` — extend rather than replace.
- ALUPEC wordlist at `packages/text-core/src/alupec/alupec-wordlist.json` (v2.0.0, 3193 entries).

---

## Testing strategy

### Unit (Workstream A) — `kriolu-detection.test.ts`

12 table-driven cases as defined in the spec. All pure functions, no VS Code API mocking required.

### Integration (Workstream A)

- `lint-active.test.ts` (extend existing) — non-Kriolu doc → `lintText` not called, `collection.delete` called.
- `lint-workspace.test.ts` (extend existing) — mixed-file fixture; only Kriolu files linted; summary `skipped > 0`.
- `status-bar.test.ts` (extend existing) — non-Kriolu md doc → status item hidden.

### Unit (Workstream B) — `build-cspell-dict.test.ts`

- Tiny fixture wordlist → expected sorted/deduped output.
- Header line present.
- No forbidden chars (`ç`, `ã`, `õ`, `ñ`).
- Deterministic across two runs.

### End-to-end manual verification

1. `pnpm -C packages/vscode-papia build && pnpm -C packages/vscode-papia test` → green.
2. `pnpm -C packages/vscode-papia package` → produces `vscode-papia-0.2.0.vsix`.
3. Install VSIX in VS Code; open the skola.dev fixture (`kea.mdx`) → diagnostics + status bar visible.
4. Open a regular `README.md` in same workspace → no diagnostics, status bar hidden.
5. Set `alupec.detectKriolu: 'always'` → README.md now lints.
6. `pnpm -C packages/text-core build:cspell-dict` → emits `packages/cspell-kea/kea.txt` with ~3000+ lines.

---

## Sequencing

1. **Wave 1** — Workstream A foundation: `kriolu-detection.ts` + unit tests. Self-contained pure module.
2. **Wave 2** — Workstream A wiring: integrate gate into `lint-active`, `lint-workspace`, `extension.ts`, `status-bar`. Add `alupec.detectKriolu` setting. Update CHANGELOG, README, version bump. Run full test + build.
3. **Wave 3** — Workstream B: generator script + tests. Scaffold `@papia/cspell-kea` package. Generate and commit `kea.txt`. Write README.
4. **Wave 4** — Cross-cutting: spec 031 addendum. Final lint + test + build sweep.

Workstream A (Waves 1+2) ships independently of Workstream B (Wave 3). Both required for spec completion.

---

## Risk register

| Risk                                                                                | Mitigation                                                                                         |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Existing `vscode-papia` users in Kriolu-only repos see lint disappear after upgrade | Document `alupec.detectKriolu: 'always'` rollback in CHANGELOG migration notes; surface in README. |
| Frontmatter regex misses edge cases (CRLF, missing trailing `---`)                  | Test cases cover both; conservative behavior is "not Kriolu" → no false positives.                 |
| Wordlist contains entries with forbidden chars (audit gap)                          | Generator filters them out; test asserts.                                                          |
| `Intl.Collator('pt')` sort order non-deterministic across Node versions             | Test asserts deterministic across two runs in same process; document Node version dependency.      |
| `@papia/cspell-kea` workspace consumption breaks for non-monorepo users             | Acceptable; out of scope for v1. Defer registry publish until requested.                           |

---

## Rollback

Two levers:

1. **Setting**: `alupec.detectKriolu: 'always'` reproduces v0.1.0 lint scope.
2. **Version**: pin to `vscode-papia-0.1.0.vsix` from GitHub Releases.
