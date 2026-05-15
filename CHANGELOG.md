# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.12.0] - 2026-05-14

### Added

- **`papia.vscode@0.3.0` published — cspell vocabulary integration** (spec 039, [#88](../../pull/88), 2026-05-14): vscode-papia now reads a workspace-root `papia.vocabulary.txt`, surfaces unknown-Kriolu-word quick fixes via a new `CspellCodeActionProvider` ("Add to project vocabulary" / "Suggest upstream"), auto-patches `.cspell.json` to import `@papia/cspell-kea/cspell-ext.json` and activate the `kea` dictionary (`CspellConfigPatcher`), and ships a guided `CspellSetupPrompt` that detects the user's package manager (pnpm/npm via `PackageManager`) and installs the dictionary one-shot. "Suggest upstream" prefills a GitHub Issue on `deznode/papia-studio` via `UpstreamIssueUrl` for vocabulary curation. New ADR-0014 documents the normative-glossary vs descriptive-vocabulary split. 300/300 tests. Seven release blockers caught in pre-publish smoke (squashed into #88): **Run A (5)** — esbuild `mainFields: ["module", "main"]` to dodge `jsonc-parser`'s lazy CJS `require` that esbuild's CJS bundler can't statically resolve (extension failed to activate with `Cannot find module './impl/format'`); `WorkspaceEdit.insert` silently no-ops on non-existent URIs (swapped to `edit.createFile({ contents })` in both `cspell-config-patcher.ts` and `vocabulary-file.ts`); `@papia/cspell-kea`'s `cspell-ext.json` only defines the `kea` dictionary without activating it (`ensureCspellKeaImport` now also pushes `"kea"` to `dictionaries`); a duplicate `cSpell.addWordToWorkspaceDictionary` raced the atomic WorkspaceEdit and produced unsorted/dup contents like `Mezi/Zabukadu/Mezi` (removed — cSpell's FileSystemWatcher already reloads on change); **Run B step 25 (2)** — `vscode.env.openExternal` returns `Promise<boolean>` rather than throwing when the OS trust prompt is dismissed (capture the boolean, surface the existing "Could not open browser" fallback toast); `%23%23` corruption in the prefilled GitHub Issue body because `#` is the URL fragment delimiter and double-encodes through openExternal's URI round-trip on macOS (switched section labels from `## Section` to `**bold**`, added a guard test asserting the body template contains no `#`). Root cause for the entire Run A bundle: unit tests mocked `applyEdit` as `() => true`, so every "create new file" code path passed CI but failed in real VS Code — integration tests against real `WorkspaceEdit` semantics are a follow-up. Refactor pass (`69b65ed`): extracted `truncate.ts` + `describe-error.ts` shared utilities, consolidated `installArgv` → `installCommand`, removed dead identical-branch `if/else` in `addWordToVocabulary`, hoisted repeated `priorText.split('\n')` calls; -30 LOC. Companion README fix (`ec93449`) repaired a single-character ADR-0013 path mismatch (`-rule.md` → `-design.md`).
- **Sonu umbrella mark — Papia Studio rebrand iteration** (bundled in [#88](../../pull/88)): new `SonuMark` (solid for chip/favicon, outline for hero) and `SonuLive` (animated recording variant, respects `prefers-reduced-motion`) components in `packages/skrebe-web/src/components/icons/`. Wired into five surfaces — favicon (`app/icon.svg`, solid Sonu D at 64×64), marketing header (replaces `SkrebeIcon`), Papia ASR page header (replaces `PapiaIcon`), Papia ASR tool card in `marketing/tools.ts`, and the record button (`SonuMark` / `SonuLive` swap lucide `Mic` / `Square` inside the existing 6-state machine, preserving state, microcopy, decorative ring, keyboard handlers, and Whisper pipeline). Authored-but-unused `WordmarkWithFlag` (wordmark + 4:1:1 CV flag bar) ships alongside. Three new flag-chrome CSS tokens (`--flag-blue` / `--flag-gold` / `--flag-red`) reserved as brand-invariant across light/dark. Orphan `.animate-recording-pulse` class and `@keyframes recording-pulse` block removed from `globals.css` (`SonuLive` ships its own animation + `prefers-reduced-motion` clause). PR-review followup: scope `SonuLive` pause state per instance — the inline `<style>` block inside the SVG was not scoped to the SVG node, so the conditional `.sonu-bar, .sonu-cursor { animation-play-state: paused }` rule matched every `SonuLive` on the page (one paused instance froze every active instance); moved `animationPlayState` inline on each animated element. Design rationale at `docs/skrebe/10-product/sonu-rebrand.md`.
- **CI-driven npm publish via OIDC Trusted Publishing** (`4344c46`, `3e6850b`, `dfe6f4b`, 2026-05-14): replaces the two manual `npm login` + `pnpm publish` runbooks with tag-triggered GitHub Actions workflows for `@papia/cspell-kea` (`.github/workflows/release-cspell-kea.yml`) and `@papia/text-cli` (`.github/workflows/release-text-cli.yml`). Each workflow verifies the pushed tag matches `package.json` version, runs package-specific guards (cspell-kea regenerates `kea.txt` to catch wordlist drift; text-cli runs the vitest suite), publishes to npm without `NPM_TOKEN` — GitHub mints a short-lived OIDC token per workflow run, npm exchanges it via per-package Trusted Publishing config configured on the npm side — and creates a draft GitHub release. New `scripts/release-audit.sh` (`pnpm release:audit`) iterates publishable packages and reports local-vs-published version, tag presence, and source commits since last tag; exits 1 on drift. `RELEASING.md` rewritten: dropped the two manual npm runbooks in favor of a single CI-driven flow section + Trusted Publishing operator setup; `NPM_TOKEN` repo secret no longer used and can be deleted. `--provenance` is intentionally OFF on both workflows (`dfe6f4b`): npm 422-rejects provenance attestations from private source repos (`Unsupported GitHub Actions source repository visibility: "private". Only public source repositories are supported when publishing with provenance.`) — the OIDC token exchange itself works fine on private repos, only the optional `--provenance` flag is gated on public visibility. Re-enable in both ymls (NOTE comments flag the spot) when the repo flips public. Motivation surfaced during this release week: `text-cli-v0.1.1` got published to npm without a matching git tag because the manual runbook had no tag automation, and cspell-kea's npm README was stale (caught only when the user pushed back). `RELEASING.md` lines 79/115 had already anticipated these workflows.
- **`@papia/cspell-kea@2.0.1` / `@2.0.2` published to npm** (`f53b70b`, `a465baa`, 2026-05-14): `2.0.1` repoints the npm-rendered README's vscode-papia link from the 404ing Marketplace URL to the deznode GitHub repo path (vscode-papia is sideload-only while the repo is private; the link unbreaks together with the other `deznode/papia-studio` links on the public flip). `2.0.2` is a deliberate no-op canary cut to validate the new OIDC Trusted Publishing pipeline end-to-end via run [25892776789](../../actions/runs/25892776789) — every step (OIDC token mint, tag-verify, wordlist drift check, dry-run pack) passed cleanly, and the canary surfaced the private-repo provenance rejection that became `dfe6f4b`.
- **Skrebe `NewBundleButton` split-menu in home header** (spec 2026-05-13, 12 commits `c7f0e3e` → `7341d15`): replaces the three desktop header buttons (Open folder, Import, + New) with a single unified split button — the body creates a new document, the caret reveals a dropdown with Open folder + Import. Open folder stays visible-but-disabled with a tooltip when the File System Access API is unsupported or a folder is already mounted, so it remains discoverable across browsers; Import shows a spinner and disables itself while importing. Built TDD across nine implementation tasks: closed-state markup, body-click coverage, caret toggle, menu-item click handlers + auto-close, FS-disabled state, import-progress state, outside-click close, Escape close + focus restore, keyboard arrow navigation. Wired into `Home` (`fc63b66`), dead `OpenFolderButton` export removed (`49034ff`). Refactor pass (`7341d15`) extracted `MenuItem`, switched to the `cn()` helper, and stabilized the click-outside handler ref. Mobile untouched.
- **`skrebe-web` Next.js `images.remotePatterns` for Clerk + Google avatars** (`a579aae`): adds `img.clerk.com` and `lh3.googleusercontent.com` to the `next.config.ts` allowlist so user-profile avatars served by Clerk and Google OAuth render via `next/image` without runtime errors.
- **`@papia/cspell-kea@2.0.0` published to npm** (2026-05-13): first public npm release of the CSpell-compatible Cape Verdean Kriolu dictionary. Ships `kea.txt` (3267 entries from ALUPEC wordlist v2.0.0, including new `i`/`y` "and" conjunctions from spec 038), `cspell-ext.json`, `README.md`, `CHANGELOG.md`, `LICENSE`. Mirrors the text-cli@0.1.0 publish posture: `repository` / `homepage` fields stripped from `package.json` to avoid npm-side 404s against the still-private repo (restore when repo flips public); `publishConfig.access=public` added; new per-package `CHANGELOG.md`; `RELEASING.md` extended with cspell-kea recipe and TODO updated to cover both packages. Tag `cspell-kea-v2.0.0`. Use case: any team writing Kriolu markdown with CSpell can now `npm install -D @papia/cspell-kea` and import `@papia/cspell-kea/cspell-ext.json` from `.cspell.json` to stop spell-checker noise — independent of any other Papia tool.
- **`packages/cspell-kea/kea.txt` regenerated for wordlist v2.0.0 propagation** (`1f9b3b9`): PR #87 (spec 038) added `ku`/`y`/`i` to `alupec-wordlist.json` but didn't re-run `pnpm -C packages/text-core build:cspell-dict`, so the committed dictionary was missing `i` and `y`. Brought from 3265 → 3267 entries. Required before publishing to npm so the tarball reflects the canonical wordlist; also closes the vscode-papia Kriolu-detection gap where files using the new conjunctions would have scored slightly lower.
- **Spec 038 — ALUPEC "and" Conjunction Rule** ([#87](../../pull/87)): Replace the linguistically-incorrect `ALUPEC_FUNC_I_TO_E` autofix (`i`→`e`) with two info-severity rules. `AND_CONSISTENCY_RULE` (default-on, document-scoped, parser-aware skips for code fences / inline code / frontmatter) fires on intra-doc inconsistency between `i`/`e`/`y` for "and". `AND_SPEC_RULE` (opt-in via new `alupec.strictSpec: true` config flag) nudges `ku` for NP coordination per APiCS Brava survey and hard-flags `e` for "and" — copula homonymy: `e`/`é` is the 3-sg copula "is", so the deleted autofix had been flipping meaning of `Fásil di lé i skrebi` "easy to read **and** write" → `Fásil di lé e skrebi` "easy to read **is** write". New ADR-0013 documents the 4-form landscape (`ku`/`y`/`i`/`e`). New `alupec.strictSpec` config knob is additive in `papiaConfigSchema` (no version bump), surfaced as a VS Code setting (default `false`), with `papia.config.json` value taking precedence over the setting. Wordlist v2.0.0 adds `ku`/`y`/`i` as `pos:conj` (deliberately excludes `e` as conjunction). LLM prompt `alupec-rules.ts:10` rewritten + 2 new few-shot examples (gp-019 NP→ku, gp-020 clausal→y/i). Cross-module: `text-core` rules + config, `llm-core` prompt + snapshot + examples, `vscode-papia` loader/extension/lint-active + new `adapters/diagnostic-adapter.ts`. Validation: 613/613 text-core, 201/201 vscode-papia, 53/53 llm-core, 18/20 LLM regression (both new pairs PASS).
- **`@papia/text-cli@0.1.0` published to npm** (`402c17c`): first public npm release — [`@papia/text-cli`](https://www.npmjs.com/package/@papia/text-cli) — via tag `text-cli-v0.1.0`. Tarball 82 KB / 6 files, signed with npm provenance. Smoke-tested: `papia --version` → `0.1.0`, lint flags forbidden diacritics (`ç`, `ã`) with exit 1. Repo stayed PRIVATE for this publish; `repository` / `bugs` / `homepage` fields stripped from `package.json` pre-publish to avoid npm-side 404s (restore after repo flips public, then cut `v0.1.2`).
- **`@papia/text-cli@0.1.1`** (`0642879`): JSON reporter now emits per-diagnostic editor URLs when `--editor` or `--editor-url-template` is set. Each diagnostic gets an optional `editors: { skrebe?, vscode?, finder?, custom?: string[] }` field. Lets downstream consumers (skola.dev pipeline-app, future LSP, CI gates) read deep-link URLs from JSON without re-implementing the URL builders. The `editors` field is omitted entirely when no editor flags are passed, preserving byte-identical output for existing JSON consumers. `--editor` now applies to `--reporter=json` (previously markdown-only). The pretty reporter still warns on no-effect editor flags; JSON reporter no longer does.
- **Brand-mark refresh** (14 commits `2ec863a` → `64d05b9`, 2026-05-12 evening): 8 product-icon redesigns in `packages/skrebe-web/src/components/icons/` with consistent geometry + gold accent — `SkrebeIcon` (pencil-tip K), `PapiaIcon` (waveform silhouette), `DictionaryIcon` (open book + gold ribbon), `CliIcon` (prompt chevron + gold caret), `VsCodeIcon` (brackets + gold quick-fix bolt), `CspellIcon` (Abc + gold checkmark). Product marks wired into `ToolCard` (via new `marketing/tools.ts` config; scatter fix via inline transform), marketing header (`MarketingHeader` Skrebe-K tile), and `DictionaryPage` (replaces emoji in AppHeader). PWA + brand assets shipped: `apple-icon.png` (180×180 pencil-tip K, originally `apple-touch-icon.png` renamed to Next.js convention in `64d05b9` so Next.js auto-emits the `<link rel="apple-touch-icon">` tag), `manifest.webmanifest` (theme color + icons), `opengraph-image.tsx` (1200×630 Skrebe tile + wordmark, server-rendered via Next.js OG image generation), updated `src/app/icon.svg`. Design: `docs/superpowers/specs/2026-05-12-papia-studio-brand-refresh-design.md` (208 L); plan: `docs/superpowers/plans/2026-05-12-papia-studio-brand-refresh.md` (1320 L).
- **Skrebe Deep-Link Contract — Waves A/B/C** ([#85](../../pull/85)): cross-consumer Skrebe URL helper, path-aware FS-mode resolution, and `papia` CLI native deep-link emission. Closes a cross-repo coupling discovered in skola.dev spec 031 (Kriolu proofread) where pipeline-app's `kriolu-report.md` emitted `/editor/<basename>?file=<relpath>` URLs that Skrebe's `FilesystemStorageAdapter.load()` couldn't resolve for nested files — every nested deep-link returned "Document not found" while the same files appeared correctly in the recursive `<FileTree/>` listing.
  - **Wave A — `@papia/text-core/deep-link` module:** new exports `buildSkrebeEditorUrl`, `buildSkrebeEditorPath` (origin-less variant), `parseSkrebeEditorUrl`, `buildVSCodeUrl`, `buildFinderUrl`. Strict `ParsedSkrebeUrl` typing with `filePath` marked untrusted input. Degenerate-basename hardening rejects empty basenames after `.md`/`.mdx` stripping. skrebe-web's `active-file` reads now route through `parseSkrebeEditorUrl`; dev-only warn on malformed `/editor/` URLs. Contract published at `docs/skrebe/20-architecture/deep-link-contract.md`.
  - **Wave B — Path-aware FS-mode resolution:** `StorageAdapter` gains `loadByPath()` plus path-aware `save` / `delete` / `rename`; editor `[id]/page.tsx` rewritten to resolve bundles via `?file=` when present with unified `FileTree` nav. IDB-mode receives a non-blocking "Deep-link requires filesystem mode" toast deferred one paint frame via new `IdbDeepLinkFallbackToast` component. Asymmetric extension-cleanup regression locked in `fs-adapter.test.ts`. **Latent silent-data-divergence bug fixed as side-effect:** `handleSelectFile` previously branched on `path.includes("/")` so a nested-file `FileTree` click updated `?file=` but left `bundleId` pointing at the wrong root-level bundle — editor presented that bundle's sidecar / review log / glossary while autosave wrote nested-file bytes (pre-existing, independent of deep-links).
  - **Wave C — `papia` CLI native deep-link emission:** new `editor-registry`, `markdown`, and `template` reporters in `@papia/text-cli` with `--editor=<name>` (named registry, includes `skrebe`) and `--editor-url-template=<template>` (escape hatch) flag pair. Pipeline-app sheds its hand-rolled URL emitter.
  - **Non-goals deferred:** cross-directory rename/move UX, path-as-identity migration of existing IDB bundles, `meta.path` persistence in `.papia.json` sidecars (in-memory only), multi-root workspace, vscode-papia URL emission (joins helper consumers only if/when it grows that feature).
- **`@papia/text-cli` npm publish-prep** ([#79](../../pull/79)): package flipped from `private: true` to public (`publishConfig.access: public`), MIT-relicensed (text-cli + bundled `@papia/text-core` / `@papia/llm-core`, since tsup inlines both into `dist/cli.js`), npm metadata added (license, repository, bugs, homepage, keywords for discoverability). New `packages/text-cli/CHANGELOG.md` (Keep-a-Changelog) with v0.1.0 entry. README install flipped from "future npm release" to actual `npm install -g @papia/text-cli`. `RELEASING.md` extended with text-cli row in 'What ships' table + manual ceremony commands. Tarball slimmed via explicit `files: ["dist/cli.js", ...]` whitelist (was `["dist"]`) excluding the 2.5 MB `cli.js.map` — final tarball **192 KB → 82 KB packed (-57%), 6 files**. Workflow automation deferred; first publish runs manual.
- `papia-studio-design` Claude Code skill (`.claude/skills/papia-studio-design/`) — design tokens (colors, typography, spacing, shadows, radii), 13 HTML component previews (buttons, inputs, cards, badges, lint decorations, etc.), Papia brand assets (wordmark, icon, CV flag, cultural symbols), and 3 UI kits (Papia ASR recording interface, Skrebe document editor, marketing landing). Design philosophy: Obsidian Light + Linear (minimal, content-first, keyboard-native).

### Fixed

- **Root README — license link + vscode-papia reference** (`ec14b39`, 2026-05-13): repaired the `LICENSE` anchor in the licensing section and reworked the vscode-papia callout to reflect its sideload-only status while `deznode/papia-studio` is private (link will flip back to the Marketplace URL together with the cspell-kea README on public flip).
- **GLO-002 `Cmd+Shift+K` data-loss in editor** (`fff246a`, `e309610`): the window-level handler from PR #32 silently lost user data — CodeMirror's `standardKeymap` binds `Mod-Shift-k` to `deleteLine`, which fires before the event bubbles to `window`, so every press of the chord with a selection deleted the line, collapsed the selection, and opened an empty form (every chord press was a destructive no-op). Fixed by binding inside `createEditorExtensions` at `Prec.highest` so it overrides `deleteLine` and reads the live selection from the focused view; per-side callbacks (`onSourceAddToGlossary` / `onTargetAddToGlossary`) plumbed through `EditorView` → `SplitView` → `Editor`; broken window listener removed. Followup `e309610` consolidates the two side-specific handlers into a unified `handleAddToGlossary(side, selection)` and moves callback-ref-current assignments out of render into a `useEffect` to satisfy `react-hooks/refs` (eslint-config-next@16) under the repo's `--max-warnings=0` policy. End-to-end verified via `playwright-cli` (target/source/no-selection prefill paths, line preserved, Cmd+K wordlist regression clean); 536 vitest tests pass.

### Changed

- **Root `prettier` + `commitlint` via lefthook** (`77ba3d5`, 2026-05-14): canonical `.prettierrc` + `.prettierignore` at the workspace root with a consolidated lefthook prettier hook covering every package (per-file config resolution still picks up skrebe-web's local `.prettierrc` so the Tailwind class-sort plugin continues to apply); `@commitlint/cli` wired into a `commit-msg` hook enforcing Conventional Commits, scope-enum mirrors existing history (`skrebe-web`, `text-core`, `text-cli`, `llm-core`, `vscode-papia`, `cspell-kea`, `release`, `ci`, `docs`, `deps`, `repo`, …). Format drift across the existing tree left untouched — one-shot sweep deferred to a separate branch.
- **License: MIT relicense expanded to root + cspell-kea + vscode-papia** (`a416194`): root `LICENSE` added; `packages/cspell-kea/LICENSE` + `packages/vscode-papia/LICENSE` added; license field flipped `UNLICENSED` → `MIT` in root + cspell-kea + vscode-papia `package.json`. (text-cli / text-core / llm-core were already MIT from PR #79.) Prep for repo public flip + npm publish.

## [0.11.0] - 2026-05-08

### Added

- **Papia Studio marketing landing** (spec 037, [#77](../../pull/77)): new `(marketing)` route group at `/` with a Kriolu-led hero ("Bu ta papia. Nu ta skrebe."), a scattered→snap `ToolGrid` surfacing six tools (Skrebe, Papia ASR, Dictionary, papia CLI, vscode-papia, cspell-kea) with audience badges + per-tool CTAs, and shared `MarketingHeader` + `Footer`. The Skrebe app moves to `/skrebe` under a new `(app)` route group; per-route `metadata.title` exports drive `Skrebe — Papia Studio` / `Papia ASR — Papia Studio` document titles. Tailwind v4 individual-`translate` / `rotate` reset for `prefers-reduced-motion` + mobile static stack; internal CTAs use Next.js `<Link>`; external links hardened with `rel="noopener noreferrer"`. Local-mode Clerk `auth()` crash on `/` guarded.
- **ASR → Skrebe handoff** — New "Open in Editor" button on the Papia ASR transcript panel creates a target-only `.papia.json` bundle from the transcript and navigates to the editor. Bundles created this way carry `meta.source = "asr"` for future audio-attach features. Audio blob is discarded in v1 (the existing "Download Audio" button still works). Closes Papia ASR backlog Theme 6.

### Changed

- `idb-adapter` test suite: simplified `NotSupportedError` assertions for `listFiles` / `readFile` / `writeFile` / `statFile` — uses `await expect(...).rejects.toThrow(...)` instead of try/catch + manual `instanceof` checks. Companion to the async-conversion of those methods (see Fixed below).

### Fixed

- **Phantom FS-mode crash on reload** (`skrebe-web`): when the user opened a folder, navigated away, and reloaded, `papia.storageMode === "fs"` survived in localStorage but the `FileSystemDirectoryHandle` did not — the adapter silently fell back to IDB while FS-only call sites (notably `editor/[id]/page.tsx` snapshot effect → `IndexedDBStorageAdapter.statFile`) still attempted FS operations and threw `NotSupportedError`. Now the saved `dirHandles` IDB table (Dexie v7) is the source of truth for "user had a folder open"; FS mode is opt-in per session via a new "Reopen <folder>" CTA on the home storage bar that re-grants permission with one click. Legacy `papia.storageMode` localStorage key is removed on first boot.
- `IndexedDBStorageAdapter`: `listFiles` / `readFile` / `writeFile` / `statFile` converted to `async` so the `NotSupportedError` becomes a rejected promise rather than a synchronous throw, letting downstream `.catch()` blocks degrade gracefully instead of crashing the React render.

### Documentation

- Papia ASR product framing: removed Brava-dialect specification across `CLAUDE.md`, `PROJECT-STATUS.md` / `PROJECT-PLAN.md`, design-intent constitution + project-vision, papia-asr roadmap, and inference / skrebe-web copy — Papia ASR is now described as offline speech recognition for Cape Verdean Kriolu (general) (`4da2a33`).
- Aligned 8 spec.md `Status:` headers with `PROJECT-STATUS.md` (the authoritative source): 7 In Progress / Draft → Complete, plus spec 027 Draft → Reverted. Cleared the stale-header bullet from PROJECT-STATUS.md Documentation Debt and the corresponding next-actions.md item (`7b4436d`).

## [0.10.0] - 2026-05-06

### Added

- **Project-level workspace** (spec 036, ADR-0012 Phase 5 / P2 + P4): turns folders into projects. Sidebar slotted shell renders sectioned file tree (`Drafts` / `Other` / `Project`) in filesystem mode using `picomatch` glob conventions (`drafts/**/*.md` → Drafts, root → Other), overridable via `papia.config.json` `sidebar.sections`. Project-root `papia.glossary.json` + `papia.tm.json` (Zod schemas in `@papia/text-core/config/`) are honored across all three surfaces — `skrebe-web` routes project entries (FS mode) vs IDB fallback into annotations + suggestions; `@papia/text-cli` `load-glossary` walk-up surfaces glossary + glossarySource into `lint`/`fix`; `@papia/vscode-papia` workspace-config loader + `FileSystemWatcher` triggers `relintAll` for hot squiggle refresh. Per-tab cursor/scroll session state with 500 ms debounced autosave-on-switch (flushes on switch / `visibilitychange` / unmount); `?file=` URL routing via `history.replaceState` (no history pollution); external-edit detection via `StorageAdapter.statFile` mtime snapshot/compare with `markAwaitingReload` semantics ([#74](../../pull/74))
- **`ALUPECLinter.lint()` glossary integration**: signature extended to accept optional `glossary` + `source`, internally folds `GlossaryCheck` output and de-dups by `(start, end, type, severity)`. Single API surface for all three linter consumers (skrebe-web, text-cli, vscode-papia)
- **File-CRUD on `StorageAdapter`**: `listFiles` / `readFile` / `writeFile` / `deleteFile` / `rename` / `statFile` added to the seam. `FilesystemStorageAdapter` implements via File System Access API; `IndexedDBStorageAdapter` throws `NotSupportedError` for FS-only ops
- **`BundleMeta.title` + `fileExtension`** + `slugifyTitle` util in `@papia/text-core` for filesystem-safe filename derivation; `sidecarSchema` extended to persist title + fileExtension; `Header.onTitleCommit` + page rename pipeline
- Workspace components: `BundleList` (extracted from `Sidebar.tsx`), `FileItem`, `FileTree`, `FileTreeSection`, `ProjectPanel`; `useProjectConfig`, `useAutosaveOnSwitch`, `useExternalEditDetection` hooks

### Fixed

- `useExternalEditDetection`: redesigned with `markAwaitingReload` semantics + memoized return to prevent stale comparisons during user-initiated reloads
- `useAutosaveOnSwitch`: pairs `path` + `content` in unmount-flush so debounced writes never land on the wrong file path during fast tab switches

### Documentation

- `PROJECT-STATUS.md` + `PROJECT-PLAN.md` synced through 2026-05-06: spec 036 row added, Phase 5 entry, ADR-0012 status note updated, test counts refreshed (skrebe-web 498/498, text-core 529/529, text-cli 79/79, vscode-papia 195/195)

## [0.9.0] - 2026-05-05

### Added

- **Filesystem storage mode** (spec 035, ADR-0012 P1): `StorageAdapter` seam with `IndexedDBStorageAdapter` (no-behavior-change wrapper around the Dexie singleton) and new `FilesystemStorageAdapter` backed by the File System Access API; `StorageModeProvider` context + `useStorageAdapter()` hook (`papia.storageMode` localStorage). Lazy `<id>.papia.json` sidecar (sidecarVersion `1.0`, strict Zod schema) created only when annotations / glossaryRefs / TM pointers exist — bundles with no payload write `<id>.md` only (FR-5/AC-5.2). `MigrationPrompt` + `StorageBar` UI for mode awareness; Dexie v6 `archived` field for migration tracking ([#72](../../pull/72))
- **`@papia/text-cli` package** (spec 034, ADR-0012 P1.5): standalone `papia` CLI (citty + reporter pattern) shipping three commands — `lint` (ALUPEC orthography), `fix` (auto-correct; `--write` rewrites in place; idempotent), and `suggest` (LLM-backed via `@papia/llm-core`). Stream-injectable `IO` seam for testability, `pretty`/`json` reporters with TTY-aware color, `papia.config.json` walk-up resolution + provider-default env-var fallback (`GOOGLE_GENERATIVE_AI_API_KEY` etc.), explicit exit codes (0/1/2). Bundled with tsup so `pnpm pack` produces a self-contained tarball installable in other repos without an `@papia` npm publish ([#70](../../pull/70))
- **Eval CI integration** (spec 033): `.github/workflows/eval.yml` runs `pnpm eval` against the pinned baseline on three triggers — weekly schedule (`0 9 * * 1`), `workflow_dispatch`, and path-filtered `pull_request` (fork-PR safe via `if:` guard). Standalone mode (`EVAL_STANDALONE=1`) calls Gemini directly via `createGeminiProvider` with `temperature: 0` + `topK: 1`, skipping the Next.js boot. Failures upload snapshot + diff-Markdown artifacts (90-day retention) and post a sticky PR comment (`eval-regression` header); cleared on subsequent clean runs. README badge + `RELEASING.md` "Eval CI" section documenting triggers and baseline-update protocol ([#67](../../pull/67))
- `topK` option on `GeminiProviderOptions` in `@papia/llm-core`, threaded through to `generationConfig` for variance-suppression parity with the existing `X-Eval-Run` header path
- Six package READMEs (`text-core`, `llm-core`, `text-cli`, `skrebe-web`, `vscode-papia`, `cspell-kea`) and a rewritten root `README.md` as a monorepo index with status callouts (Active / Scaffold / Deprioritized)
- Lefthook hooks for text-cli: `eslint-text-cli` (pre-commit) + `typecheck-text-cli` (pre-push); `@papia/text-cli` declared as a workspace devDep at the repo root so `pnpm exec papia` resolves from anywhere

### Changed

- **`@papia/text-core` + `@papia/llm-core` migrated to NodeNext + explicit `.js` import extensions** (required by spec 034 W2 — Node's strict ESM resolver rejected the previous `module: bundler` extensionless directory imports outside a bundler): 175 text-core + 13 llm-core relative imports rewritten via one-shot codemod; JSON import attributes added per ES2022. All consumers verified green (skrebe-web, vscode-papia, text-cli). Future text-core / llm-core files MUST use explicit `.js` extensions in relative imports

### Fixed

- Eval workflow path filter expanded to cover `packages/skrebe-web/src/services/translationService.ts` and `packages/skrebe-web/src/app/api/translate/**` — the original `translate*` glob missed `translationService.ts` (diverges at char 9: e vs i) and the Next.js route handler that builds the system prompt, defeating the whole point of the path-gated PR trigger ([#69](../../pull/69))
- Filesystem mode: `splitBundleSidecar()` no longer treats the auto-injected `created` reviewLog event as a sidecar payload, so freshly-created bundles correctly write `.md` only (was writing both `.md` and `.papia.json` from day one — directly violating spec FR-5/AC-5.2)
- Filesystem mode: FS-mode activation gated on a `success` flag threaded through `MigrationPrompt.onClose`; aborted migrations (e.g., permission revoked) now stay in IDB instead of flipping the app into an unreadable directory with an unhandled `FilesystemPermissionError`
- Filesystem mode: `writeFile` calls `writable.abort()` in the catch path before re-throwing, releasing the file lock and discarding the staged `.crswap` swap immediately (was waiting on writer GC — non-deterministic)
- text-cli `loadConfig`: when `papia.config.json` cannot be discovered, the no-config branch now walks `DEFAULT_API_KEY_ENV_VAR` (google → anthropic → openai) instead of short-circuiting to `apiKey: undefined` — the documented no-config flow now actually works
- text-cli `TextReporter`: honors the injected `io.stdout.isTTY` instead of inspecting `process.stdout.isTTY` directly, so callers capturing output to a non-TTY stream from an interactive process no longer get ANSI escapes leaking into the buffer

### Documentation

- Project documentation + roadmap sync: ADR-0012 phase details, spec evidence, branch / velocity metrics in `PROJECT-STATUS.md`; parked-theme nuances in the Papia ASR roadmap including effort breakdown and un-park trigger conditions for the fine-tuned-model theme
- Spec 033 (eval CI) closure: Status → Shipped (2026-05-05). Smokes A/B/C verified end-to-end via PR-trigger runs `25352461861` (clean), `25352569555` (deliberate Spanish-output regression), `25352670429` (restore + sticky comment cleared); Smokes D (post-merge `workflow_dispatch`, run `25375234066`) + E (path-filter negative) recorded in `PROJECT-STATUS.md` ([#68](../../pull/68))
- Spec 034 (papia CLI) closure: Status → Complete (implementation; npm publish ceremony deferred). All 41 FR-001..FR-007 acceptance-criteria checkboxes + 75 per-task checkboxes flipped; `/core:develop --verify-impl` report at 99% confidence (PASS)

## [0.8.0] - 2026-05-04

### Added

- **vscode-papia v0.2.0**: automatic Kriolu detection gate — extension activates inline ALUPEC linting only when the active `.md`/`.mdx` file scores as Kriolu via the new `@papia/cspell-kea` dictionary, eliminating false positives in non-Kriolu workspaces ([#58](../../pull/58), spec 032)
- **`@papia/cspell-kea` package**: cspell-format Kriolu dictionary generator + curated wordlist powering the vscode-papia detection gate
- **vscode-papia v0.1.0**: VS Code / Cursor extension delivering inline ALUPEC linting and quick-fix code actions in `.md` / `.mdx` files. Sideload-only via `.vsix` (139.69 KB). Includes 6 commands (Lint, Lint Workspace, Fix, Suggest, Select Dialect, toggle LLM), compact status bar with rich tooltip, LLM-backed `suggest` action via gemini-2.5-flash, GitHub Releases workflow tagged `vscode-papia-v*` with draft release publication ([#56](../../pull/56), ADR-0012 Phase 2)
- **`@papia/llm-core` package**: extracted LLM-suggest engine using `@google/generative-ai` SDK directly (lighter than Vercel AI SDK); reused by vscode-papia. 48 unit tests across 6 files
- Typed variant fields v2.0.0 wordlist (ADR-0011): `DialectVariants` Pydantic submodel + tightened classifier (POS-equality + 3 new phonological rules), 50-row stratified validation sample at 100% on `dialect_variant @ 0.95`, six new typed APIs (`isOrthographicVariant`, `getOrthographicCorrection`, `isDialectVariant`, `getDialectVariants`, `getOrthographicVariants`, `getSynonyms`) replacing the old `isVariant`/`getCorrectSpelling`/`getVariants`, plus `filterWordEntriesByDialect` ([#54](../../pull/54))
- Ortho-equivalence keyword matching in eval harness (`matchesKeyword` in `score.ts`) and post-extraction wordlist additions merge with `_source_note` provenance, including 6 hand-curated watched-pair entries; ADR-0011 flipped Proposed → Accepted with implementation-outcome addendum ([#55](../../pull/55))
- `needs-review` virtual flag in dictionary browser surfacing 755 confidence:0 entries via `DictEntry.confidence` propagation and `useDictionaryEntries.flagsOnly` extension ([#55](../../pull/55))
- Bundle schema v0.2 → v0.3 with optional source/target sides; `migrateBundle()` helper in text-core; single-pane EditorView/SplitView/Sidebar with silent on-load migration + write-back (ADR-0012 Phase 1, spec 029)
- `@papia/text-core/config` papia.config.json schema (Zod) with `env > config-file > OS-keychain` resolver; `PAPIA_LOCAL_MODE` flag (production-guarded by `!FLY_APP_NAME && !VERCEL`) for local-mode auth bypass
- Eval baseline: gemini-2.5-flash baseline at `arkhe/eval/gemini-2.5-flash-baseline.json` (14/18 → 16/18 post-PR2) establishing the regression floor for the spec 026 harness
- Eval variance suppression: runner defaults to `--repeat=3` with strict-majority pass + median ALUPEC scoring; `X-Eval-Run` header pins eval-time `temperature: 0` and `topK: 1` while production stays at 0.3
- Eval harness: `pnpm eval` batch runner over the 18 golden pairs, with per-model baselines under `arkhe/eval/<model>-baseline.json`, regression diff reports, and `--update-baseline` / `--write-baseline` flags (spec 026)
- TM gutter markers: per-segment colored dots in the target editor showing TM match band (100%, 95–99%, 85–94%, 75–84%) with hover tooltip surfacing the matched source/target text (spec 026)
- `TMTranslationResult.segmentBands` and `TMTranslationResult.segmentMatches` to expose per-paragraph TM match metadata to the UI
- Brand theming system: 4 switchable themes (Classic, DezNode, Kabuverdianu, Atlantic) with Cabo Verdean cultural elements (Panu di Terra pattern, FlagBar, TitleAccent)
- Golden pairs review: expanded from 14 → 18 pairs (conditional, comparative, subordinate clause, reported speech) with `acceptableKeywords` schema support ([#39](../../pull/39))
- CI workflow for lint + unit tests on push/PR ([#37](../../pull/37))
- Lefthook pre-push typecheck: project-wide TypeScript check now gates pushes; tests excluded from text-core tsc run (`951671d`)
- Pane toggle UX simplification in EditorView/SplitView ([#64](../../pull/64))
- Next.js 15 → 16 upgrade ([#36](../../pull/36))
- Domain redirect + Clerk auth middleware consolidated into Next.js proxy (`757ff97`)

### Changed

- **BREAKING (text-core v2.0.0)**: removed legacy `isVariant`/`getCorrectSpelling`/`getVariants` APIs in favor of the six typed variant APIs above. Wordlist `schema_version: 2`. Migration: typed call sites replace polymorphic ones based on whether the variant is orthographic or dialectal ([#54](../../pull/54))
- **BREAKING (text-core)**: `noUncheckedIndexedAccess` enabled in `packages/text-core/tsconfig.json` and `packages/skrebe-web/tsconfig.json`; 215+88 errors fixed with explicit guards in `versions.ts`, `glossary-io.ts`, `translateWithTM.ts`, `linter.ts` ([#52](../../pull/52))
- CI-aware wall-clock perf assertions: `process.env.CI` gate raises thresholds in `fuzzy.test.ts` and `lint-workspace.test.ts` to prevent flake on shared GitHub runners (`cf98939`)

### Fixed

- Blank gloss-leakage signatures in extracted wordlist: `blank_leaked_glosses` now runs after `deduplicate_entries` in `extract_dictionary.py`; 755 entries blanked across 87 collisions; Kriolu word side preserved; tightened `linter.test.ts`/`wordlist.test.ts` to `confidence ≥ 0.5` alongside `hasWord()` ([#53](../../pull/53))
- Translation prompt: numerals, dates, URLs, code spans, and proper nouns now preserved verbatim — added a fourth few-shot example and a persona directive (closes baseline failure gp-002, where "25" was being spelled out as "vinte i sinku")
- Bundle validation: field-level checks in `validateBundle()` for `meta.id`, `sourceLanguage`, `targetLanguage`, `source.text`, `target.text`; `dialect_preference: 'general'` default in `createBundle()`
- Wordlist Phase 1 cleanup: 29 OCR artifacts flagged, Portuguese calque removed, 11 word/variant accents normalized; 3,240 → 3,239 entries with regression test coverage
- @lezer/common dedup: pinned to 1.5.2 via `pnpm.overrides` to resolve CodeMirror "tags is not iterable" runtime error from duplicate transitive copies (`ee78fec`)
- Docker build: include `llm-core` package in build context; `text-core` config guards env-var fetch when undefined (`d5b703b`)
- Local-mode auth: close API-key guard gap and add `NODE_ENV` defense-in-depth so `PAPIA_LOCAL_MODE` cannot accidentally bypass auth in production (`6368f95`)
- Versions: preserve single-pane mode through `restoreVersion` (`c222fa1`)
- Storage: silent v0.2 → v0.3 bundle migration on Dexie load with write-back (`5d65ec4`)

### Documentation

- ADR-0012 IDE-First Platform Architecture flipped Proposed → Accepted (2026-04-30); resolved Open Questions Q4 (papia.config.json schema), Q7 (annotation landing site = lazy-create sidecar), Q8 (Clerk localhost bypass via `PAPIA_LOCAL_MODE`)
- `RELEASING.md` documenting the dual-track release scheme (umbrella `vX.Y.Z` + per-package `<package>-vX.Y.Z`)

### Infrastructure

- 16 dependabot dependency bumps across the prod-minor-patch group, plus targeted upgrades: `@clerk/nextjs` 6.38 → 7.3 ([#63](../../pull/63)), `lucide-react` 0.562 → 1.14 ([#62](../../pull/62)), `zod` 4.4.2 → 4.4.3 ([#61](../../pull/61)), `softprops/action-gh-release` 2 → 3 ([#60](../../pull/60)), `actions/checkout` 4 → 6 ([#44](../../pull/44), [#59](../../pull/59)), `@types/node` 20.19 → 25.6 ([#48](../../pull/48)), `@vitejs/plugin-react` 4.7 → 6.0 ([#49](../../pull/49))

## [0.7.0] - 2026-03-29

### Added

- Translation memory implementation with segment approval and pre-translate ([#35](../../pull/35))
- skrebe.app domain as 301 redirect to papia.studio with path preservation
- Responsive hero title consolidated into sticky header on mobile and tablet

### Changed

- Normalize dictionary typography to Tailwind utility scale

### Infrastructure

- Configure SOPS + age for encrypted secrets management ([#34](../../pull/34))

### Documentation

- TM storage and segment alignment research
- Refresh roadmap context files

## [0.6.1] - 2026-03-14

### Changed

- Unify app header and consolidate navigation components ([#33](../../pull/33))

## [0.6.0] - 2026-03-14

### Added
- ALUPEC phonology rule for impossible digraph combinations ([#31](../../pull/31))
- Glossary management architecture and user stories
- Research-derived user stories for TM, linting, tokenizer, and knowledge graph
- Lefthook git hooks configuration
- Dictionary browser page, components, and hooks
- Glossary completion, decorations, and gap detection for editor
- Global glossary storage and word corrections
- Dictionary provider registry with Peace Corps provider
- Page header component and import scope dialog
- Prettier configuration for skrebe-web

### Changed
- Enhanced editor extensions with glossary support
- Updated ALUPEC wordlist and text-core exports
- Improved annotation tooltip, glossary panel, and issues panel
- Refined settings quality section and sidebar navigation

### Fixed
- Empty public directory for Docker build
- vitest.config.ts type check in next build

### Documentation
- Synthesized research docs on linting, TM, knowledge graph, and tokenization
- Glossary management specs (022–025): spec, plan, tasks, reuse matrix, and verification
- Glossary UX polish spec (023) and gap detection spec (024)
- Dictionary browser spec (025)

## [0.5.0] - 2026-03-08

### Added

- Mobile responsive redesign for Skrebe editor ([#30](../../pull/30))
- P2 test coverage stories and spec 019 completion ([#29](../../pull/29))
- Multi-provider AI with enhanced translation prompts ([#25](../../pull/25))
- Supabase OAuth with rate-limited demo access and comprehensive tests ([#21](../../pull/21))
- Login/avatar menu and settings to homepage and settings page
- Rate limiting with reset time tracking ([#24](../../pull/24))
- Health and transcription endpoint tests for inference server
- ASR integration implementation plan and completion (spec 018)

### Changed

- Exclude `packages/desktop` from pnpm workspace
- README polish, package status table, and desktop deprecation notice
- Consolidate Skrebe documentation and retire `00-mvp` directory
- Consolidate Papia ASR documentation following ADR-0007 pivot
- Reorganize stories into `docs/stories/` and update project status

### Fixed

- Prevent prompt header translation via XML tag delimiters
- Add production Clerk domains to CSP
- Fix api-key-store test failure on Node 25
- Guard platform imports and fix MIME type normalization in inference
- Reload faster-whisper model when model name changes
- Address inference code review findings
- Allow local testing using IP address and HTTP
- Update deploy script

### Removed

- Remove ideate project

## [0.4.0] - 2026-02-22

### Added

- Review log panel with segment approvals integration (Waves 1–5)
- Collapsible icon strip replacing floating toggle buttons ([#15](../../pull/15))
- Polish & deploy phase with notifications, UI components, and design fixes
- Docker and Fly.io deployment configuration
- Standalone output and health check for Fly.io deploy
- CLI deploy script with pre-flight checks
- Enhanced deployment script and documentation for Fly.io
- Deployment plan, specification, tasks, and verification report for Fly.io
- Redesign Skrebe & Papia icons with Cape Verdean cultural identity

### Changed

- Data-driven collapsed sidebar with decomposed sub-components ([#16](../../pull/16))
- Redesign review-log rows with accent borders and chip filters
- Align review-log filters with issues panel segmented-control style
- Simplify components and improve accessibility
- Simplify 011-review-log-approvals code
- Reassess MVP roadmap — Phase 3 as "Polish + Deploy", defer TM/eval to Phase 4 ([#17](../../pull/17))

### Fixed

- Resolve stale bundle closures and add import loading states
- Address deployment config validation issues
- Resolve code review issues — import button disabled state and switch thumb contrast
- Restore subtle shadow opacity and use unique dialog ids
- Add `outputFileTracingRoot` and close stale spec tasks

## [0.3.0] - 2026-02-12

### Added

- Papia ASR voice recording UI with Kriolu localization
- Papia ASR UI refinements with Stitch design alignment
- Stitch UI prompts and generated screens for Papia ASR
- Migrate translation to server-side API with Vercel AI SDK ([#13](../../pull/13))
- Settings page with user preferences ([#12](../../pull/12))
- Global theme toggle with context provider ([#11](../../pull/11))
- Sidebar collapse/toggle feature ([#10](../../pull/10))
- Polish Sprint — safe autofix and user dictionary ([#9](../../pull/9))
- MVP enhancement sprint with 18 tasks ([#8](../../pull/8))
- Export target text as markdown and improve bundle cards
- Suggestion candidates for annotation fixes ([#14](../../pull/14))
- Data pipeline extraction quality verification and supplemental words

### Changed

- Switch Papia ASR UI to English and align with design system
- Simplify Papia ASR UI components and extract shared utilities
- Simplify data pipeline `extract_dictionary` with idiomatic patterns
- Migrate to ESLint 9 flat config

## [0.2.0] - 2026-01-31

### Added

- Skrebe web app and text-core shared package
- Phase 0 MVP with split-view editor and IndexedDB storage
- UI refactor with skrebe-ideate patterns ([#1](../../pull/1))
- ALUPEC linting and quality checks for Skrebe ([#3](../../pull/3))
- Word-list-aware ALUPEC rules with unit tests ([#4](../../pull/4))
- TMA consistency and ka negation rules ([#6](../../pull/6))
- Version history UI (Phase 1d)

### Changed

- Rebrand from `@papia-asr` to `@papia` scope ([#5](../../pull/5))
- Restructure documentation with Johnny.Decimal convention ([#2](../../pull/2))
- Align documentation with ADR-0007 web-first architecture

## [0.1.0] - 2025-12-21

### Added

#### Core Infrastructure
- Electron + Python monorepo scaffold with pnpm + uv hybrid workspace
- Desktop Electron + React app with Tailwind CSS 4
- Python inference sidecar with ZeroMQ communication
- Platform-aware transcription (mlx-whisper on Apple Silicon)

#### Design
- Google Stitch wireframes for UI cleanup
- CLAUDE.md and design-intent project structure

#### Documentation
- Phase 1-2 ecosystem research
- Initial research documentation

[Unreleased]: https://github.com/deznode/papia-studio/compare/v0.12.0...HEAD
[0.12.0]: https://github.com/deznode/papia-studio/compare/v0.11.0...v0.12.0
[0.11.0]: https://github.com/deznode/papia-studio/compare/v0.10.0...v0.11.0
[0.10.0]: https://github.com/deznode/papia-studio/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/deznode/papia-studio/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/deznode/papia-studio/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/deznode/papia-studio/compare/v0.6.1...v0.7.0
[0.6.1]: https://github.com/deznode/papia-studio/compare/v0.6.0...v0.6.1
[0.6.0]: https://github.com/deznode/papia-studio/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/deznode/papia-studio/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/deznode/papia-studio/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/deznode/papia-studio/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/deznode/papia-studio/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/deznode/papia-studio/releases/tag/v0.1.0
