# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

#### @papia/skrebe-web

- **Papia speech recognition is marked "Coming soon" in the app**: it can't run in a browser yet, but the header, mobile menu and editor sidebar still linked to it. They now show it as coming soon, as the landing page already did, and the `/papia` page says the same in English and Kriolu instead of offering a desktop download that doesn't exist. In the desktop app, Papia still opens normally.
- **The VS Code extension card links to real install steps**: its "Install" button pointed at a VS Code Marketplace listing that doesn't exist. It now opens the extension's install guide on GitHub, which links the `.vsix` download and the install command for VS Code and Cursor.

## [0.17.0] - 2026-12-21

### Added

#### @papia/skrebe-web

- **Skrebe now speaks Kriolu** (specs [068](arkhe/specs/068-kriolu-ui-locale/) and [070](arkhe/specs/070-kriolu-app-locale/), [ADR-0033](docs/adr/0033-kriolu-ui-locale-strategy.md)): pick Kriolu in the language switcher, or open any page under `/kea/…`. English pages keep their current URLs.
  - **Landing page**: `/kea` is a complete Kriolu landing page ([#197](https://github.com/deznode/papia-studio/pull/197)).
  - **Editor**: the app header, sidebar, split view, panels, proofreader, word and glossary editors, and the storage and import dialogs are all in Kriolu ([#213](https://github.com/deznode/papia-studio/pull/213), [#219](https://github.com/deznode/papia-studio/pull/219)). That is about 660 strings, each one reviewed by a native speaker.
  - **Your choice is remembered**: Skrebe keeps your language for a year, and signing in returns you to the Kriolu pages.
  - **Still in English**: Settings, the standalone `/dictionary` and `/glossary` pages, the `/docs` articles, and the ALUPEC checker's messages, which come from the shared linter.

#### @papia/text-cli

- **`@papia/text-cli@0.5.0`** ([#224](https://github.com/deznode/papia-studio/pull/224)): adds the `--strict-spec` flag, the `prefer` glossary policy and automatic fixes for non-standard spellings, and `papia suggest` now uses `gemini-3.1-flash-lite`. **Breaking:** requires Node 22, and `papia lint` checks text inside `{…}` again. Details: [`packages/text-cli/CHANGELOG.md`](packages/text-cli/CHANGELOG.md#050--2026-09-27).

#### vscode-papia

- **`vscode-papia@0.6.0`** ([#228](https://github.com/deznode/papia-studio/pull/228)): one-click fixes for non-standard spellings, the `prefer` glossary policy, and `gemini-3.1-flash-lite` for **Suggest replacement**. **Breaking:** requires VS Code 1.90, and `.md` files check text inside `{…}` again. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#060--2026-09-30).

### Changed

#### @papia/skrebe-web

- **A better first look at Skrebe** (spec [069-curated-demo-seed](arkhe/specs/069-curated-demo-seed/)): the sample documents that `?seed=demo` loads have been rewritten to show what Skrebe does. There are four:
  - rich Markdown that comes through translation intact
  - a deliberately messy Kriolu draft that lights up the ALUPEC checker and the proofreader
  - a document that uses the glossary and the dictionary together
  - a Barlavento/Sotavento pair for comparing dialects
- **Loading the demo can no longer leave a half-filled workspace**: the sample data is written in a single transaction. If anything fails partway, the whole load rolls back and you can simply load the demo again.

#### @papia/text-core

- **Spelling rulings from a native speaker** ([#223](https://github.com/deznode/papia-studio/pull/223)). These apply in Skrebe's ALUPEC checker, the `papia` CLI and the VS Code extension:
  - `flam` ("tell me") is the standard spelling, not `fla-m`, because object pronouns attach without a hyphen. `fram` is also correct.
  - `kaza` is also recorded as the verb "to marry", so `El ka kaza ku el` is not flagged.
  - `xinga` is no longer treated as a misspelling of `xingua`.

### Fixed

#### @papia/skrebe-web

- **An imported dictionary collection now shows its words straight away** ([#220](https://github.com/deznode/papia-studio/issues/220)). Before, the new collection was selected but its list read "0 of 0" until you clicked another collection and back, or reloaded, even though the words had been saved.

#### @papia/text-core

- **`mas` and `ma` are now recorded as the homographs they are** ([#189](https://github.com/deznode/papia-studio/issues/189)). The bundled wordlist and the `ALUPEC_CALQUE_MAS` rule gave the two words opposite meanings. A native speaker confirmed that each word has both senses:
  - `mas` is the comparative "more" (_mas grandi_ = bigger) and is correct Kriolu. `mas` meaning "but" is Portuguese interference, so the rule suggests `ma` for it instead.
  - `ma` is the conjunction "but", and separately an adjective meaning "bad".
  - All four senses are now separate wordlist entries, so a dictionary lookup shows the sense you meant.
- **Spelling fixes keep your capitalisation** ([#225](https://github.com/deznode/papia-studio/pull/225)): a sentence-initial `Kasa` is now corrected to `Kaza`, not `kaza`.
- **`ka atxa` ("doesn't find") is no longer flagged** as negating a noun. `atxa` had been recorded as a noun; it is the verb "find".

## [0.16.0] - 2026-08-07

### Added

#### @papia/skrebe-web

- **Redesigned landing page and documentation surfaces** (spec [063-landing-docs-redesign](arkhe/specs/063-landing-docs-redesign/), [#179](https://github.com/deznode/papia-studio/pull/179)): a new visual system across the marketing site and `/docs`, with a live table-of-contents rail, quadrant navigation, and documentation search.
- **Public user documentation at `/docs`** (spec [061-skrebe-docs-content](arkhe/specs/061-skrebe-docs-content/), [ADR-0030](docs/adr/0030-mdx-pipeline-for-skrebe-user-docs.md)): ten articles covering the bilingual editor, monolingual proofread mode, bring-your-own-key setup, the proofread queue, and free-tier rate limits.
  - Organised the Diátaxis way — tutorials, how-tos, references, and explanations — and served at `/docs/{quadrant}/{slug}`.
- **Translation memory now remembers sentences, not just whole paragraphs** ([#155](https://github.com/deznode/papia-studio/pull/155)): previously a remembered translation was only reused when an entire paragraph matched one you'd already approved, so a paragraph that changed by a single sentence was re-translated from scratch. Skrebe now matches sentence by sentence — the sentences it recognizes are reused verbatim and only the new ones go to the AI. In measurement this roughly doubles how much of your past work comes back (25% → 50% reuse), and it means less waiting and fewer AI calls on edits to text you've already reviewed.
  - **Partial-coverage marker**: a paragraph that mixes remembered and newly-translated sentences now shows a distinct dot in the editor gutter, with a `(partial)` note in the hover tooltip — so you can see at a glance which paragraphs are only half from memory.
  - **No migration**: existing translation memory keeps working as-is. Nothing to convert, no action needed.
- **Proofread decisions are recorded for correction mining** (spec [059-suggest-to-save-feedback-loop](arkhe/specs/059-suggest-to-save-feedback-loop/), [#166](https://github.com/deznode/papia-studio/pull/166)): accepting, ignoring, or rejecting a proposal now captures what changed, so future work can learn from real corrections instead of guessed ones.
- **Privacy & Security policy page at `/privacy`**: documents the local-first storage posture (IndexedDB / File System Access API), how BYOK API keys are stored and forwarded, what the AI request path actually does, and your right to erasure. Linked from the marketing footer.

#### @papia/text-cli

- **`--strict-spec` flag on `lint`, `fix`, and `suggest`**: opts into the spec-strict orthography rules (`AND_COPULA`, `AND_NP_NUDGE`), which stay off by default.
  - Previously these were reachable only through the `alupec.strictSpec` key in `papia.config.json`, and `suggest` honoured neither. Either source now turns them on, and all three commands agree.

#### papia-data-pipeline

- **The Kriolu wordlist can be rebuilt from its sources and proven byte-identical** (spec [064-lexicon-build-pipeline](arkhe/specs/064-lexicon-build-pipeline/), [ADR-0032](docs/adr/0032-one-normative-home-per-kriolu-claim.md), [#185](https://github.com/deznode/papia-studio/pull/185)): every word Skrebe knows is now traceable to a source that owns the claim, rather than to a file someone once edited by hand.
  - **Two commands.** `extract` turns the source PDF into a checked-in artifact; `build` merges that artifact with the curator additions under a declared merge policy. Sources are ordered, and each carries its authority and provenance in [lexicon-sources.md](docs/skrebe/20-architecture/lexicon-sources.md) — held to it by a parity check, so the table cannot drift from the code.
  - **CI regenerates and diffs on every run**, so the shipped wordlist can never silently disagree with its sources.
  - **Rebuilding needs no PDF tooling.** The heavyweight document extractor sits behind an optional `extract` dependency; re-extracting from the PDF needs `uv sync --extra extract`.
  - **If you regenerate:** compare against `baseline.json`, not the committed wordlist. `build` is three entries short (`i`, `ku`, `y`) **by design** — that difference is the subject of #173.
  - Closes #173 and #174.

### Changed

#### @papia/skrebe-web

- **Unverified dictionary entries are hidden by default** (spec [065-skrebe-launch-gate](arkhe/specs/065-skrebe-launch-gate/), [#186](https://github.com/deznode/papia-studio/pull/186)): 755 of the 3,196 bundled Peace Corps entries carry misaligned glosses — `abajour` was defined as a kitchen — so Browse no longer presents them as vocabulary.
  - **Nothing is deleted.** Check the **Needs review** filter and all 755 come back, the header still reports the true 2,441 clean / 755 needing review, and an entry you mark resolved reappears in Browse. A link straight to a hidden entry still opens it, review badge showing.
  - **Only bundled dictionaries are filtered.** Your own collections mark imported rows as needing review, so filtering them would empty a collection you had just imported.
- **Draft-mode copy now matches what the modes actually do** (spec 065): the Bilingual and Monolingual choices on the start screen and home page described behaviour the editor does not have. Corrected, including the note that folder storage is monolingual-only.
- **Findings in the Issues panel are readable at a glance** (spec 065): every finding expands, rather than only those the panel guessed had more to show, and truncated text carries a title so the full string is reachable on hover.
- **Kriolu text is tagged `lang="kea"`** (spec 065): the editor panes, dictionary headwords, and glossary targets now declare their language, so screen readers pronounce Kriolu as Kriolu and browsers hyphenate it correctly. English source panes are tagged `lang="en"`.
- **Muted and faint text meets contrast minimums** (spec 065): `--foreground-faint` was retuned in both themes and three brand-specific dark-mode overrides that undercut it were removed. A test parses `globals.css` directly, so the ratios cannot silently regress. Four residual failures on the `--primary` / `--primary-muted` pair are tracked as `UX-020` and are **not** fixed here.
- **"Check my Kriolu" now shows you what it found** (`UX-007` / `P1-4`): clicking it produced only a small badge and a squiggly underline, so the feature that makes Skrebe more than a text box was one click away and invisible.
  - The Issues panel now opens when a check you asked for finds something, and a clean document gets a "No issues found." confirmation instead of silence.
  - Two things it deliberately will not do: background checks that re-run as you type never open the panel, and once you close it, it stays closed until you reload.
- **Findings highlight the whole word, not just the character at fault**: `koraçon` used to show a one-character smudge under the `ç` while the word itself looked untouched.
  - The word now carries the tint and the wavy underline stays on the exact characters, so you can spot the problem at a glance and still see precisely what is wrong. Two findings in one word tint it once rather than stacking.
  - Marks on URLs, numbers, and preserved content are unchanged — word boundaries stop at `/` and `.`, so tinting there would cover an arbitrary fragment.
- **The translation toast now counts sentences reused from memory rather than paragraphs** ([#155](https://github.com/deznode/papia-studio/pull/155)), matching what the gutter shows.
- **Papia ASR is presented as unreleased on the landing page**: the card carried a "Start talking" button to a tool whose cloud endpoint is not deployed and whose local mode needs a speech server running on your own machine. Anyone arriving from a shared link clicked into a dead end. The card now reads "Coming soon" with no link, and the copy no longer claims the model runs offline today. Papia ASR itself is unchanged and still reachable at `/papia`.

#### @papia/llm-core

- **The proofreader is instructed not to damage text while correcting it** (spec [067-proofread-eval-gates](arkhe/specs/067-proofread-eval-gates/)): testing found it introducing spelling that ALUPEC forbids, stripping valid accents, correcting only the first of several errors in a paragraph, and rewriting nearby words it had no reason to touch.
  - Each of those is now an explicit prohibition, and the harness that measures them reports which check a failure tripped rather than a bare pass/fail. Honest caveat: the new instructions have not yet moved the measured score.

#### @papia/text-core

- **`src/alupec/alupec-wordlist.json` is now a generated build output, not an editable file** (spec 064, [#185](https://github.com/deznode/papia-studio/pull/185)): it is produced from `papia-data-pipeline`'s ordered sources and verified byte-for-byte by CI. Editing it by hand now fails the `lexicon-repro` job — make the change in the source that owns the claim (`data/supplemental-words.json` for curator additions) and rebuild. This closes the loop the `kaza`/`kasa` inversion exposed, where a hand-patched artifact could disagree with the sources it was supposedly derived from with nothing to catch it.

### Fixed

#### @papia/skrebe-web

- **Paragraphs that split differently in English and Kriolu are reusable again** ([#155](https://github.com/deznode/papia-studio/pull/155)): when a paragraph's source and translation broke into different numbers of sentences, its memory entry was stored but never found again — approved, saved, and silently dead. Lookup now falls back to the whole-paragraph match, as ingestion always intended.
- **Repeated sentences no longer create duplicate memory entries** ([#155](https://github.com/deznode/papia-studio/pull/155)): approving a paragraph containing the same sentence twice (e.g. "Thank you.") could write two competing rows. Writes are now serialized and de-duplicated per approval.
- **Widen TM storage dedup key with `segmentId`** ([#170](https://github.com/deznode/papia-studio/pull/170)): includes `segmentId` in the translation memory storage dedup key to prevent paragraph collision and unapproval overwrites. A sentence shared by two paragraphs of one bundle previously collapsed to a single row, which unapproving either paragraph would delete out from under the other.
- **One malformed suggestion no longer fails the whole proofread** (spec [067-proofread-eval-gates](arkhe/specs/067-proofread-eval-gates/)): when the AI answered "this paragraph is already clean" in an unexpected shape, the entire request errored out and every good suggestion alongside it was lost. Malformed suggestions are now discarded individually and the rest come through.
- **A docked panel no longer appears twice when something opens it for you.** In the wide split view, an automatic open — Issues, whole-document Proofread, or bilingual AI Draft — could show the same panel in both panes. A panel already on screen is now left where you put it.

#### @papia/text-core

- **`kaza` is now canonical for "house"; `kasa` is the variant.** The pair shipped inverted, so Skrebe was telling writers to replace the correct ALUPEC spelling with the Portuguese-influenced one — and offering that as an automatic fix. ALUPEC is phonemic and the word is /ˈkaza/, which the rest of the wordlist already reflected (`kazadu`, `kazamentu`).
  - The inversion was also visible in the dictionary workbench, which showed `kasa` as the headword with `kaza` as a variant.
  - Fixed at the source rather than in the shipped file, and ten other entries in the same shape were disarmed by a structural guard. A whole-corpus check — no variant spelling may also be a headword — now protects the wordlist.
- **Braces no longer hide orthography errors in plain Markdown.** Anything inside `{…}` was treated as a JSX expression and skipped, so Kriolu prose containing braces went unchecked entirely — `before {ç} after` reported nothing while `before ç after` reported a cedilla violation.
  - Linting now assumes Markdown unless told otherwise, and the VS Code extension, which knows the document language, passes MDX through.
  - **Expect new findings** in documents that use braces in prose: these were previously dropped in silence. MDX files opened in the VS Code extension are unaffected. _(Corrected 2026-09-27: the `papia` CLI has no MDX mode, so it lints braces in `.mdx` files too, starting with `@papia/text-cli` 0.5.0.)_
- **The `mas` calque no longer rewrites your text automatically** (defuse-first per spec 042): the rule matched the bare word with no sense of context, so `papia fix` rewrote correct sentences into `ma` — a meaning change hiding behind a one-character diff. The warning still appears; only the automatic rewrite is withheld, pending a context-aware rule.

## [0.15.0] - 2026-06-28

### Added

#### @papia/desktop-shell

- **Desktop shell — Phase 2: managed sidecar** (spec [055-adr0027-managed-sidecar](arkhe/specs/055-adr0027-managed-sidecar/), [ADR-0027](docs/adr/0027-desktop-shell-managed-localhost-agent.md)): the shell now **starts the speech server for you** — no more "run the server in a terminal" step. On launch it spawns, supervises, and (on quit) shuts down the FastAPI ASR sidecar, injecting the per-launch loopback token so transcription "just works" inside the app. macOS + system Python (`uv`) scope.
  - **Lifecycle**: adopt-if-healthy (reuses an already-running sidecar instead of starting a duplicate), health-supervision with bounded restart + backoff, graceful shutdown (SIGTERM → 3s grace → SIGKILL) for the spawned sidecar only, and a parent-PID watchdog inside the sidecar so no orphaned Python process survives a shell crash.
  - **Status banner**: the `/papia` page shows a live banner when the speech server is unmanaged, restarting, or unavailable (silent when healthy / in a normal browser tab).
- **Desktop shell — Phase 1** (spec [054-adr0027-desktop-shell](arkhe/specs/054-adr0027-desktop-shell/), [ADR-0027](docs/adr/0027-desktop-shell-managed-localhost-agent.md)): a new workspace-excluded `packages/desktop-shell` — a thin Electron shell that loads the **hosted** Skrebe/Papia web app via `loadURL()` (no renderer fork). macOS-only (Apple Silicon), unsigned dev build.
  - **Native layer**: system tray (hide-to-tray + Show/Hide/Quit), global summon hotkey (`Cmd/Ctrl+Shift+P`), `papia://` deep links with a single-instance lock (same-origin navigation contract), chromeless `hiddenInset` window, and window size/position persistence.
  - **Loopback-token bridge**: the main process generates a per-launch 256-bit token and exposes it to the renderer via `contextBridge` as `window.electronAPI.getLoopbackToken()` under hardened `webPreferences` (`contextIsolation`/`sandbox` on, `nodeIntegration` off) — the only exposed surface. `skrebe-web` feature-detects the shell and attaches `Authorization: Bearer <token>` to ASR sidecar requests (sent-not-validated in Phase 1; validation is ADR Phase 2).

#### @papia/skrebe-web

- **Unified review model — translate inline diff + durable reviewed-marker** (spec [058-editor-review-unification](arkhe/specs/058-editor-review-unification/), [ADR-0029](docs/adr/0029-unified-review-model.md)): the two "AI proposes, you decide" surfaces — bilingual translate and monolingual proofread — now share one review pipeline.
  - **Bilingual AI Draft** shows changes as a **per-hunk inline diff** in the rail, so you accept or reject each edit individually instead of swallowing a whole-paragraph rewrite.
  - **Monolingual proofread** gains a **durable "reviewed" marker** per paragraph — once you've cleared a paragraph it stops being re-checked, even across sessions.
  - **Document format v0.3 → v0.4**: existing documents migrate automatically and losslessly on open (`migrateV03toV04`; the old `approved` status maps to `reviewed`). No action needed.
- **Translation Memory panel** (spec [057-tm-panel](arkhe/specs/057-tm-panel/), [#149](https://github.com/deznode/papia-studio/pull/149)): a right-rail panel that remembers your past sentence translations and offers them back while you work. Browse all memory or scope to the current document, search and filter, and insert a remembered translation into the current paragraph (CAT-tool style, bilingual documents). Delete single entries or clear all.
- **Kriolu→Kriolu glossary `prefer` policy** (spec [056-prefer-glossary-policy](arkhe/specs/056-prefer-glossary-policy/), [ADR-0028](docs/adr/0028-glossary-prefer-policy.md), [#146](https://github.com/deznode/papia-studio/pull/146)): the glossary now supports a `prefer` policy that steers between two valid Kriolu spellings — a disfavored form is flagged in the Kriolu text and **one-click autofixed** to the preferred form. The policy is woven into both AI translate and proofread prompts so generated drafts use the preferred form too, and it quiets the "be consistent" nudge on words it already governs. Add it from the glossary entry editor like any other policy.
- **Open two editor panels side by side** ([#145](https://github.com/deznode/papia-studio/pull/145)): on wide viewports (≥1440px) the docked panel header gets a split button and an "Open beside" chooser — pin one Action panel (Issues / Proofread / Review Log) next to one Reference panel (Glossary / Dictionary). Opt-in, session-only.
- **Resizable editor panel dock + fluid canvas** ([#142](https://github.com/deznode/papia-studio/pull/142)): the editor's right rail is now a drag-to-resize dock (`PanelDock` + `usePanelWidth` hook + `lib/editor/panel-width.ts` clamp helper) with persisted width, and the editor canvas flexes fluidly to fill the remaining space.

#### Project-wide

- **kriolu-proofread overcorrection critic** ([#150](https://github.com/deznode/papia-studio/pull/150)): the `plugins/kriolu/` Claude Code plugin gains a fix-mode critic that catches over-aggressive proofread rewrites before they land. Developer tooling only — no change to the shipped Skrebe app.

### Changed

#### @papia/skrebe-web

- **Refreshed the AI model catalog (June 2026)**: the server-funded Google default moves from `gemini-2.5-flash` to **`gemini-3.1-flash-lite`** — eval-picked for matching ALUPEC translation quality while running ~4× faster and ~6× cheaper. The provider lists were re-validated against live APIs: the Gemini 2.5 family is retired (it **shuts down 2026-10-16**) in favor of Gemini 3.1 Flash Lite / 3.5 Flash, Claude Opus 4.8 is added, and OpenAI defaults to GPT-4.1 (GPT-5.5 available). If you previously pinned a model in Settings, your choice is unchanged.

#### @papia/inference

- **Sidecar auth is now enforced** (spec [055-adr0027-managed-sidecar](arkhe/specs/055-adr0027-managed-sidecar/), [ADR-0027](docs/adr/0027-desktop-shell-managed-localhost-agent.md) §3): the loopback token flips from _sent-not-validated_ (Phase 1) to **validated**. Every authed endpoint now requires `Origin` + `Host` + `Authorization: Bearer <token>`, checked cheap→expensive, and the server **fails closed at boot** if `PAPIA_SIDECAR_TOKEN` is unset. `GET /api/health` stays open + contentless (liveness); model/device/version detail moves behind `?detail=1` (authed). A plain browser tab (no token) is intentionally rejected `401`. `/api/transcribe` adds §4 P0 hardening: single-flight (`429` when busy), a dual upload-size cap (`413`), and a generic `500` body that no longer leaks the exception. Host validation is exact-match (never suffix) to close the `evil.localhost` class of bug (CVE-2024-28224). Plain `pnpm dev:inference` (no token) is unaffected — it serves open liveness and fails authed endpoints closed.
- **Sidecar binds `127.0.0.1` (was `0.0.0.0`)** ([ADR-0027](docs/adr/0027-desktop-shell-managed-localhost-agent.md) Phase 1): the FastAPI ASR server is **no longer reachable from the LAN** — a deliberate security fix. Local-dev ASR (`localhost`/`127.0.0.1` → `:8000`) is unaffected. CORS now allowlists `https://papia.studio` (never `*`); `skrebe-web` CSP `connect-src` permits `http://127.0.0.1:8000`.

## [0.14.0] - 2026-06-11

### Added

#### @papia/skrebe-web

- **Entry modal consolidation** (spec [052-entry-modal-consolidation](arkhe/specs/052-entry-modal-consolidation/), [#135](../../pull/135), [ADR-0026](docs/adr/0026-entry-modal-consolidation.md)): every dictionary/glossary entry-composer surface is now one of two modals — `WordEntryModal` (add / edit / suggest-fix) and `GlossaryEntryModal` (add / edit / from-dictionary).
  - **Shared primitives**: both compose six `components/ui/` building blocks (`ModalHeader`, `ModalFooter`, `ChipInput`, `SegmentedPolicy`, `ScopePillToggle`, `useResponsiveModalShell`) that auto-swap `<Modal>` ↔ `<BottomSheet>` at 768px.
  - **Mobile flag-picker** ([#137](../../pull/137)): dictionary entries get a bottom-sheet flag picker on mobile.
  - **Dexie v11**: the legacy `userWords` table is dropped; `UserWordService` now thunks all CRUD to `collectionEntries` (the default "My words" collection).
- **Settings page redesign** ([#138](../../pull/138)): two-pane desktop layout + mobile drill-in navigation.

#### @papia/skrebe-editor

- **Embeddable `@papia/skrebe-editor` package** (spec [051-skrebe-editor-embeddable](arkhe/specs/051-skrebe-editor-embeddable/), [#127](../../pull/127), [ADR-0024](docs/adr/0024-skrebe-editor-as-embeddable-package.md)): Skrebe's open-document editing surface is extracted into a controlled-mode React package (the host owns the bundle, persistence, autosave loop, and FS orchestration). npm publish is deferred while `@papia/text-core` / `@papia/llm-core` remain private.

#### @papia/text-core

- **ALUPEC NPI concord carve-outs** (spec [053-alupec-npi-concord-carveouts](arkhe/specs/053-alupec-npi-concord-carveouts/), [#136](../../pull/136)): negative-polarity-item concord is now split by syntactic category rather than per-case exceptions.
  - Strict-argument NPIs vs adverbial NPIs are handled as distinct categories.
  - Clause-initial `nunka` is exempt.
  - The `sen` / `sem` licenser is clause-scoped via `CLAUSE_BOUNDARY_PATTERN`.

### Changed

#### Project-wide

- **Descriptive vocabulary consolidated into `papia.vocabulary.txt`** ([#134](../../pull/134), [ADR-0025](docs/adr/0025-consolidate-vocabulary-files.md)): a single plain-text, sorted, cSpell-native `papia.vocabulary.txt` now suppresses both ALUPEC orthography rules and cSpell unknown-word findings. Establishes the "three project files, three roles" convention (`papia.config.json` settings / `papia.glossary.json` normative vocabulary / `papia.vocabulary.txt` descriptive vocabulary), superseding [ADR-0014](docs/adr/0014-papia-vocabulary-architecture.md).
  - **`@papia/vscode-papia@0.5.0`**: bumped for `papia.vocabulary.txt` parity.
- **Deploy + packaging**: new GitHub Actions workflow deploys `skrebe-web` on `skrebe-web-v*` tags; the Dockerfile now stages `@papia/skrebe-editor` (spec 051 follow-up).

#### @papia/text-core

- **Add-to-dictionary saves the full word**, not just the matched fragment.

### Deprecated

#### Project-wide

- **`papia.dictionary.json`** (introduced in PR #112) as of 0.4.0 — migrate entries into `papia.vocabulary.txt` ([ADR-0025](docs/adr/0025-consolidate-vocabulary-files.md)).

## [0.13.0] - 2026-06-04

### Added

#### @papia/vscode-papia

- **`@papia/vscode-papia@0.3.2` — bundled Kriolu cSpell dictionary via the cSpell extension API** ([#101](../../pull/101), [ADR-0016](docs/adr/0016-bundle-kriolu-dictionary-via-cspell-extension-api.md)): the bundled `kea` Kriolu wordlist now auto-registers with cSpell on activation in any workspace, including writing-only ones with no `package.json`.
  - cSpell auto-installs via `extensionDependencies` on VS Code's standard update mechanism.
  - Activation also fires on `workspaceContains:**/papia.config.json` so `.mdx`-only workspaces (which open as Plain Text without an MDX language extension) get covered.
  - The legacy npm-install + `.cspell.json` patch flow is rescoped to CLI/CI consumers under the renamed command **ALUPEC: Set Up cSpell for CLI/CI**.
  - Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#032--2026-05-21).
- **K-Txeka extension mark** (`@papia/vscode-papia@0.3.1`): the extension ships with the K-Txeka mark (Skrebe K + gold diamond + gold checkmark) as its marketplace icon. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#031--2026-05-16).

#### @papia/text-cli

- **`@papia/text-cli@0.3.0` — `--reporter=kriolu` Kriolu Proofread Report mode**: new reporter emits the canonical Kriolu Proofread Report markdown — the source-of-truth report shape consumed by the `kriolu-proofread` Claude Code skill.
  - Output is deterministic given `(diagnostics, summary, generatedAt)`.
  - Honors `--editor` / `--editor-url-template` / `--skrebe-host` for per-diagnostic deep links; surfaces the `papia` version in the report header.
  - Diagnostics are grouped per file into `### Errors` / `### Warnings` / `### Info` sections.
  - Details: [`packages/text-cli/CHANGELOG.md`](packages/text-cli/CHANGELOG.md#030--2026-05-25).

#### @papia/skrebe-web

- **Glossary marketplace** (spec [043-glossary-marketplace](arkhe/specs/043-glossary-marketplace/), [#97](../../pull/97)): new `/marketplace` route lets users browse and install curated glossary presets (domain-specific Kriolu vocabularies) into their workspace `papia.glossary.json`. A `MarketplaceIcon` card on the home tools grid surfaces it alongside Skrebe, Papia ASR, and the dictionary.

- **Dictionary workbench — multi-source datasets + user-owned collections** (specs [047-dictionary-workbench-refresh](arkhe/specs/047-dictionary-workbench-refresh/) [#116](../../pull/116), [048-dictionary-collections](arkhe/specs/048-dictionary-collections/) [#117](../../pull/117), [ADR-0020](docs/adr/0020-dictionary-collections-data-model.md)): the `/dictionary` route is now a real workbench with bundled datasets _and_ user-owned collections under one roof.
  - **Bulk editing**: row checkboxes, bulk-mode toolbar, mass Mark-resolved across `needs-review` entries (ADR-0011 virtual flags), per-entry edit/restore.
  - **My Collections**: a curator surface for user-owned dictionaries — sidebar group with kebab CRUD (rename / delete / set default), New Collection modal, collection-first Add Word.
  - **Mobile parity**: full mobile workbench (list / detail / sticky CTA / filters sheet / suggest-fix sheet) — feature-equivalent to desktop.
  - **Import / Export per collection**: CSV + JSON parser/serializer with round-trip integrity, CLI-compatible.

- **Glossary editor + glossary↔dictionary integration** (spec [049-glossary-dict-integration](arkhe/specs/049-glossary-dict-integration/), [#119](../../pull/119), [ADR-0021](docs/adr/0021-glossary-dictionary-integration-contracts.md)): new `/glossary` route with a two-pane editor for `papia.glossary.json` policies, plus opt-in dictionary context for translations.
  - **`/glossary` route**: list + detail editor with policy chips (must / should / avoid), cross-ref D-badges back into dictionary collections, "In dictionary" card, deep-link contract `?selectedId={GlossaryEntry.id}`.
  - **Dictionary cross-refs**: dictionary row G-badge + EntryDetail glossary inlay shows which policies apply to a term; "Open in glossary" jumps to the policy editor.
  - **Opt-in translation context**: per-collection "Use for translation" toggle ships writable collection entries into `/api/translate` as `<dictionary_context>`. Empty toggle list → byte-identical prompt to pre-spec-049 (prompt-cache invariance).
  - **`.papia-preset.json` preset bundles**: export one collection + the device-local global glossary as a curator hand-off bundle; import previews changes before commit and merges atomically (skip-on-`source` for glossary).

- **Proofread mode + monolingual editor refactor** (spec [050-proofread-mode](arkhe/specs/050-proofread-mode/), [#122](../../pull/122) + [#123](../../pull/123), [ADR-0022](docs/adr/0022-monolingual-proofread-mode.md), [ADR-0023](docs/adr/0023-fs-mode-is-monolingual-only.md)): a Kriolu-only writing surface with paragraph-level AI proofread suggestions, plus a chrome refactor so monolingual is a first-class mode alongside bilingual.
  - **Monolingual mode**: single-pane editor when `mode: "monolingual"` (or `bundle.source` is empty/absent). FS-mode (folder storage) is monolingual-only by construction.
  - **Proofread (`/api/proofread`)**: per-paragraph or whole-document AI proofread via Vercel AI SDK + Gemini with structured Zod output; same BYOK / rate-limit / `x-eval-run` posture as `/api/translate`. FR-007 caps (20,000 chars, 200 paragraphs, 200 rule hints) return HTTP 413 with explicit cap codes.
  - **Editor surface**: ✦ gutter button for inline "Quick Polish", inline overlays with per-span ✓/✕ mini toolbar, right-rail proposal queue with j/k/y/n shortcuts and Two-Tab idiom, paragraph-hash stale detection so edits invalidate proposals automatically.
  - **Mode conversion**: header mode chip is a clickable dropdown — monolingual ↔ bilingual, with a confirm modal on the destructive bilingual → mono direction.
  - **Mobile parity**: bottom-sheet proposal queue (50/90 snap), ≥44px tap-target audit, mobile popover anchoring, OverflowMenu hosts Source view + Convert.
  - **Eval harness**: `pnpm eval:proofread` regression harness against a `proofread-pairs.json` corpus.

#### Project-wide

- **Kriolu plugin extraction at `plugins/kriolu/`**: the `kriolu-code-auditor` and `kriolu-proofread` Claude Code skills, hooks, libraries, and tests are now packaged as a reusable Claude-marketplace plugin (registered via `.claude-plugin/marketplace.json`). The plugin pairs with the new `papia lint --reporter=kriolu` mode in `@papia/text-cli@0.3.0` so downstream consumers (skola.dev) can drop their forked report-formatting code. Renames `kriolu-audit` skill → `kriolu-code-auditor`.

- **ALUPEC orthography rules — c/q elimination + forbidden diacritics** (spec [046-alupec-ortho-rules](arkhe/specs/046-alupec-ortho-rules/), [#108](../../pull/108), [ADR-0019](docs/adr/0019-alupec-c-q-elimination-and-forbidden-diacritics.md)): expanded ALUPEC rule coverage in `@papia/text-core` so `c`/`q` consonants and Portuguese diacritics (`ñ`, circumflex, grave) are flagged as ALUPEC violations.
  - New `c → k` elimination rule family + `ñ` / `^` / `` ` `` forbidden-char rules + `TILDE_A` (`ã`) consistency check.
  - `alupec.strictSpec` setting in `skrebe-web` opts in to spec-strict checking; `papia.config.json` overrides per ADR-0014.
  - The broad `C_HARD` rule is overlap-deferred via `RULE_OWNED_TOKENS` so it no longer double-fires with specific function-word rules on shared tokens (`co`, `porque`).

### Changed

#### @papia/vscode-papia

- **`@papia/vscode-papia@0.4.0` — Papia Studio rebrand** ([#105](../../pull/105), spec [044-vscode-papia-rebrand](arkhe/specs/044-vscode-papia-rebrand/)): clean-break rename of the extension surface in one shot. The extension is now **Papia Studio**, the home for upcoming sibling features (Translation Memory, glossary tooling, ASR integration) alongside ALUPEC linting.
  - **Breaking — 10 command IDs renamed** `alupec.*` → `papia.*` (9 stay under the **ALUPEC** palette category; `papia.openConfig` moves to a new **Papia** category). Custom keybindings: search-and-replace `alupec.` → `papia.` in `keybindings.json`.
  - **Breaking — 9 settings renamed**: `papia.configPath` at root + eight orthography settings under `papia.alupec.*`. Old `alupec.*` keys are silently ignored — copy values to the new keys.
  - **One-time prompt may re-appear**: the cSpell setup prompt's workspaceState key was renamed `alupec.setupPromptDone` → `papia.setupPromptDone`.
  - **Preserved on purpose**: the diagnostic `source: "alupec"` label identifies the rule system, not the product.
  - Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#040--2026-05-21).

#### @papia/skrebe-web

- **Production rate limiter + health checks hardened** (spec [040-health-ratelimit](arkhe/specs/040-health-ratelimit/), [ADR-0015](docs/adr/0015-upstash-redis-rate-limiting.md)): the in-process `Map` rate limiter migrated to `@upstash/ratelimit` v2 backed by Fly-provisioned Upstash Redis, so rate-limit state survives cold starts.
  - **Two-layer defense**: IP-keyed token-bucket burst (60/hr) + tier sliding-window quota (anon 5/hr, auth 50/day) — the advertised demo caps are now actually enforced.
  - **Health surfaces split**: `/api/health` stays shallow (Fly-polled, zero downstream calls); new `/api/health/deep` reports Clerk/Gemini/Upstash env + Upstash PING with a 2s timeout and 10s cache.
  - **Fail-open under Redis hiccups**: rate-limiters use a 1s timeout with fail-open semantics so Redis issues don't gate the request path.
  - Operator setup: [`RELEASING.md`](RELEASING.md) "One-time per-environment setup — Upstash Redis for rate limiter".

### Fixed

#### @papia/vscode-papia

- **`@papia/vscode-papia@0.3.3` — recursive `workspaceContains` activation glob** ([#103](../../pull/103)): the 0.3.2 manifest declared `workspaceContains:papia.config.json` (root-only per VS Code's relative-glob semantics) — so a `.mdx`-only workspace with the config under a subdirectory wouldn't activate in a clean profile. Changed to `workspaceContains:**/papia.config.json` to match the recursive convention used by ESLint and Prettier. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#033--2026-05-21).

- **`@papia/vscode-papia@0.3.2` — walk-up `papia.config.json` discovery parity with the CLI** ([#94](https://github.com/deznode/papia-studio/issues/94)): the extension now walks from the workspace folder up the directory tree looking for `papia.config.json`, matching `@papia/text-cli`. Previously, opening a subdirectory as your workspace silently fell through to settings defaults when an ancestor config existed.
  - Walk-up is capped at `$HOME` and skipped in untrusted workspaces (tighter than the CLI).
  - Granting trust auto-reloads the resolved config via `onDidGrantWorkspaceTrust` — no manual window reload needed.
  - Powered by a new shared `findConfigUp` export from the Node-only `@papia/text-core/node` subpath introduced in `@papia/text-core@0.2.0`.
  - Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#032--2026-05-21).

- **`@papia/vscode-papia@0.3.1` — DIGRAPH skip-mask awareness**: the `DIGRAPH_TX / DJ / LH / NH` rule family now uses the shared skip mask (fenced code, inline code, HTML tags, JSX expressions, YAML frontmatter), matching the function-word rules. On a representative cheatsheet, `ALUPEC_DIGRAPH_TX` false positives drop from 7 hits to 1. Details: [`packages/vscode-papia/CHANGELOG.md`](packages/vscode-papia/CHANGELOG.md#031--2026-05-16).

#### @papia/text-cli

- **`@papia/text-cli@0.2.0` — defuse-first linter safety + field-retrospective fixes** (spec [042-papia-tma-autofix-safety](arkhe/specs/042-papia-tma-autofix-safety/), [#96](../../pull/96)): nine consumer-impact fixes from the 2026-05 intro-Python field retrospective.
  - **`ALUPEC_TMA_INCONSISTENT` no longer autofixes** — `papia fix` previously conflated `sta` / `sta na` (statal/locative copula) with the aspect marker `ta`, producing semantically wrong rewrites.
  - **Capitalization preserved** at the `Linter.applyFix` chokepoint, so heading-case and start-of-list-item replacements stay correctly cased.
  - **New `ALUPEC_NEGATION_NAU_CROSSOVER` rule** warns when Barlavento-style `nau + TMA` appears in non-Barlavento text (suppressed by `--dialect=barlavento`).
  - **`ALUPEC_DIGRAPH_TX` skips English-jargon parenthetical glosses** like `enkadea (chain)`, `kade (cache)`.
  - **Breaking for downstream JSON consumers**: `ALUPEC_FUNC_AND_CONSISTENCY` annotation count drops from N → 1 per document; the single diagnostic carries `data.related_positions` and `data.count_summary: {i, e, y}`.
  - Details: [`packages/text-cli/CHANGELOG.md`](packages/text-cli/CHANGELOG.md#020--2026-05-18).

- **`@papia/text-cli@0.1.4` — Unicode-aware word boundaries + brand allowlist** (spec [041-papia-unicode-brand](arkhe/specs/041-papia-unicode-brand/), [#95](../../pull/95)): every ALUPEC rule regex moved from JavaScript's ASCII-only `\b` to Unicode-aware `\p{L}\p{N}_` lookarounds.
  - Markers no longer false-match inside words containing non-ASCII letters (e.g. `sa` inside `saúdi`, `ka` inside `kachupa`).
  - `ALUPEC_DIGRAPH_TX` consults a proper-noun allowlist so brand names (`ChatGPT`, `Chrome`, `Chicago`) are no longer rewritten.
  - A regression-guard test bans raw `\b` in `rules/*.ts`.
  - Details: [`packages/text-cli/CHANGELOG.md`](packages/text-cli/CHANGELOG.md#014--2026-05-17).

#### @papia/skrebe-web

- **FS-mode `.mdx` edits no longer orphan to a new `.md`** ([#111](../../pull/111)): saving a `.mdx` file in folder mode was silently creating a sibling `.md` and writing into it instead, so the `.mdx` source went stale. The FS adapter now preserves the source extension on save.
- **Marketing icons + header sync to design system v2** ([#115](../../pull/115)): home-page tool icons, favicon, OpenGraph image, and apple-touch icon now match the v2 unified marks (Skrebe K with gold diamond + checkmark).
- **Dictionary sidebar reactivity for empty collections** + mobile collection modal mount fix: the dictionary sidebar no longer goes silent when an empty collection is the active selection; mobile Create / Import / Delete modals now mount above the mobile early-return branch.

### Removed

#### @papia/cspell-kea

- **`@papia/cspell-kea` npm publication sunset** ([#106](../../pull/106), [ADR-0018](docs/adr/0018-sunset-cspell-kea-npm-publication.md)): we stopped publishing `@papia/cspell-kea` to npm. The package was created from an architectural misunderstanding — cSpell's `extensionDependencies` integration works via bundled dictionaries inside the VS Code extension binary (the path now shipped in `vscode-papia@0.3.2` via `registerConfig()`).
  - Version `2.0.2` stays installable on npm as a legacy artifact; no deprecation notice.
  - `packages/cspell-kea/` stays in the tree as the build input for bundling the dictionary into `vscode-papia`.
  - The `.github/workflows/release-cspell-kea.yml` CI pipeline was removed; the README package-status table flips `cspell-kea` from **Active** to **Sunset**.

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

[Unreleased]: https://github.com/deznode/papia-studio/compare/v0.16.0...HEAD
[0.16.0]: https://github.com/deznode/papia-studio/compare/v0.15.0...v0.16.0
[0.15.0]: https://github.com/deznode/papia-studio/compare/v0.14.0...v0.15.0
[0.14.0]: https://github.com/deznode/papia-studio/compare/v0.13.0...v0.14.0
[0.13.0]: https://github.com/deznode/papia-studio/compare/v0.12.0...v0.13.0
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
