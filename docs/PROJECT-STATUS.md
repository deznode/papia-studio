# Papia Studio — Project Status

**Last updated:** 2026-05-12
**Branch:** `main` at `501244d` (post-PR #85 Skrebe Deep-Link Contract Waves A/B/C — `@papia/text-core/deep-link` URL build/parse/finder/vscode helpers, path-aware `FilesystemStorageAdapter` with `loadByPath()` + path-aware `save`/`delete`/`rename`, `papia` CLI `markdown`/`template` reporters with `--editor=skrebe` + `--editor-url-template=<template>` deep-link emission; also fixes latent silent-data-divergence bug in `handleSelectFile` where nested FileTree clicks updated `?file=` but left `bundleId` pointing at wrong root-level bundle. Predecessors at `274023e` (PR #79 text-cli npm publish prep + GLO-002 `Cmd+Shift+K` data-loss fix + `papia-studio-design` skill) and `4692a97` / tagged `v0.11.0` 2026-05-08: spec 037 marketing landing — `(marketing)` route group at `/` with Kriolu-led Hero + 6-tool scattered→snap ToolGrid, Skrebe app moved to `/skrebe` under new `(app)` route group (PR #77); Papia ASR backlog Theme 6 / A6 — ASR → Skrebe "Open in Editor" handoff (PR #76); phantom FS-mode reload crash fix (`d48fd0b`). Earlier: spec 036 (workspace UX — ADR-0012 Phase 5 / P2 + P4; PR #74, tagged `v0.10.0` 2026-05-06), spec 035 (filesystem mode + StorageAdapter seam — ADR-0012 P1, closes Q2 + Q6; tagged `v0.9.0` 2026-05-06), spec 034 (`@papia/text-cli` v0.1.0 — ADR-0012 P1.5; bundles `text-core`/`llm-core` NodeNext + `.js`-extension migration), spec 033 (eval CI) via PR #67 with path-filter follow-up in PR #69
**Velocity:** 246 commits through 2026-05-12 (+15 since `v0.11.0` headline `4692a97`: Skrebe Deep-Link Contract Waves A/B/C stack — 6 `text-core` deep-link src + 5 deep-link test files, `loadByPath()` + path-aware FS-adapter, text-cli reporter stack, fix-cascade and docs)

---

## Module Maturity

| Package | Status | Backend | Frontend | Tests | Maturity |
|---------|--------|---------|----------|-------|----------|
| `skrebe-web` | Active | 3 API routes | 6 routes incl. new `(marketing)` landing at `/` + Skrebe app moved to `/skrebe` under new `(app)` route group, ~92 components (incl. `MigrationPrompt`, `StorageBar`, `StorageModeProvider`, `BundleList`, `FileItem`, `FileTree` (now wired for path-aware nav), `FileTreeSection`, `ProjectPanel`, `IdbDeepLinkFallbackToast`, plus marketing `Hero`, `MarketingHeader`, `Footer`, `ToolCard`, `ToolGrid`, `GithubIcon`, plus `lib/papia/transcript-to-bundle` + `storage/dir-handle-store` helpers; `active-file` now routes deep-link reads through `parseSkrebeEditorUrl`), 18 hooks (incl. `useStorageAdapter`, `useProjectConfig`, `useAutosaveOnSwitch`, `useExternalEditDetection`) | 48 unit test files + 3 E2E suites | **Production Ready** |
| `text-core` | Active | N/A | N/A | 32 test files (strict null-checks via `noUncheckedIndexedAccess`; v2.0.0 wordlist with typed variant fields per ADR-0011; NodeNext + `.js`-extension migration via PR #70 so the package is consumable outside bundlers; sidecar schema (`sidecarVersion: "1.0"`, strict Zod) added in spec 035; `slugifyTitle` util + `BundleMeta.title` / `fileExtension` + sidecar schema extension + project-config Zod schemas (`papia.glossary.json`, `papia.tm.json`) added in spec 036; **new `deep-link/` module (PR #85): `buildSkrebeEditorUrl` / `buildSkrebeEditorPath` (origin-less) / `parseSkrebeEditorUrl` / `buildVSCodeUrl` / `buildFinderUrl` + strict `ParsedSkrebeUrl` typing with `filePath` marked untrusted-input + degenerate-basename hardening**) | **Production Ready** |
| `vscode-papia` | Active | Extension entry + 6 commands + workspace-config loader + `FileSystemWatcher` reload | Inline ALUPEC squiggles + quick-fix actions + workspace lint + status bar + project-glossary-aware lint | 15 test files (195 tests) | **Released** ([v0.2.0](https://github.com/deznode/papia-studio/releases/tag/vscode-papia-v0.2.0) sideload, 149,396 bytes; ADR-0012 Phase 2 + spec 032 Kriolu detection gate; spec 036 W5 adds project-root glossary plumbing) |
| `text-cli` | Active | `papia` Node CLI: `lint` / `fix` / `suggest` over `text-core` + `llm-core`; citty router, picocolors output, config walk-up + `resolveApiKey()` bridge + `load-glossary` walk-up; **`markdown` / `template` / `editor-registry` reporters with `--editor=<name>` (named registry, includes `skrebe`) + `--editor-url-template=<template>` (escape hatch) for per-finding Skrebe deep-link emission (PR #85)** | N/A | 15 test files (104 unit + 1 smoke via execa) | **Tested** (v0.1.0 publish-ready as of PR #79: package flipped `private: true` → public `publishConfig.access: public`, MIT-relicensed, tarball 82 KB / 6 files; npm publish ceremony documented in `RELEASING.md`, manual run pending; ADR-0012 P1.5; spec 036 W5 threads project glossary into `linter.lint()`) |
| `llm-core` | Active | `@google/generative-ai`-backed `suggest` engine | N/A | 6 test files (48 tests; NodeNext + `.js`-extension migration via PR #70) | **Tested** (extracted from skrebe-web; consumed by vscode-papia + text-cli) |
| `inference` | Active | FastAPI (4 Python files) | N/A | 2 pytest files (19 tests) | **Tested** |
| `desktop` | Deprioritized | Electron main process | React scaffold | 0 tests | **Stub** (ADR-0007, excluded from workspace) |
| `data-pipeline` | Scaffold | 1 extraction script + gloss-leakage cleanup pass (ADR-0011 Phase 0) + typed-variants extractor (Phase 1) + `apply_wordlist_additions` (Phase 2) | N/A | 2 pytest files (148 tests) | **Domain Started** |
| `training` | Scaffold | Empty `__init__.py` | N/A | 0 tests | **Stub** |

---

## Skrebe (Translation Editor)

### Phase Completion

| Phase | Scope | Status | Evidence |
|-------|-------|--------|----------|
| **0** | Bundle + Editor | Done | Dexie storage, CodeMirror split-view, import/export `.papia.json` |
| **1a-b** | Core Quality Checks | Done | ALUPEC linter (7 rule categories, 3,653-word dict), glossary, preservation — PRs #3, #4 |
| **1c** | Advanced Grammar Rules | Done | TMA consistency, ka negation — PR #6 |
| **1d** | Version History UI | Done | Inline diff viewer, snapshots on Cmd+S — commit `2fa521a` |
| **1e** | UX & Settings Sprint | Done | Sidebar, autofix, theme toggle, settings page — PRs #8-#12 |
| **2** | Intelligence | Done | Translate (Gemini), annotations, suggestions, review log, segment approvals — PRs #13-#15 |
| **3a** | UX Polish | Done | Toasts (sonner), empty/loading states, meta tags, favicon, mobile notice — PRs #17-#18 |
| **3b** | Deploy to Fly.io | Done | Dockerfile, fly.toml, health endpoint, deploy script, Clerk auth, rate limiting — PRs #19, #21, #24 |
| **3c** | Multi-Provider AI + Prompt Hardening | Done | Model factory, provider abstraction, XML tag delimiters for prompt integrity — PRs #25-#26, `5312e20` |
| **3d** | Mobile Responsive Redesign | Done | MobileTabBar, BottomSheet, Drawer, useIsMobile hook — PR #30 |
| **3e** | Glossary Management + Dictionary Browser | Done | Full CRUD, CSV/JSON I/O, inline highlighting, autocomplete, gap detection, dictionary browser — PRs #32, #33, specs 022–025. **Post-merge follow-up (`fff246a` + `e309610`, 2026-05-08): GLO-002 `Cmd+Shift+K` data-loss closed.** The window-level `Cmd+Shift+K` handler from PR #32 silently lost user data — CodeMirror's `standardKeymap` binds `Mod-Shift-k` to `deleteLine`, which fired before the event bubbled to window, so every press with a selection deleted the line, collapsed the selection, and opened an empty form. Fixed by binding inside `createEditorExtensions` at `Prec.highest` so it overrides `deleteLine` and reads the live selection from the focused view; per-side callbacks (`onSourceAddToGlossary` / `onTargetAddToGlossary`) plumbed through `EditorView` → `SplitView` → `Editor`; broken window listener removed. Followup `e309610` consolidates the two side-specific handlers into a single `handleAddToGlossary(side, selection)` and moves the callback-ref-current assignments out of render into a `useEffect` to satisfy `react-hooks/refs` (eslint-config-next@16) under the repo's `--max-warnings=0` policy. End-to-end verified via `playwright-cli` (target/source/no-selection prefill paths, line preserved, Cmd+K wordlist regression clean); 536 vitest tests pass. |
| **3f** | ALUPEC Phonology Rule | Done | Impossible digraph combinations — PR #31 |
| **3g** | Brand Theming | Done | 4 switchable themes (Classic, DezNode, Kabuverdianu, Atlantic), Panu di Terra SVG pattern, CV FlagBar, TitleAccent component — `08799b9` |
| **4** | TM + Eval | Done | TM core shipped (PR #35): storage, lookup, fuzzy matching, pre-translate, TMX export, segment approval ingestion. Case-insensitive TM matching via `normalizeTMKey` (PR #38). Bundle validation hardened (`1c1acf6`). Quality Sprint sub-plan Phases 1–2 done (`019d377`, PR #39). Eval harness + TM gutter shipped via spec 026 (PR #41): `pnpm eval` batch runner with baseline + diff regression tracking, per-segment TM gutter markers in editor with hover tooltips; post-merge robustness fixes (TM gutter decoration remap, stale-band clear on manual edit). Post-026 stability (commits `59fab66`, `b235c81`, `17c2a8f`): gemini-2.5-flash baseline established at `arkhe/eval/gemini-2.5-flash-baseline.json` (14/18 pass after numerals fix); `X-Eval-Run` header pins eval-time temperature=0/topK=1 while production stays at 0.3; runner defaults to `--repeat=3` with strict-majority pass + median ALUPEC scoring. Remaining Quality Sprint Phases 3–4 tracked separately. |
| **5 (ADR-0012 P0.5)** | Optional source/target + single-pane UI | Done | Spec 029: bundle schema v0.2 → v0.3, `migrateBundle()` helper in `text-core`, single-pane EditorView/SplitView/Sidebar, silent on-load v0.2 → v0.3 migration with write-back, restoreVersion preserves single-pane — commits `e94889e`, `5d65ec4`, `c222fa1` |
| **5 (ADR-0012 Q4/Q8)** | papia.config schema + local-mode auth bypass | Done | `@papia/text-core/config` (Zod schema + `env > config-file > OS-keychain` resolver), `PAPIA_LOCAL_MODE` flag guarded by `!FLY_APP_NAME && !VERCEL` for defense-in-depth, middleware + `api-auth.ts` wired, API-key guard hardened — commits `1b31c16`, `6368f95` |
| **5 (ADR-0012 Phase 2 / P0)** | VS Code extension `vscode-papia` v0.1.0 (sideload) | Done | PR #56 (`5490d77`), spec 031 — esbuild CJS bundle (1011 KB) → VSIX 139.69 KB (6 entries); inline ALUPEC squiggles in `.md`/`.mdx`, quick-fix code actions for all `ALUPECLinter` rules + LLM-backed `suggest` action (gemini-2.5-flash via newly extracted `@papia/llm-core`); workspace lint command; compact status bar (`ALUPEC $(check)` clean / `ALUPEC $(error) N $(warning) M` with detail in tooltip incl. dialect + config source); 6 commands wired (Lint, Lint Workspace, Fix, Suggest, Select Dialect, toggle LLM); GitHub Releases workflow `release-vscode-papia.yml` (tag pattern `vscode-papia-v*`, draft via `softprops/action-gh-release@v2`, 2 MB hard ceiling); 14-step manual smoke Run A (Extension Development Host) + Run B (clean `.vsix` install in fresh user-data-dir) all-pass; 3 in-session bug fixes (removed `"type": "module"` package.json activation crash; status-bar activation race fixed via `queueMicrotask` deferred refresh + verbose label compacted to icon-only with rich tooltip; added `.vscode/launch.json` for `F5` dev-host); 950/950 tests across all packages (vscode-papia 136, llm-core 48, text-core 465, skrebe-web 301). Operator follow-ups remaining before tagging `vscode-papia-v0.1.0`: Run C (Cursor compatibility), workflow dry-run via `act` or throwaway tag, LICENSE decision. |
| **5 (ADR-0012 Phase 2 / P0 follow-up)** | VS Code extension `vscode-papia` v0.2.0 — Kriolu detection gate (spec 032) | Done | PR #58 (`2a8c585`) merged 2026-05-04, tagged [`vscode-papia-v0.2.0`](https://github.com/deznode/papia-studio/releases/tag/vscode-papia-v0.2.0) on main (149,396 bytes). **Breaking:** linter now scoped to documents marked as Kriolu via filename (`*.kea.{md,mdx}`), YAML frontmatter (`language: kea`), or new `alupec.detectKriolu` setting (`"auto"` default / `"always"` / `"never"`). Migration documented in CHANGELOG. **Added:** `Lint Workspace` reports skipped non-Kriolu files; companion `@papia/cspell-kea` workspace package ships CSpell-compatible Kriolu dictionary generated from `@papia/text-core` ALUPEC wordlist. **Changed:** status bar hidden on non-Kriolu Markdown in `auto` mode. **Fixed:** `Suggest Replacement` drift-guards the apply step (skips edit if document text at original range no longer matches the flagged word, preventing corruption from racing edits during the LLM call). 188/188 vscode-papia tests, 474/474 text-core, 301/301 skrebe-web. Two-stage release validated: throwaway `vscode-papia-v99.0.0` dry-run (workflow run `25326320572`), then real ship retagged on main after PR #58 merge to match v0.1.0 tag-on-main convention. Release infrastructure also lands `.claude/skills/release-vscode-papia/` (per-package release skill) + `scripts/release-vscode-papia.sh` (deterministic version-bump/tag/monitor helper). Spec dir: `arkhe/specs/032-vscode-papia-kriolu-detection/`. |
| **5 (ADR-0012 P1.5)** | `@papia/text-cli` v0.1.0 — pure-stateless filter | Done | PR #70 (`50f27a5`), spec 034 — new `packages/text-cli/` (26 src files, 11 test files / 71 unit + 1 execa smoke); 3 commands (`papia lint`, `papia fix`, `papia suggest`); reads stdin or file, writes stdout; eslint-style human reporter + `--format json`; `--write` for in-place fix (rejected on stdin); honors `papia.config.json` walk-up + `resolveApiKey()` precedence (literal > envVar > keychain > provider default); no network calls for `lint`/`fix`. Bundles a NodeNext + `.js`-extension migration of `@papia/text-core` and `@papia/llm-core` so both packages are now strict-ESM-consumable from outside bundlers (skola-pipeline, lefthook, CI). lefthook.yml extended with `typecheck-text-cli` + `text-cli` eslint glob. Spec dir: `arkhe/specs/034-adr0012-papia-text-cli/`. **Post-merge follow-up (PR #79, `274023e`, 2026-05-09):** publish-prep — `package.json` flipped `private: true` → public `publishConfig.access: public`; npm metadata added (license, repository, bugs, homepage, keywords for discoverability); MIT LICENSE + `license: "MIT"` field added to `text-cli` + bundled `text-core` + `llm-core` (text-core / llm-core remain `private: true` — MIT for legal cleanliness of the bundled tarball, not for separate publish, since tsup inlines both into `dist/cli.js`); README install flipped from "future npm release" to actual `npm install -g @papia/text-cli`; new `packages/text-cli/CHANGELOG.md` (Keep-a-Changelog) with v0.1.0 entry; `RELEASING.md` extended with text-cli row in 'What ships' table + manual ceremony commands. Tarball slim: `files: ["dist/cli.js", ...]` (was `["dist"]`) excludes the 2.5 MB `cli.js.map` — final tarball **192 KB → 82 KB packed (-57%), 6 files**. Workflow automation deferred; first publish runs manual. |
| **5 (ADR-0012 P1)** | Filesystem mode + `StorageAdapter` seam | Done | PR #72 (`645354e`), spec 035 — `StorageAdapter` interface in `packages/skrebe-web/src/lib/storage/adapter.ts` with `IndexedDBStorageAdapter` (no-behavior-change wrapper around the Dexie singleton; `bundles.ts` is now a thin compat shim) and new `FilesystemStorageAdapter` (Chromium File System Access API; reads/writes `<id>.md` + lazy `<id>.papia.json`); `StorageModeProvider` context + `useStorageAdapter()` hook with `papia.storageMode` localStorage; `isFilesystemModeAvailable()` feature detection. Sidecar schema lives in `@papia/text-core/bundle/sidecar.ts` (`sidecarVersion: "1.0"` literal, strict Zod, `migrateSidecar()`, `splitBundleSidecar()`); lazy-create rule per FR-5/AC-5.2 — sidecar emerges only when `annotations` / `glossaryRefs` / `tmPointers` exist (auto-injected `created` reviewLog event excluded from the payload heuristic; in-PR fix). UI: `MigrationPrompt` (idle → confirm → migrating → complete/aborted state machine; FS-mode activation gated on a `success` flag threaded through `onClose` so aborted migrations stay in IDB), `StorageBar` mode indicator + browser-support banner, Dexie v5 → v6 `archived` field for migration tracking. Bundle layer also lands `writable.abort()` in the catch path of `writeFile` to release the Chromium `.crswap` swap-file lock deterministically. Closes ADR-0012 Q2 (IDB→FS migration story) + Q6 (sidecar schema). 493/493 text-core + 355/355 skrebe-web. Also bundled: 6 package READMEs (`text-core`, `llm-core`, `text-cli`, `skrebe-web`, `data-pipeline`, `inference`, `desktop`, `training`) + `README.md` rewrite as a monorepo index with status callouts. Spec dir: `arkhe/specs/035-adr0012-filesystem-mode/`. **Post-merge follow-up (`d48fd0b`):** phantom FS-mode reload crash fixed — `papia.storageMode === "fs"` survived in localStorage but `FileSystemDirectoryHandle` did not, so adapter silently fell back to IDB while FS-only call sites (notably `editor/[id]/page.tsx` snapshot effect → `IndexedDBStorageAdapter.statFile`) still attempted FS ops and threw `NotSupportedError`. Fix: idb-adapter unsupported methods (`listFiles` / `readFile` / `writeFile` / `statFile`) converted to `async` so error becomes a rejected promise, Dexie v7 `dirHandles` table is now source of truth for "user had a folder open", `StorageModeProvider` defaults to IDB on load, "Reopen <folder>" CTA on `StorageBar` re-grants permission per session, legacy `papia.storageMode` localStorage key removed on first boot. |
| **5 (ADR-0012 Phase 5 / P2 + P4)** | Project-level workspace — folders are projects, sectioned file tree, project-root glossary + TM honored on all surfaces, autosave-on-switch session state | Done | PR #74 (`64d63f2`), spec 036 — sidebar slotted shell (`Sidebar.tsx` ~150L shell with header/collapse/footer; body slot filled at page level with `<BundleList/>` in IDB mode vs `<FileTree/>` in FS mode) + `BundleList` extracted (W1); `StorageAdapter` extended with `listFiles` / `readFile` / `writeFile` / `deleteFile` / `rename` / `statFile` (idb-adapter throws `NotSupportedError` for FS-only ops); `FileItem` / `FileTree` / `FileTreeSection` / `ProjectPanel` components; `section-classifier` with picomatch glob semantics (convention defaults `drafts/**/*.md` → Drafts, root → Other; overridable via `papia.config.json` `sidebar.sections`) (W2); `papia.glossary.json` + `papia.tm.json` Zod schemas in `@papia/text-core/config/`, browser reader `project-config.ts`, `useProjectConfig` hook, `ProjectPanel` lazy-create (W3); per-tab cursor/scroll `Map<filePath, {cursor, scroll}>` via `session-state.ts`, 500 ms debounced `useAutosaveOnSwitch` flushing on switch / `visibilitychange` / unmount, `?file=` URL routing via `history.replaceState` (no history pollution), `useExternalEditDetection` + `StorageAdapter.statFile` mtime snapshot/compare with `markAwaitingReload` semantics, `editor/[id]/page.tsx` wires capture-on-cleanup + restore-after-load (W4); `ALUPECLinter.lint()` signature extended to accept optional `glossary` + `source`, folding `GlossaryCheck` output and de-duping by `(start, end, type, severity)`; skrebe-web `project-glossary-source` resolver routes project entries (FS mode) vs IDB fallback into `useAnnotations` + suggestions `glossaryContext`; text-cli `load-glossary` walk-up mirrors `findConfigUp`, `loadConfig` surfaces `glossary` + `glossarySource`, `lint` / `fix` thread it into `linter.lint()`; vscode-papia `workspace-config` loader + `FileSystemWatcher` scoped to `workspaceFolders[0]` triggers `relintAll` for hot squiggle refresh on `papia.glossary.json` change (W5). Bonus: `slugifyTitle` util for filesystem-safe filenames; `BundleMeta.title` + `fileExtension` fields; `sidecarSchema` extension to persist title + fileExtension; `rename()` added to `StorageAdapter` (fs-adapter preserves extension on save/load + slug-on-create + rename; idb-adapter rename); `Header.onTitleCommit` + `page.tsx` rename pipeline; `FileItem` strips extension in display. Also lands `useExternalEditDetection` redesign (`markAwaitingReload` + memoized return) and `useAutosaveOnSwitch` unmount-flush pairing path+content. Final gates: lint 0 errors / 25 warnings, text-core 529/529, skrebe-web 498/498, text-cli 79/79, vscode-papia 195/195, `pnpm -r typecheck` clean, `build:web` clean (9 routes). Released as [`v0.10.0`](https://github.com/deznode/papia-studio/releases/tag/v0.10.0) on 2026-05-06. Spec dir: `arkhe/specs/036-adr0012-phase5-workspace/`. |
| **6 / Marketing** | Papia Studio marketing landing + route restructure | Done | PR #77 (`4692a97`), spec 037 — new `(marketing)` route group at `/` with Kriolu-led `Hero` ("Bu ta papia. Nu ta skrebe."), 6-tool scattered→snap `ToolGrid` (Skrebe, Papia ASR, Dictionary, papia CLI, vscode-papia, cspell-kea), `MarketingHeader`, `Footer`, `ToolCard`, `GithubIcon` components. Skrebe app moved to `/skrebe` under new `(app)` route group with thinned root `layout.tsx` + per-page metadata wired via the `(app)` layout (FR-007). Tailwind v4 fix: replaced no-op `motion-reduce:transform-none` / `max-md:transform-none` with explicit `*:translate-none *:rotate-none` resets so cards correctly snap on mobile (390×844 static stack) and under `prefers-reduced-motion: reduce` (v4 emits individual `translate`/`rotate` properties, not the legacy `transform` matrix). Internal CTAs use Next.js `<Link>` for client-side nav; external links (Footer + MarketingHeader) hardened with `rel="noopener noreferrer"` to drop `Referer` on outbound clicks. Local-mode `Clerk auth()` crash on `/` guarded via `isLocalMode` check. Spec FR-003 corrected: `redirect("/skrebe")` from a Server Component returns HTTP 307 (not 308). Waves 1–4 (T-01..T-18) all closed in PR #77. Spec dir: `arkhe/specs/037-papia-studio-landing/`. |
| **Deep-Link Contract (Waves A/B/C)** | Cross-consumer Skrebe URL helper, path-aware FS-mode resolution, `papia` CLI native deep-link emission | Done | PR #85 (`501244d`), 2026-05-12 — design at `docs/superpowers/specs/2026-05-11-skrebe-deep-link-contract-design.md` with wave plans (`2026-05-11-wave-{a,b,c}-*.md`); contract published at `docs/skrebe/20-architecture/deep-link-contract.md`. **Wave A (text-core):** new `@papia/text-core/deep-link` module — `buildSkrebeEditorUrl` / `buildSkrebeEditorPath` (origin-less variant) / `parseSkrebeEditorUrl` / `buildVSCodeUrl` / `buildFinderUrl` (`3e8f3d1`); degenerate-basename hardening for empty post-extension stripping (`fafe27c`); `ParsedSkrebeUrl.filePath` marked untrusted input via type docs (`7192984`); skrebe-web `active-file` reads now route through `parseSkrebeEditorUrl` (`db33283`); dev-only warn on malformed `/editor/` URLs (`39d5f1f`). **Wave B (skrebe-web FS-mode):** `StorageAdapter` gains `loadByPath()` (`688d9ad`) + path-aware `save` / `delete` / `rename` (`184de47`); editor `[id]/page.tsx` rewritten for path-aware bundle resolution + unified `FileTree` nav (`4598491`); new `IdbDeepLinkFallbackToast` component surfaces "Deep-link requires filesystem mode" as a non-blocking toast deferred one paint frame (`3f352d0`); asymmetric extension-cleanup regression locked in `fs-adapter.test.ts` (`749b8af`); Wave B prototype tests added then removed once the production path validated (`5b25a5c`, `92d0e80`); pipeline-app coordination note added on prototype-delete commit. **Fixed latent silent-data-divergence bug as side-effect:** `handleSelectFile` previously branched on `path.includes("/")` so a nested-file FileTree click updated `?file=` but left `bundleId` pointing at the wrong root-level bundle — editor presented that bundle's sidecar / review log / glossary while autosave wrote nested-file bytes (pre-existing, independent of deep-links). **Wave C (text-cli):** `editor-registry` + `markdown` + `template` reporters with `--editor=<name>` (named registry, includes `skrebe`) + `--editor-url-template=<template>` (escape hatch) flag pair so the `papia` CLI emits Skrebe deep-links natively in its markdown report. Pipeline-app sheds hand-rolled URL emitter (cross-repo coupling broken). **Non-goals deferred:** cross-directory rename/move UX, path-as-identity migration of existing IDB bundles, `meta.path` persistence in `.papia.json` sidecars (in-memory only), multi-root workspace, vscode-papia URL emission (joins helper consumers only if/when it grows that feature). |
| **Quality Sprint Phase 3 / ADR-0011 Phase 0** | Blank gloss-leakage signatures in extracted wordlist | Done | `blank_leaked_glosses` runs after `deduplicate_entries` in `packages/data-pipeline/src/extract_dictionary.py`; 755 entries blanked across 87 `(english, variants[])` collisions across ≥3 unrelated parents; Kriolu word side preserved; `linter.test.ts`/`wordlist.test.ts` tightened to `confidence ≥ 0.5` alongside `hasWord()`; `scripts/audit/probe-gloss-leakage.mjs` reports 0 suspect blocks; pytest 119/119, `pnpm test:core` 420/420, `pnpm test:web` 335/335 — PR #53 (`accd7f1`). Unblocks Phase 1 typed variant classifier. |
| **ADR-0011 Phase 1 (PR #54, `9354c4c`)** | Typed variant fields v2.0.0 + breaking text-core API rewrite | Done | `DialectVariants` Pydantic submodel; tightened classifier (POS-equality + 3 new phonological rules); 50-row stratified validation sample (100% on `dialect_variant @ 0.95`, hand-curated residual on orthographic bucket); `alupec-wordlist.json` regenerated to v2.0.0/`schema_version: 2`; six new typed APIs (`isOrthographicVariant`, `getOrthographicCorrection`, `isDialectVariant`, `getDialectVariants`, `getOrthographicVariants`, `getSynonyms`) replacing `isVariant`/`getCorrectSpelling`/`getVariants`; `filterWordEntriesByDialect` in `dialect/mapping.ts`; full test rewrite. Spec: `arkhe/specs/030-adr0011-close/`. |
| **ADR-0011 Phase 2 (PR2, branch `feat/030-adr0011-pr2-eval-docs`)** | Eval verification + ADR flip + needs-review surfacing | In Flight | `matchesKeyword` ortho-equivalence wired into `score.ts`; `apply_wordlist_additions` post-extraction merge with `_source_note` provenance; 6 hand-curated watched-pair entries in `arkhe/audit/wordlist-additions.json`; gemini-2.5-flash baseline regen → 16/18 pass (was 14/18); all three watched pairs (gp-014, gp-015, gp-018) locked to 3/3 stable; gp-010 bonus flip; T-29 surfaces 755 confidence:0 entries via virtual `needs-review` flag (`DictEntry.confidence` propagated, `useDictionaryEntries.flagsOnly` extended, badge in `DictionaryEntryRow`). ADR-0011 flipped Proposed → Accepted with implementation-outcome addendum. Per-pair narrative in `arkhe/specs/030-adr0011-close/eval-delta.md`. |
| **TypeScript strictness** | `noUncheckedIndexedAccess` adoption in JS packages | Done | Flag enabled in `packages/text-core/tsconfig.json` and `packages/skrebe-web/tsconfig.json` (already on in `packages/desktop`); 215+88 errors fixed; explicit guards landed in `versions.ts` (`hasContentChanged` fail-safe to "needs snapshot"), `glossary-io.ts` CSV row guard, `translateWithTM.ts` TM-result guards, `linter.ts:43` `preserveCase()` empty-string defense — PR #52 (`15671a5`) |

### Production Infrastructure

- **Domain:** papia.studio (Fly.io, `iad` region, shared IPv4 per ADR-0009); `skrebe.app` 301 redirects to papia.studio (ADR-0010)
- **Auth:** Clerk + Supabase OAuth with rate-limited demo access
- **Rate limiting:** Token bucket with reset time tracking (`X-RateLimit-Reset` headers)
- **Health check:** `GET /api/health` with 30s polling interval
- **Deploy:** `scripts/deploy-skrebe.sh` with pre-flight checks (flyctl, git state, secrets)
- **Release:** GitHub Actions workflow (`.github/workflows/release.yml`)
- **Scaling:** Auto-stop enabled, min 0 machines, 512 MB RAM shared CPU
- **Secrets:** SOPS + age for encrypted secrets management (PR #34)
- **Framework:** Next.js 16 + React 19 (upgraded from Next.js 15 in PR #36)
- **CI:** GitHub Actions workflow with 3 parallel jobs — lint (ESLint + Ruff), test-js (Vitest), test-python (pytest) — triggered on PRs and pushes to main (PR #37)
- **Pre-push typecheck:** `lefthook.yml` runs `pnpm typecheck` per touched package (text-core, llm-core, skrebe-web; vscode-papia already had one) before push, catching type regressions before CI; perf wall-clock assertions in `fuzzy.test.ts` + `lint-workspace.test.ts` are CI-aware via `process.env.CI` (`cf98939`, `951671d`)

### Test Coverage

| Area | Files | Notes |
|------|-------|-------|
| API routes | `route.test.ts` for `/api/translate` and `/api/suggest` | Mocked LLM responses |
| Prompts | `translate-prompt.test.ts`, `suggest-prompt.test.ts`, `glossary-formatter.test.ts` | Prompt construction, formatting, and persona directives (preserve-numerals assertion added with `b235c81`) |
| Model | `model-factory.test.ts` | Multi-provider model creation (Google, Anthropic, OpenAI, BYOK) |
| Hooks | `useSuggestions.test.ts`, `useReviewLog.test.ts`, `useIsMobile.test.ts` | Core interaction hooks + responsive |
| Services | `translationService.test.ts`, `suggestService.test.ts`, `translateWithTM.test.ts` | Service layer + TM-augmented translation |
| Auth/Rate | `api-auth.test.ts`, `api-key-store.test.ts`, `rate-limit.test.ts` | Full rate limiting coverage |
| Mobile UI | `MobileTabBar.test.tsx`, `BottomSheet.test.tsx`, `Drawer.test.tsx` | Responsive components |
| Glossary | `glossary-completion.test.ts`, `glossary-decorations.test.ts`, `glossary-gaps.test.ts`, `useEffectiveGlossary.test.ts` | Editor integration + merge logic |
| Dictionary | `peace-corps-provider.test.ts`, `registry.test.ts`, `word-corrections.test.ts` | Provider registry + corrections |
| TM Storage | `translation-memory.test.ts` | IndexedDB TM operations (store, lookup, approval ingestion) |
| text-core TM | `fuzzy.test.ts`, `lookup.test.ts` | Fuzzy matching (Dice coefficient) + exact/fuzzy lookup |
| text-core Tokenizer | `normalize.test.ts`, `phrases.test.ts`, `pipeline.test.ts`, `segment-sentences.test.ts`, `tokenize-words.test.ts` | Full tokenization pipeline |
| text-core Eval | `alupec-score.test.ts` | ALUPEC compliance scoring |
| text-core Bundle | `validate.test.ts` | Field-level checks: `meta.id`, `sourceLanguage`, `targetLanguage`, `source.text`, `target.text` (17 tests, `1c1acf6`) |
| text-core Wordlist | `wordlist.test.ts` | Includes 5 Phase 1 cleanup regressions: OCR=0, calques=0, word/variant accents normalized, ñ preserved (`019d377`); ADR-0011 Phase 0 added confidence-gated `hasWord` assertions, 755 leakage entries blanked (`accd7f1`) |
| E2E | `phase0-acceptance.spec.ts` | Bundle CRUD (F1-F4, F10) |
| E2E | `enhanced-prompts.spec.ts` | 9 steps: prompt threading, lint CSS assertions (P2-002), review log accepted event (P2-003), dismiss + rejected event (P2-004) |
| E2E | `llm-regression.spec.ts` | 18 golden pairs from `golden-pairs.json` against `/api/translate` (tagged `@llm-regression`, spec 019; expanded with conditional, comparative, subordinate, reported speech in PR #39) |
| Storage seam | `idb-adapter.test.ts`, `fs-adapter.test.ts`, `feature-detect.test.ts` | `StorageAdapter` parity (IDB) + `FilesystemStorageAdapter` against File System Access API mocks + Chromium feature detection (spec 035, PR #72); spec 036 W2 extends both with file-CRUD parity (`listFiles` / `readFile` / `writeFile` / `deleteFile` / `rename` / `statFile`; idb throws `NotSupportedError` for FS-only ops) |
| Migration UI | `MigrationPrompt.test.tsx` | Idle → confirm → migrating → complete/aborted state machine; `success`-flag activation contract; aborted-migration stays-in-IDB regression (spec 035, PR #72) |
| text-core Sidecar | `sidecar.test.ts` | Strict Zod schema, defaults, `splitBundleSidecar()` lazy-create boundary including AC-5.2 negative test (no sidecar emitted when only the auto-injected `created` reviewLog event is present); spec 036 extends with `title` + `fileExtension` persistence |
| Workspace components | `FileItem.test.tsx`, `FileTree.test.tsx`, `FileTreeSection.test.tsx`, `ProjectPanel.test.tsx`, `BundleList.test.tsx` | Spec 036 W1–W3 sidebar refactor + sectioned file tree + project panel (FR-5 lazy-create) — PR #74 |
| Section classifier | `section-classifier.test.ts` | picomatch glob matching for `drafts/**/*.md` / project-root convention defaults + `papia.config.json` `sidebar.sections` overrides — spec 036 W2 |
| Project config | `project-config.test.ts`, `useProjectConfig.test.ts` | Spec 036 W3 browser reader for `papia.glossary.json` / `papia.tm.json` (Zod-validated) + lazy-create boundary |
| Session state | `session-state.test.ts`, `useAutosaveOnSwitch.test.ts`, `active-file.test.ts`, `useExternalEditDetection.test.ts` | Spec 036 W4 cursor/scroll preservation + 500ms debounced autosave (flush-on-switch / visibilitychange / unmount with paired path+content) + `?file=` URL routing + mtime drift detection with `markAwaitingReload` semantics |
| text-core Slug | `slug.test.ts` | Filesystem-safe filename derivation from bundle titles (spec 036 bonus — `slugifyTitle`) |
| vscode-papia Workspace config | `workspace-config.test.ts` | Spec 036 W5 loader + `FileSystemWatcher` scoped to `workspaceFolders[0]`; reload triggers `relintAll` for hot squiggle refresh on `papia.glossary.json` change |
| ALUPECLinter glossary fold | `linter.test.ts` (extended) | Spec 036 W5: `lint()` signature accepts optional `glossary` + `source`, folds `GlossaryCheck` output, de-dups by `(start, end, type, severity)` |
| ASR → Skrebe handoff | `transcript-to-bundle.test.ts`, `TranscriptPanel.test.tsx` | Theme 6 / A6 — `buildTranscriptBundleInput` happy path + `provenance` threading through `CreateBundleInput`; `Open in Editor` button enabled/disabled state during bundle creation (PR #76) |
| idb-adapter unsupported-op | `idb-adapter.test.ts` (extended) | Phantom-FS reload fix — `listFiles` / `readFile` / `writeFile` / `statFile` now async-rejecting `NotSupportedError` with simplified assertions (`d48fd0b`, `4857ee3`) |
| text-core Deep-Link | `build.test.ts`, `parse.test.ts`, `finder.test.ts`, `vscode.test.ts`, `roundtrip.test.ts` | URL helper round-trip with nested paths, degenerate-basename rejection (`fafe27c`), untrusted-input `filePath` posture (`7192984`), VS Code + Finder URL variants (PR #85) |
| Storage path-aware ops | `fs-adapter.test.ts` (extended +700L) | `loadByPath()` + path-aware `save` / `delete` / `rename` parity; asymmetric extension-cleanup regression (`749b8af`); PR #85 |
| IDB deep-link fallback toast | `idb-deep-link-fallback-toast.test.ts` | One-paint-frame deferral; non-blocking "Deep-link requires filesystem mode" surface for IDB-mode users hitting `/editor/...?file=` (`3f352d0`) |
| Active-file deep-link parsing | `active-file.test.ts` (extended) | Routes through `parseSkrebeEditorUrl` (`db33283`); dev-only warn on malformed `/editor/` (`39d5f1f`) |
| text-cli editor registry + reporters | `editor-registry.test.ts`, `markdown.test.ts`, `template.test.ts` | Named `--editor=skrebe` registry + `--editor-url-template=<tpl>` template substitution (PR #85, Wave C) |

**Totals:** 48 Vitest unit test files (skrebe-web) + 32 test files (text-core) + 15 test files (text-cli) + 15 test files (vscode-papia, unchanged) + 6 test files (llm-core, unchanged); 148 pytest tests across `inference` + `data-pipeline`, 3 Playwright E2E suites
**Scripts:** `pnpm test:e2e` (all E2E), `pnpm test:llm-regression` (LLM-only)

---

## Papia ASR (Speech Recognition)

### Web-First Plan (ADR-0007)

| Phase | Scope | Status | Evidence |
|-------|-------|--------|----------|
| **1** | Local FastAPI + Web UI | Done | Bug fixes (MIME type, platform imports), pytest coverage, live E2E validated — spec 018 |
| **2** | Cloud Inference + Backend Toggle | Not started | `modal_app.py` does not exist. BackendToggle points to placeholder URL. |
| **3** | Polish & Deploy | Not started | Connection status indicator not built. |
| **Theme 6 / A6** | ASR → Skrebe handoff ("Open in Editor") | Done | PR #76 (`1bf89a9`) — `buildTranscriptBundleInput` helper in `packages/skrebe-web/src/lib/papia/transcript-to-bundle.ts` builds a target-only `.papia.json` bundle from the live transcript; `meta.source = "asr"` set via new optional `provenance` field on `CreateBundleInput` (threaded through both `IndexedDBStorageAdapter.create()` and `FilesystemStorageAdapter.create()`); "Open in Editor" button on `TranscriptPanel` calls `RecordingInterface` handler which creates the bundle and `router.push(`/skrebe/editor/${id}`)`s; button disabled while bundle creation is in flight. Audio blob discarded in v1 (the existing "Download Audio" still works). Closes Papia ASR backlog Theme 6 / A6. Design doc: `docs/superpowers/specs/2026-05-06-theme-6-asr-skrebe-handoff-design.md`. |

### ASR Components Built (Phase 1)

**Backend:** `packages/inference/src/http_server.py` — FastAPI with `POST /api/transcribe` and `GET /api/health`
**Frontend:** `/papia` route with RecordButton, TranscriptPanel, BackendToggle, AudioVisualizer, RecordingTimer, ErrorState
**Hooks:** `useAudioRecorder.ts`, `useTranscribe.ts`, `useAudioAnalysis.ts`
**Config:** `src/lib/asr/config.ts` with local/cloud URL routing
**Tests:** `tests/test_health.py`, `tests/test_transcribe.py` — pytest with mocked transcription backend

### What Was Fixed (Spec 018)

The following integration bugs were found and resolved during the P1 live end-to-end validation:

1. **MIME type normalization** — `audio/webm;codecs=opus` from the browser caused wrong file extension lookup. Fixed by stripping codec qualifiers before extension mapping and defaulting to `.webm`.
2. **Platform-conditional imports** — `import mlx_whisper` and `from faster_whisper import WhisperModel` crashed on platforms where either library was absent. Fixed with `try/except ImportError` guards.
3. **Model reload on name change** — faster-whisper model was not reloaded when the configured model name changed. Fixed to detect and reload.

---

## Planned Work (User Story Backlog)

| Priority | Group | Stories | Status |
|----------|-------|---------|--------|
| **P1** | Close ASR Integration Gap | P1-001 to P1-004 | Done (spec 018) |
| **P2** | Strengthen Test Coverage | P2-001 to P2-005 | Done (spec 019) |
| **P3** | Ship ASR Cloud Path | P3-001 to P3-003 | Not started |
| **P4** | Housekeeping | P4-001 to P4-005 | Done (spec 017) |

### Story Details

**P1 — ASR Integration (4 stories) — Done**
- P1-001: Live end-to-end recording and transcription test — Done (`3b3c13f`, `304f520`)
- P1-002: Diagnose and resolve integration bugs — Done (MIME type, platform imports, model reload)
- P1-003: Inference health endpoint pytest — Done (`918705d`)
- P1-004: Inference transcription pytest with fixture audio — Done (`918705d`)

**P2 — Test Coverage (5 stories) — Done**
- P2-001: E2E translate flow — Done (covered by `enhanced-prompts.spec.ts` Steps 1+4)
- P2-002: E2E ALUPEC lint decoration assertion — Done (Step 5 lint CSS class check — `51bea88`)
- P2-003: E2E review log accepted event — Done (Step 8 Review Log verification — `51bea88`, amended `f37b055`)
- P2-004: E2E dismiss flow + rejected event — Done (Step 9 dismiss + Review Log — `51bea88`, amended `f37b055`)
- P2-005: LLM regression golden pairs — Done (`llm-regression.spec.ts` + 14 golden pairs — `51bea88`, expanded in PR #35)
- ~~P2-006: pytest inference health endpoint~~ — Covered by P1-003
- ~~P2-007: pytest `transcribe_bytes` with mock audio~~ — Covered by P1-004

**P3 — ASR Cloud (3 stories)**
- P3-001: Deploy Modal serverless ASR endpoint
- P3-002: Wire BackendToggle to real Modal URL
- P3-003: Backend connection status indicator

**P4 — Housekeeping (5 stories) — Done**
- P4-001: README quick-start for Skrebe — Done (`9271773`)
- P4-002: README monorepo structure overview — Done (`9271773`)
- P4-003: README architecture linking to ADRs — Done (`9271773`)
- P4-004: Add `DEPRECATED.md` to `packages/desktop/` — Done (deprecation notice in package.json)
- P4-005: Remove desktop from active workspace — Done (`a34006c`)

Story details: [`arkhe/roadmap/requirements/`](../arkhe/roadmap/requirements/)

---

## Spec Pipeline

| Spec | Title | Status | Evidence |
|------|-------|--------|----------|
| 000 | Trust Guards | Complete | Merged to main |
| 01 | Phase 1c TMA/Negation | Complete | PR #6 |
| 02 | Version History UI | Complete | `2fa521a` |
| 03 | Papia ASR UI | Complete | `/papia` route |
| 04 | MVP Enhancement Sprint | Complete | PRs #8-#12 |
| 05 | Polish Sprint | Complete | PRs #17-#18 |
| 06 | Sidebar Collapse | Complete | Merged |
| 07 | Papia Design Alignment | Complete | Merged |
| 08 | Settings Page | Complete | Merged |
| 09 | Translation API Refactor | Complete | Merged |
| 010 | Suggestions Interface | Complete | PRs #13-#15 |
| 011 | Review Log Approvals | Complete | Merged |
| 012 | Skrebe Polish Deploy | Complete | Merged |
| 013 | Skrebe Fly.io Deploy | Complete | PRs #19, #21 |
| 014 | Supabase Auth Demo | Complete | Merged |
| 015 | Clerk Auth Migration | Complete | PR #24 |
| 016 | Multi-Provider AI | Complete | PRs #25-#26 |
| 017 | P4 Housekeeping | Complete | `a34006c`, `9271773` |
| 018 | P1 ASR Integration | Complete | `918705d` to `304f520` |
| 019 | P2 Test Coverage | Complete | Steps 5-9, LLM golden pairs, amend pass — `51bea88`, `f37b055` |
| 020 | Mobile Responsive Redesign | Complete | MobileTabBar, BottomSheet, Drawer — PR #30 |
| 021 | ALUPEC Phonology Rule | Complete | Impossible digraph combinations — PR #31 |
| 022 | Glossary Management UX | Complete | Inline highlighting, autocomplete, global glossary, add-from-selection — PR #32 |
| 023 | Glossary UX Polish | Complete | Add-to-dictionary from annotations, scope toggle — PR #32 |
| 024 | Glossary Gap Detection | Complete | Yellow underlines for missing translations — PR #32 |
| 025 | Dictionary Browser | Complete | Pluggable providers, inline editing, patch export — PR #32 |
| 026 | Eval Harness + TM Gutter | Complete | Phase 4 closure (PR #41): `pnpm eval` runner with baseline + diff, TM gutter CodeMirror extension with hover tooltips, segment band exposure on `TMTranslationResult`; gemini-2.5-flash baseline + variance suppression shipped 2026-04-30 (commits `59fab66`, `b235c81`, `17c2a8f`) |
| 027 | Docling Table-Structure Experiment | Reverted | Full revert per `arkhe/specs/027-docling-table-structure/result.md`; Docling held at 2.69.1; informed Spec 028 framing |
| 028 | Docling 2.92 Parser-Delta Investigation | Complete | PR #43: Docling 2.92.0 + ALUPEC normalization + cleanup gates in `extract_dictionary.py`; pytest 116/116, `pnpm test:core` 405/405 — `4debc83`, `36364b5` |
| 029 | ADR-0012 Phase 1 — Optional source/target | Complete | Bundle schema v0.2 → v0.3, single-pane editor, on-load migration with write-back — `e94889e`, `5d65ec4`, `c222fa1` |
| 030 | ADR-0011 Close — Typed Variants | Complete | v2.0.0 wordlist + typed APIs + eval verification + ADR flip + needs-review surfacing — PRs #54 (`9354c4c`), #55 (`8e5fa9b`); Spec dir: `arkhe/specs/030-adr0011-close/` |
| 031 | ADR-0012 Phase 2 — vscode-papia | Complete | VS Code extension v0.1.0 sideload-ready (.vsix 139.69 KB), `@papia/llm-core` extracted, GitHub Releases workflow, manual smoke Run A + Run B all-pass — PR #56 (`5490d77`); Spec dir: `arkhe/specs/031-adr0012-phase2-vscode/` |
| 032 | vscode-papia Kriolu detection gate | Complete | Linter scoping via filename / `language: kea` frontmatter / `alupec.detectKriolu` setting; `@papia/cspell-kea` companion package; status bar `auto`-mode hide for non-Kriolu Markdown; Suggest drift guard — PR #58 (`2a8c585`), released as [`vscode-papia-v0.2.0`](https://github.com/deznode/papia-studio/releases/tag/vscode-papia-v0.2.0); Spec dir: `arkhe/specs/032-vscode-papia-kriolu-detection/` |
| 033 | Eval CI integration | Shipped (2026-05-05) | `.github/workflows/eval.yml` runs `pnpm eval` against the pinned baseline on weekly cron + `workflow_dispatch` + path-filtered `pull_request` triggers; standalone runner mode (`EVAL_STANDALONE=1`) skips Next.js boot for CI; `topK` option added to `GeminiProviderOptions` for variance-suppression parity (`temperature: 0 + topK: 1`); 90-day artifact retention + sticky `eval-regression` PR comment with `delete: true` clear-on-clean-run; fork-PR safety guard. Smokes verified: A/B/C (runs `25352461861`/`25352569555`/`25352670429`), D (run `25375234066` post-merge `workflow_dispatch` on main, clean), E (this PR — path-filter negative). Merged via PR #67 (`b21186f`); path-filter widened to also cover `translateWithTM` service + `/api/translate` route handler in PR #69 (`ff3bbe3`). Spec dir: `arkhe/specs/033-eval-ci-integration/` |
| 034 | `@papia/text-cli` (ADR-0012 P1.5 pure-stateless) | Complete | PR #70 (`50f27a5`); branch `feat/text-cli-spec-034`; 71/71 unit + 1 execa smoke pass; text-core regression 474/474; spec marked Complete. **npm publish-prep landed via PR #79 (`274023e`, 2026-05-09)** — package flipped to public + MIT-relicensed + 82 KB slim tarball; manual `npm publish` run pending. Spec dir: `arkhe/specs/034-adr0012-papia-text-cli/` |
| 035 | ADR-0012 P1 — Filesystem Mode | Complete | PR #72 (`645354e`); branch `feat/035-adr0012-filesystem-mode`; `StorageAdapter` seam + `FilesystemStorageAdapter` + sidecar schema (`sidecarVersion "1.0"`) + `MigrationPrompt` UI; closes ADR-0012 Q2 (IDB→FS migration) + Q6 (sidecar schema); test:core 493/493 + test:web 355/355; 4 in-PR fix commits during code-review verification (FR-5/AC-5.2 lazy-create regression, FS-mode activation gating on `success` flag, `writable.abort()` hygiene, button class fix). Spec dir: `arkhe/specs/035-adr0012-filesystem-mode/` |
| 036 | ADR-0012 Phase 5 — Project-level workspace | Complete | PR #74 (`64d63f2`); branch `feat/036-adr0012-phase5-workspace`; sidebar slotted shell + sectioned file tree + project-root glossary/TM (`papia.glossary.json` / `papia.tm.json` Zod schemas) honored across skrebe-web + text-cli + vscode-papia; ALUPECLinter signature extended with optional `glossary` + `source`; per-tab cursor/scroll session state with 500ms debounced autosave-on-switch; `?file=` URL routing; external-edit detection via `StorageAdapter.statFile`; `slugifyTitle` util + `BundleMeta.title`/`fileExtension` + `rename()` on `StorageAdapter`. Closes ADR-0012 P2 (folder = project) + P4 (multi-surface coverage). Final gates: lint 0/25, text-core 529/529, skrebe-web 498/498, text-cli 79/79, vscode-papia 195/195. Released as [`v0.10.0`](https://github.com/deznode/papia-studio/releases/tag/v0.10.0) on 2026-05-06. Spec dir: `arkhe/specs/036-adr0012-phase5-workspace/` |
| 037 | Papia Studio Marketing Landing | Complete | PR #77 (`4692a97`); branch `feat/papia-studio-landing`; new `(marketing)` route group at `/` with Kriolu-led Hero + 6-tool scattered→snap ToolGrid + MarketingHeader + Footer; Skrebe app moved to `/skrebe` under new `(app)` route group; Tailwind v4 individual-`translate`/`rotate` reset for reduced-motion + mobile static stack; internal CTAs via Next.js `<Link>`; external links hardened with `rel="noopener noreferrer"`; local-mode Clerk `auth()` crash on `/` guarded; HTTP 307 redirect documented. Waves 1–4 (T-01..T-18) all closed in PR #77. Spec dir: `arkhe/specs/037-papia-studio-landing/` |

38 specs tracked under `arkhe/specs/`: 36 complete/shipped, 1 reverted (027), 1 superseded by ADR direction. **Plus 1 design doc + 3 wave plans under `docs/superpowers/specs/` and `docs/superpowers/plans/` for the Skrebe Deep-Link Contract (PR #85, 2026-05-12).** No specs in-progress or blocked.

---

## Architecture Decision Records

| ADR | Decision | Status |
|-----|----------|--------|
| 0001 | Hybrid pnpm + uv monorepo | Active |
| 0002 | CodeMirror 6 editor | Active |
| 0003 | ZeroMQ IPC | Superseded by 0007 |
| 0004 | Local-first IndexedDB via Dexie | Active |
| 0005 | Four Primitives architecture | Active |
| 0006 | Word list validation for digraph rules | Active |
| 0007 | Web-first hybrid ASR (deprioritizes Electron) | Active |
| 0008 | English UI labels for MVP | Active |
| 0009 | Shared IPv4 on Fly.io | Active |
| 0010 | skrebe.app → papia.studio 301 redirect | Active |
| 0011 | Typed Variant Fields | Accepted (closed 2026-05-02 across PRs #53, #54, and PR2) |
| 0012 | IDE-First Platform Architecture | Accepted (amends 0004, 0005); P0/P0.5/P1.5/P1 + Phase 2 + Phase 5 (P2 + P4) shipped — Q2 (IDB→FS migration) / Q6 (sidecar schema) closed via spec 035; folder-as-project + project-root glossary/TM across all surfaces closed via spec 036 |

---

## Risk Register

| Risk | Likelihood | Impact | Score | Mitigation |
|------|-----------|--------|-------|------------|
| ~~ASR never validated end-to-end~~ | — | — | **Closed** | Validated via spec 018 live E2E test |
| ~~Inference package has zero tests~~ | — | — | **Closed** | 2 pytest files added (spec 018) |
| ~~LLM translation quality drift undetected~~ | — | — | **Closed** | 14 golden pairs in `llm-regression.spec.ts` (spec 019, expanded PR #35) |
| ~~Phase 1-2 features lack E2E coverage~~ | — | — | **Closed** | Steps 5-9 in `enhanced-prompts.spec.ts` (spec 019) |
| No Kriolu-specific model (using `pt` token) | Medium | Medium | **Medium** | Fine-tuning pipeline (Papia ASR Theme 5) — **parked 2026-05-05**, see [`docs/papia-asr/roadmap.md#parked-themes`](../docs/papia-asr/roadmap.md#parked-themes) for effort breakdown (~120–195h + ~$130–350 GPU + community eval coordination) and trigger conditions to un-park |
| Cloud ASR endpoint not deployed | Low | Medium | **Low** | P3-001 Modal deployment |
| Shared IPv4 reassignment on Fly.io | Low | Low | **Low** | ADR-0009: manual DNS update + IPv6 fallback |
| ~~`packages/desktop` pulls heavy deps~~ | — | — | **Closed** | Excluded from pnpm workspace (`a34006c`) |
| ~~`phase0-acceptance.spec.ts` F1 stale selector~~ | — | — | **Closed** | Updated button selector to `/new/i` regex matching current UI (PR #38) |
| ~~`docs/skrebe/roadmap.md` lists resolved risks as Open~~ | — | — | **Closed** | Updated risk entries in skrebe + ASR roadmap files |
| ~~TM fuzzy matching has no UX surface yet~~ | — | — | **Closed** | Per-segment TM gutter markers shipped via spec 026 (band-coded dots with hover tooltip) |
| ~~TM case-sensitive matching~~ | — | — | **Closed** | `normalizeTMKey()` provides case-insensitive exact matching (PR #38) |
| ~~Eval baseline variance from LLM nondeterminism~~ | — | — | **Closed** | Best-of-N (`--repeat=3`) + eval-time temp=0/topK=1 via `X-Eval-Run` header (`17c2a8f`); remaining gp-014/gp-015/gp-018 failures are orthographic-variant cases tracked under ADR-0011 typed variant work |
| Rate limiter is in-process Map only | Medium | Medium | **Medium** | Module-scoped `Map` in `rate-limit.ts` — wiped on every Fly.io cold start (min 0 machines). 50 req/day limit unenforced across restarts. Migrate to Upstash Redis or accept at current scale. |
| `/api/health` is a static no-op | Low | Medium | **Medium** | Returns `{status: "ok"}` unconditionally — no Clerk, Gemini, or DB checks. Fly.io health checks always pass. |
| ~~`dialect_preference` not set in `createBundle()`~~ | — | — | **Closed** | `createBundle()` now sets `dialect_preference: 'general'` default (`1c1acf6`) |
| ~~`validateBundle()` shallow field checks~~ | — | — | **Closed** | Field-level validation added for `meta.id`, `sourceLanguage`, `targetLanguage`, `source.text`, `target.text` with 17 unit tests (`1c1acf6`) |
| IndexedDB local-only with no backup warning | Low | Medium | **Low** | Spec 035 (PR #72) ships filesystem mode for Chromium users — `MigrationPrompt` offers one-click `IDB → folder of .md/.papia.json files` migration on first Open Folder. IDB still the default; non-Chromium users + users who decline migration retain original risk profile, hence not closed. |
| TM fuzzy search full table scan on main thread | Low | Medium | **Low** | `tmLookupFuzzy` calls `db.translationMemory.toArray()` then iterates O(n·m·k) in browser. Blocks UI as TM grows past ~1K entries. Defer fix until TM scale warrants it. |

---

## Recommended Next Actions

Live priorities are tracked in [`arkhe/roadmap/next-actions.md`](../arkhe/roadmap/next-actions.md). Mirror snapshot:

| # | Action | Priority | Rationale |
|---|--------|----------|-----------|
| 1 | Harden production health endpoint + rate limiter | Medium | Open Medium-severity risks: `/api/health` is static no-op; rate limiter is in-process Map wiped on every Fly.io cold start. With `PAPIA_LOCAL_MODE` isolating dev, production migration is safer to schedule |
| 2 | Publish `@papia/text-cli` v0.1.0 to npm | Medium | Implementation shipped 2026-05-05 in PR #70 (spec 034); spec 036 W5 added project-glossary plumbing; PR #85 (Wave C, 2026-05-12) added `markdown`/`template`/`editor-registry` reporters with `--editor=skrebe` + `--editor-url-template=<tpl>` deep-link emission. **PR #79 (`274023e`, 2026-05-09) landed publish-prep:** package flipped `private: true` → public `publishConfig.access: public`, MIT-relicensed (text-cli + bundled text-core / llm-core), 82 KB slim tarball / 6 files, README install flipped, `RELEASING.md` ceremony commands documented. Remaining: register `@papia` org on npm + 2FA, run `npm publish --access public`, smoke-test `npm install -g @papia/text-cli` from a fresh shell, decide sideload-vs-npm-only model for `vscode-papia` |
| ✓ | ~~Skrebe Deep-Link Contract (Waves A/B/C)~~ | Done | Closed 2026-05-12 in PR #85 (`501244d`). `@papia/text-core/deep-link` module exports `buildSkrebeEditorUrl` / `buildSkrebeEditorPath` / `parseSkrebeEditorUrl` / `buildVSCodeUrl` / `buildFinderUrl`; path-aware `FilesystemStorageAdapter` with `loadByPath()` + path-aware `save` / `delete` / `rename`; editor `[id]/page.tsx` rewritten + unified `FileTree` nav; new `IdbDeepLinkFallbackToast` deferred one paint frame in IDB-mode; `papia` CLI native deep-link emission via new `markdown` / `template` reporters + `--editor=skrebe` / `--editor-url-template=<tpl>` flag pair. Latent silent-data-divergence bug in `handleSelectFile` resolved as side-effect of Wave B (pre-existing, independent of deep-links). Pipeline-app sheds hand-rolled URL emitter — cross-repo coupling with skola.dev spec 031 (Kriolu proofread) broken. Contract published at `docs/skrebe/20-architecture/deep-link-contract.md`. Design + wave plans under `docs/superpowers/`. |
| ✓ | ~~Cut umbrella `v0.11.0` release~~ | Done | Closed 2026-05-08 13:15 UTC: tag `v0.11.0` published via `release.yml` ([release page](https://github.com/deznode/papia-studio/releases/tag/v0.11.0), [workflow run](https://github.com/deznode/papia-studio/actions/runs/25557604651)); CHANGELOG `[Unreleased]` rolled forward into `[0.11.0] - 2026-05-08`. Headlines: spec 037 marketing landing (PR #77), Papia ASR Theme 6 ASR→Skrebe handoff (PR #76), phantom-FS reload fix (`d48fd0b`); also bundles `idb-adapter` async-conversion + test simplification (`4857ee3`), Brava-dialect documentation cleanup (`4da2a33`), and an 8-spec stale-`Status:` header sweep (`7b4436d`) |
| ✓ | ~~Cut umbrella `v0.10.0` release for spec 036 (workspace UX)~~ | Done | Closed 2026-05-06 23:24 UTC: tag `v0.10.0` published via `release.yml` ([release page](https://github.com/deznode/papia-studio/releases/tag/v0.10.0)); CHANGELOG `[Unreleased]` rolled forward into `[0.10.0] - 2026-05-06`. Headline: spec 036 workspace UX (ADR-0012 Phase 5 / P2 + P4) |
| ✓ | ~~Phase 6 / Marketing — Papia Studio landing page~~ | Done | Closed 2026-05-07 in PR #77 (spec 037). New `(marketing)` route group at `/` with Kriolu-led Hero + 6-tool scattered→snap ToolGrid + MarketingHeader + Footer; Skrebe app moved to `/skrebe` under new `(app)` route group; Tailwind v4 individual-`translate`/`rotate` reset for reduced-motion + mobile static stack; internal CTAs via Next.js `<Link>`; external links hardened with `rel="noopener noreferrer"`; local-mode Clerk `auth()` crash on `/` guarded |
| ✓ | ~~Papia ASR Theme 6 / A6 — ASR → Skrebe handoff~~ | Done | Closed 2026-05-07 in PR #76. `buildTranscriptBundleInput` builds target-only `.papia.json` from transcript with `meta.source = "asr"` provenance threaded through `CreateBundleInput` + idb-adapter + fs-adapter; "Open in Editor" button on TranscriptPanel disabled while bundle creation in flight. Closes A6 backlog theme |
| ✓ | ~~Phantom FS-mode reload crash~~ | Done | Closed 2026-05-06 (`d48fd0b`). idb-adapter unsupported methods (`listFiles`/`readFile`/`writeFile`/`statFile`) async-rejecting; Dexie v7 `dirHandles` table + `dir-handle-store` helper; `StorageModeProvider` defaults to IDB on load; "Reopen <folder>" CTA on StorageBar; legacy `papia.storageMode` localStorage key removed on first boot |
| ✓ | ~~ADR-0012 Phase 5 (P2 + P4) — Project-level workspace~~ | Done | Closed 2026-05-06 in PR #74 (spec 036). Sidebar slotted shell + sectioned file tree + project-root glossary/TM across skrebe-web + text-cli + vscode-papia + autosave-on-switch session state; closes ADR-0012 P2 (folder = project) + P4 (multi-surface coverage). Final gates: lint 0/25, text-core 529/529, skrebe-web 498/498, text-cli 79/79, vscode-papia 195/195 |
| ✓ | ~~Cut umbrella `v0.9.0` release~~ | Done | Closed 2026-05-06 02:59 UTC: tag `v0.9.0` published via `release.yml` ([release page](https://github.com/deznode/papia-studio/releases/tag/v0.9.0)); CHANGELOG `[Unreleased]` rolled forward into `[0.9.0] - 2026-05-05`. Headlines: spec 035 filesystem mode (ADR-0012 P1), spec 034 papia text-cli, spec 033 eval CI, NodeNext + `.js`-extension migration of text-core/llm-core |
| ✓ | ~~Plan ADR-0012 P1 (`papia` filesystem mode)~~ | Done | Closed 2026-05-05 in PR #72 (spec 035). `StorageAdapter` seam landed with `IndexedDBStorageAdapter` (no-behavior-change Dexie wrapper) + `FilesystemStorageAdapter` (Chromium File System Access API). Sidecar schema in `@papia/text-core` (`sidecarVersion: "1.0"` strict Zod, `splitBundleSidecar()` lazy-create per FR-5/AC-5.2). `MigrationPrompt` UI handles IDB→FS migration with `success`-flag activation gating. ADR-0012 Q2 + Q6 closed. `test:core` 493/493, `test:web` 355/355 |
| ✓ | ~~Cut umbrella `v0.8.0` release~~ | Done | Closed 2026-05-04 22:44 UTC: tag `v0.8.0` published via `release.yml` ([release page](https://github.com/deznode/papia-studio/releases/tag/v0.8.0)); CHANGELOG `[Unreleased]` rolled forward into `[0.8.0] - 2026-05-04`. Narrative-only release |
| ✓ | ~~Eval harness CI integration~~ | Done | Closed 2026-05-05 in PR #67 (spec 033). `.github/workflows/eval.yml` runs `pnpm eval` against the pinned baseline on weekly cron + `workflow_dispatch` + path-filtered `pull_request`; standalone runner mode (`EVAL_STANDALONE=1`) skips Next.js boot; sticky regression comment with clear-on-clean-run; smokes A/B/C verified end-to-end. Smokes D (post-merge `workflow_dispatch`) + E (path-filter negative) deferred to follow-up |
| ✓ | ~~Tag `vscode-papia-v0.1.0` + first sideload distribution~~ | Done | Closed 2026-05-03: tag `vscode-papia-v0.1.0` on `a60bc5e` fired workflow run `25293246275` (green in 53s), draft published at https://github.com/deznode/papia-studio/releases/tag/vscode-papia-v0.1.0 (146,968 bytes). Three pre-tag gates passed (LICENSE posture documented, workflow dry-run via `vscode-papia-v0.0.0-test` throwaway, Run C Cursor smoke all-pass). Drift fixes also landed: status bar text + `joaquimscosta` → `deznode` URL alignment (`1d349df`, `93ecaf3`). New `RELEASING.md` (`d353f1d`) documents dual-track release scheme |
| ✓ | ~~Ship `vscode-papia-v0.2.0` — Kriolu detection gate (spec 032)~~ | Done | Closed 2026-05-04: PR #58 squash-merged to main as `2a8c585`, tag `vscode-papia-v0.2.0` re-cut on main (workflow run `25326877937` green) so the tag stays reachable from main per v0.1.0 convention. Released at https://github.com/deznode/papia-studio/releases/tag/vscode-papia-v0.2.0 (149,396 bytes). Two-stage validation: throwaway `v99.0.0` dry-run (workflow `25326320572`) walked the new `release-vscode-papia` skill end-to-end before the real ship. Bundled commit `f155b48` also adds `Suggest Replacement` drift-guard, `.claude/skills/release-vscode-papia/`, and `scripts/release-vscode-papia.sh` |
| ✓ | ~~ADR-0012 Phase 2 (P0): VS Code extension~~ | Done | Closed 2026-05-03 in PR #56 — vscode-papia v0.1.0 sideload-ready (.vsix 139.69 KB / 1011 KB unpacked), `@papia/llm-core` extracted, inline ALUPEC + quick-fixes + LLM `suggest`, compact status bar, GitHub Releases workflow, 14-step manual smoke Run A + Run B all-pass; 3 in-session bug fixes |
| 5 | Deploy Modal endpoint (P3-001 to P3-003) | Deferred | Cloud ASR deprioritized; local FastAPI sufficient for now |
| ✓ | ~~Quality Sprint Phase 3: Typed variant schema (ADR-0011)~~ | Done | Closed 2026-05-02 across PR #53 (gloss-leakage), PR #54 (v2.0.0 wordlist + typed APIs), PR2 (eval verification + ADR flip + needs-review). Eval delta 14/18 → 16/18; all three watched pairs locked to 3/3. Implementation-outcome addendum in ADR with per-bucket precisions and 4 explicit deviations from original Decision. |
| ✓ | ~~Quality Sprint Phase 4: verify + close~~ | Done | Closed 2026-05-01: spec 028 (PR #43) shipped programmatic equivalents of all three Phase 4 sub-items; carry-overs decided (multi_word inline, `_ORIGIN_TAGS` scoped-down for v1); Phase 3 closed via ADR-0011 |
