# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

#### @papia/vscode-papia

- **`@papia/vscode-papia@0.3.2` — bundled Cape Verdean Kriolu cSpell dictionary via the cSpell extension API** ([#101](../../pull/101), [ADR-0016](docs/adr/0016-bundle-kriolu-dictionary-via-cspell-extension-api.md)): the `@papia/cspell-kea` Kriolu wordlist (3267 entries today, expanding over time) now auto-registers with `streetsidesoftware.code-spell-checker` via its public `registerConfig()` API on every activation, in any workspace — including writing-only workspaces with no `package.json`. New `scripts/bundle-cspell-kea.mjs` runs from `prebuild` / `prepackage` so every `.vsix` ships the latest npm snapshot at `extension/dist/{kea.txt, cspell-ext.json}`. The bundled `cspell-ext.json` uses `languageSettings` with `languageId: "*"` to enable the `kea` dictionary across all file types (the top-level `dictionaries` form doesn't reliably auto-enable when a config is registered via `registerConfig()` — matches the pattern used by official cSpell companion language extensions). New `workspaceContains:**/papia.config.json` activation event ensures dictionary registration fires in `.mdx`-only writing workspaces where `onLanguage:mdx` would otherwise never fire (in a clean profile without an MDX language extension, `.mdx` files open as Plain Text). `extensionDependencies: ["streetsidesoftware.code-spell-checker"]` makes cSpell auto-install on update via VS Code's standard dependency mechanism. The legacy npm-install + `.cspell.json` patch flow is rescoped to CLI/CI consumers under the renamed command **ALUPEC: Set Up cSpell for CLI/CI**. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#032--2026-05-21).
- **K-Txeka extension mark** (`@papia/vscode-papia@0.3.1`): the extension now ships with the K-Txeka mark (the Skrebe K + gold diamond signature + gold checkmark) as its marketplace icon. Shows in the VS Code Extensions sidebar list, the marketplace listing's big tile, and sideload installs. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#031--2026-05-16).

#### @papia/skrebe-web

- **Glossary marketplace** (spec [043-glossary-marketplace](arkhe/specs/043-glossary-marketplace/), [#97](../../pull/97)): new `/marketplace` route lets users browse and install curated glossary presets (domain-specific Kriolu vocabularies) into their workspace `papia.glossary.json`. Smoke-test fixes against the seed preset shipped as a follow-up. A `MarketplaceIcon` card was later added to the marketing tools grid on the home page (reclaiming the slot vacated by the cspell-kea sunset; see Removed below) so the marketplace surfaces alongside Skrebe, Papia ASR, and the other product tiles.

### Changed

#### @papia/vscode-papia

- **`@papia/vscode-papia@0.4.0` — Papia Studio rebrand** ([#105](../../pull/105), spec [044-vscode-papia-rebrand](arkhe/specs/044-vscode-papia-rebrand/)): clean-break rename of the VS Code extension surface in one shot — no migration shim, no legacy command aliases, no settings fallback reader. The extension is now branded as **Papia Studio**, the home for upcoming sibling features (Translation Memory, glossary tooling, ASR integration) alongside ALUPEC orthography linting. **Breaking for users:** 10 command IDs renamed `alupec.*` → `papia.*` (9 stay under the **ALUPEC** palette category; `papia.openConfig` moves to the new **Papia** category); 9 setting keys renamed (`alupec.configPath` → `papia.configPath` at the root; the eight orthography settings nest under `papia.alupec.*`). Old `alupec.*` settings in `settings.json` are silently ignored — copy values to the new keys. Custom keybindings referencing `"command": "alupec.X"` fall silent — search-and-replace `alupec.` → `papia.` in `keybindings.json`; the rest of the binding stays the same. The one-time cSpell setup prompt may re-appear once (workspaceState key migrated `alupec.setupPromptDone` → `papia.setupPromptDone`). The output channel is now **"Papia Studio"**; status-bar text is `Papia $(check)` / `Papia $(error) N $(warning) M`; toast and error prefixes are `Papia:` / `Papia Studio:`. The semantic diagnostic source label (`source: "alupec"`) is **intentionally preserved** — it identifies the rule system, not the product. Internal feature-folder restructure under `src/alupec/` (ALUPEC-specific commands, adapters, status bar, cSpell wiring) and `src/shared/` (config loader, workspace-config watcher, utils, `papia.openConfig`); `extension.ts` collapses from 776 → 36 lines as a DI wiring entry point. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#040--2026-05-21).

#### @papia/skrebe-web

- **Production rate limiter + health checks hardened** (spec [040-health-ratelimit](arkhe/specs/040-health-ratelimit/), [ADR-0015](docs/adr/0015-upstash-redis-rate-limiting.md)): the in-process `Map` rate limiter migrated to `@upstash/ratelimit` v2 backed by Fly-provisioned Upstash Redis (`fly redis create --region iad`), so rate-limit state survives Fly cold starts. Two-layer defense: IP-keyed token-bucket burst (60/hr) + tier sliding-window quota (anon 5/hr, auth 50/day) — the advertised demo caps are now actually enforced. `/api/health` stays shallow (Fly-polled, `{status, uptime_seconds}` with zero downstream calls) per Fly's official guidance; new off-band `/api/health/deep` reports Clerk/Gemini/Upstash env presence + Upstash PING reachability (2s timeout, 10s in-memory cache) for ops visibility. Upstash rate-limiters use an explicit 1s timeout with fail-open semantics so Redis hiccups don't gate request paths. Operator setup: see [`RELEASING.md`](RELEASING.md) "One-time per-environment setup — Upstash Redis for rate limiter".

### Fixed

#### @papia/vscode-papia

- **`@papia/vscode-papia@0.3.3` — recursive `workspaceContains` activation glob** ([#103](../../pull/103)): the 0.3.2 manifest declared `workspaceContains:papia.config.json`, which per VS Code's relative-glob semantics only matches at the workspace root — so a `.mdx`-only workspace with the config under a subdirectory wouldn't activate the extension in a clean profile, defeating the activation-event addition shipped in 0.3.2. Changed to `workspaceContains:**/papia.config.json` to match the recursive convention used by other config-driven extensions (ESLint, Prettier). The 0.3.2 CHANGELOG entry already promised "at any depth"; this hotfix makes the manifest match that promise. Caught by Codex on PR #102. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#033--2026-05-21).
- **`@papia/vscode-papia@0.3.2` — walk-up `papia.config.json` discovery parity with the CLI** ([#94](https://github.com/deznode/papia-studio/issues/94)): the extension now walks from the workspace folder up the directory tree looking for `papia.config.json`, matching `@papia/text-cli`'s discovery behavior. Previously, opening a subdirectory as your workspace silently fell through to settings defaults when an ancestor config existed — same files, different verdicts between `papia lint` (strict) and the extension's Problems panel (defaults). Walk-up is capped at `$HOME` and skipped in untrusted workspaces (tighter than the CLI; the extension activates on language events and would otherwise read configs the user never opened, including `envVar:` API-key indirections). Granting trust now auto-reloads the resolved config via `onDidGrantWorkspaceTrust` — no manual window reload needed to pick up an ancestor config after trusting. Walk-up is powered by a new shared `findConfigUp` export from the Node-only `@papia/text-core/node` subpath introduced in `@papia/text-core@0.2.0` (promoted from text-cli — same signature, same behavior; subpath isolation keeps `node:fs` out of the main barrel so `skrebe-web` client modules stay Turbopack-safe). The extension now does one `node:fs.existsSync` read in production code; all other I/O still goes through `vscode.workspace.fs`. Pins the extension to the workspace side of Remote-SSH / dev-containers (already implicit) and forecloses future `vscode.dev` web-host support until a `browser` field is added. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#032--2026-05-21).

#### @papia/text-cli

- **`@papia/text-cli@0.1.4` — Unicode-aware word boundaries + brand allowlist** (spec [041-papia-unicode-brand](arkhe/specs/041-papia-unicode-brand/), retro [`docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`](docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md)): every ALUPEC rule regex moved from JavaScript's ASCII-only `\b` to Unicode-aware `\p{L}\p{N}_` lookarounds, so markers and keywords no longer false-match inside words containing non-ASCII letters (e.g. TMA `sa` matched inside `saúdi`; `ka` matched inside `kachupa`). `ALUPEC_DIGRAPH_TX` now consults a small proper-noun allowlist (`ChatGPT`, `Chrome`, `Cherokee`, `Chia`, `Chicago`, `Chechen`) so brand names are no longer rewritten (e.g. `ChatGPT` → `TxatGPT` is gone). A regression-guard test bans raw `\b` in `rules/*.ts`. Bundled `@papia/text-core` upgrade: `0.1.1` → `0.1.2`. Details: [`packages/text-cli/CHANGELOG.md`](packages/text-cli/CHANGELOG.md#014--2026-05-17).
- **`@papia/text-cli@0.2.0` — defuse-first linter safety + field-retrospective fixes** (spec [042-papia-tma-autofix-safety](arkhe/specs/042-papia-tma-autofix-safety/), [#96](../../pull/96), retro [`docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`](docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md)): nine consumer-impact fixes from the 2026-05 intro-Python field retrospective. `ALUPEC_TMA_INCONSISTENT` no longer autofixes — previously, `papia fix` conflated `sta` / `sta na` (statal/locative copula) with the aspect marker `ta`, producing semantically wrong rewrites (`sta na lista` → `ta lista`; `Sta kenti!` → `ta kenti!`). All autofixes now preserve capitalization at the `Linter.applyFix` chokepoint, so heading-case and start-of-list-item replacements stay correctly cased (e.g. `### Merge (Junta)` → `### Merge (Djunta)` instead of `### Merge (djunta)`). `ALUPEC_DIGRAPH_TX` skips English-jargon parenthetical glosses like `enkadea (chain)`, `kade (cache)`. New `ALUPEC_NEGATION_NAU_CROSSOVER` rule warns when Barlavento-style `nau + TMA` appears in non-Barlavento text (suppressed by `--dialect=barlavento`; review-only, no autofix). `ALUPEC_NEGATION_KA_POS` adds carve-outs for parenthetical/elliptical `ka` (after `(` or `,`) and `ka na <digit>`. Emphatic uppercase NPIs (`NUNKA`, `NADA`, `NINGEN`, `NINHUN`) downgrade from `error` to `warning` and carry `data.emphatic_uppercase: true` so reporters can compose a "downgraded — emphatic style" hint. **Breaking for downstream JSON consumers:** `ALUPEC_FUNC_AND_CONSISTENCY` annotation count drops from N → 1 per document; the single diagnostic carries `data.related_positions: Array<{start, end}>` and `data.count_summary: {i, e, y}` for the remaining occurrences and per-variant totals. New public exports from `@papia/text-core@0.1.3` (bundled): `isParentheticalGloss`, `PARENTHETICAL_JARGON` allowlist, and optional `RuleMatch.severity?` / `RuleMatch.data?` fields. 848/848 tests pass. Details: [`packages/text-cli/CHANGELOG.md`](packages/text-cli/CHANGELOG.md#020--2026-05-18).
- **`@papia/vscode-papia@0.3.1` — DIGRAPH skip-mask awareness**: the `DIGRAPH_TX / DJ / LH / NH` rule family now uses the shared skip mask (fenced code, inline code, HTML tags, JSX expressions, YAML frontmatter), matching the behavior the function-word rules already had. On a representative cheatsheet, `ALUPEC_DIGRAPH_TX` false positives drop from 7 hits to 1. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#031--2026-05-16).

### Removed

#### @papia/cspell-kea

- **`@papia/cspell-kea` npm publication sunset** ([#106](../../pull/106), [ADR-0018](docs/adr/0018-sunset-cspell-kea-npm.md)): we stopped publishing `@papia/cspell-kea` to npm. The package was created from an architectural misunderstanding — cSpell's `extensionDependencies` integration works via bundled dictionaries inside the VS Code extension binary (the path now shipped in `vscode-papia@0.3.2` via `registerConfig()`), not via a separate npm package. Version `2.0.2` stays installable on npm as a legacy artifact; no deprecation notice required. The `packages/cspell-kea/` directory remains as the build input for bundling the dictionary into `vscode-papia`. The package-status table in `README.md` flips `cspell-kea` from **Active** to **Sunset** (links to ADR-0018); the `.github/workflows/release-cspell-kea.yml` CI/CD pipeline was removed; marketing references in `skrebe-web` were rewired to point at the new Glossary Marketplace.

## [0.12.0] - 2026-05-14

### Added

#### @papia/vscode-papia

- **`@papia/vscode-papia@0.3.0` — cspell vocabulary integration** (spec 039, [#88](../../pull/88)): the extension now reads a workspace-root `papia.vocabulary.txt`, offers "Add to project vocabulary" / "Suggest upstream" quick fixes for unknown Kriolu words, and auto-patches `.cspell.json` to activate the bundled `kea` dictionary on first run via a guided setup prompt. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#030--2026-05-14). New [ADR-0014](docs/adr/0014-papia-vocabulary-architecture.md) documents the normative-glossary vs descriptive-vocabulary split.

#### @papia/cspell-kea

- **`@papia/cspell-kea@2.0.0` — first public npm release**: a CSpell-compatible Cape Verdean Kriolu dictionary (3267 ALUPEC entries). Any project writing Kriolu markdown with CSpell can `npm install -D @papia/cspell-kea` and import its `cspell-ext.json` to silence spell-checker noise — no other Papia tool required. Details: [`packages/cspell-kea/CHANGELOG.md`](packages/cspell-kea/CHANGELOG.md#200--2026-05-13).
- **`@papia/cspell-kea@2.0.1`**: npm README repoints the vscode-papia callout to a working GitHub link while the Marketplace URL stays 404 (the repo is private). Details: [`packages/cspell-kea/CHANGELOG.md`](packages/cspell-kea/CHANGELOG.md#201--2026-05-14).

#### @papia/text-cli

- **`@papia/text-cli@0.1.0` — first public npm release** ([`@papia/text-cli`](https://www.npmjs.com/package/@papia/text-cli)): `papia lint` / `papia fix` now installable globally via `npm i -g @papia/text-cli`. Details: [`packages/text-cli/CHANGELOG.md`](packages/text-cli/CHANGELOG.md#010--2026-05-12).
- **`@papia/text-cli@0.1.1`**: JSON reporter now emits per-diagnostic editor deep-link URLs when `--editor` / `--editor-url-template` is set, so downstream consumers can read URLs from JSON without re-implementing the builders. Details: [`packages/text-cli/CHANGELOG.md`](packages/text-cli/CHANGELOG.md#011--2026-05-12).
- **`@papia/text-cli` npm publish-prep** ([#79](../../pull/79)): package flipped public + MIT-relicensed; npm metadata and a per-package `CHANGELOG.md` added; published tarball slimmed from 192 KB → 82 KB by trimming the source map.

#### @papia/skrebe-web

- **Sonu umbrella mark** ([#88](../../pull/88)): new `SonuMark` (solid) and `SonuLive` (animated recording variant) brand components replace ad-hoc icons across five surfaces — favicon, marketing header, Papia ASR page header, Papia ASR tool card, and the record button (animation respects `prefers-reduced-motion`). Design rationale at [`docs/skrebe/10-product/sonu-rebrand.md`](docs/skrebe/10-product/sonu-rebrand.md).
- **Skrebe `NewBundleButton` split-menu in home header**: the three desktop header buttons (Open folder, Import, + New) collapse into a single split button — body creates a new document, caret reveals Open folder + Import. Open folder stays visible-but-disabled with a tooltip on browsers without the File System Access API; Import shows a spinner while running. Mobile is untouched.
- **Clerk + Google avatars on `skrebe-web`**: `img.clerk.com` and `lh3.googleusercontent.com` added to the Next.js image allowlist so user-profile avatars render via `next/image`.

#### Project-wide

- **CI-driven npm publish via OIDC Trusted Publishing**: tag-triggered GitHub Actions now publish `@papia/cspell-kea` and `@papia/text-cli` to npm without an `NPM_TOKEN` secret. New `pnpm release:audit` reports local-vs-published version drift across publishable packages. Operator setup is in [`RELEASING.md`](RELEASING.md).
- **Spec 038 — ALUPEC "and" conjunction rule** ([#87](../../pull/87)): replaces a linguistically-incorrect autofix (`i`→`e`) with two info-severity rules — a default-on consistency check across `i` / `e` / `y` in a document, and an opt-in spec-strict rule (`alupec.strictSpec: true`) that nudges toward `ku` for noun-phrase coordination and flags `e` (which is the copula "is" in Kriolu, not "and"). Background: [ADR-0013](docs/adr/0013-alupec-and-conjunction-rule-design.md).
- **Brand-mark refresh**: eight product icons (Skrebe, Papia, Dictionary, papia CLI, vscode-papia, cspell-kea) redesigned to a shared geometry with a gold accent. Adds PWA assets — `apple-icon.png`, `manifest.webmanifest`, and a server-rendered Open Graph image. Design notes: [`docs/superpowers/specs/2026-05-12-papia-studio-brand-refresh-design.md`](docs/superpowers/specs/2026-05-12-papia-studio-brand-refresh-design.md).
- **Skrebe deep-link contract — Waves A/B/C** ([#85](../../pull/85)): cross-consumer Skrebe URL helper, path-aware filesystem-mode resolution, and native deep-link emission from the `papia` CLI. Fixes "Document not found" on nested-file deep links from external tools (originally surfaced by skola.dev's pipeline-app).
  - **Wave A — `@papia/text-core/deep-link` module**: new helpers `buildSkrebeEditorUrl`, `parseSkrebeEditorUrl`, `buildVSCodeUrl`, `buildFinderUrl`. Contract published at [`docs/skrebe/20-architecture/deep-link-contract.md`](docs/skrebe/20-architecture/deep-link-contract.md).
  - **Wave B — Path-aware FS-mode resolution**: `StorageAdapter` gains `loadByPath()` plus path-aware `save` / `delete` / `rename`; the editor resolves bundles via `?file=` when present. IDB-mode users get a non-blocking "Deep-link requires filesystem mode" toast. As a side-effect, a latent silent-data-divergence bug in nested-file navigation (autosave writing to the wrong bundle) is fixed.
  - **Wave C — `papia` CLI native deep-link emission**: new `--editor=<name>` (named registry, includes `skrebe`) and `--editor-url-template=<template>` flag pair, with `markdown` and `template` reporters.
  - **Non-goals deferred**: cross-directory rename/move, path-as-identity migration of existing IDB bundles, multi-root workspace, vscode-papia URL emission.
- **`papia-studio-design` Claude Code skill**: design tokens, brand assets, 13 HTML component previews, and three UI kits (Papia ASR, Skrebe editor, marketing landing). Design philosophy: Obsidian Light + Linear.

### Fixed

#### @papia/skrebe-web

- **`Cmd+Shift+K` data-loss in the editor** (GLO-002): the "Add selection to glossary" shortcut was destroying the user's selection because CodeMirror's default keymap binds the same chord to `deleteLine` — which fired first and collapsed the selection before the global handler saw it. The shortcut now binds inside the editor at the highest precedence and reads the live selection from the focused view.

#### Documentation

- **Root README**: repaired the `LICENSE` anchor and reworked the vscode-papia callout to reflect its sideload-only status while the repo is private.

### Changed

#### Project-wide

- **MIT relicense across the umbrella**: root `LICENSE` added; license field flipped from `UNLICENSED` → `MIT` in the root, `cspell-kea`, and `vscode-papia` `package.json` files (text-cli / text-core / llm-core were already MIT). Prep for the repo public flip.
- **Workspace-wide Prettier + commitlint via lefthook**: canonical `.prettierrc` at the repo root drives a single lefthook prettier hook across every package (per-package overrides still apply where present); a `commit-msg` hook enforces Conventional Commits with a scope-enum matching the existing history. Existing format drift is left as-is — one-shot sweep deferred.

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
