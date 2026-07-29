# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Papia Studio** is a suite of tools for Cape Verdean Kriolu language preservation:

- **Papia ASR**: Offline speech recognition for Kriolu
- **Skrebe**: Markdown translation editor for English → Kriolu (ALUPEC)

The project uses a monorepo architecture with a hybrid pnpm (JavaScript) + uv (Python) workspace setup.

## Development Commands

```bash
# Install all dependencies
pnpm install
uv sync

# Development
pnpm dev:web                # Start Skrebe web app (Next.js on port 3001)

# Building
pnpm build:web              # Build Skrebe web app
pnpm build:core             # Build text-core shared package

# Linting
pnpm lint                   # Run ESLint + Ruff on all packages

# Testing
pnpm test                   # Run all tests (Vitest + pytest)
pnpm test:core              # Run text-core unit tests (Vitest)
pnpm test:web               # Run skrebe-web tests
pnpm -C packages/skrebe-web test:eval  # Eval scoring unit tests
pnpm -C packages/skrebe-web eval       # LLM regression harness vs live dev server
pnpm -C packages/skrebe-web eval:proofread  # Proofread regression harness (spec 050) vs live dev server

# Run Python inference server (FastAPI on port 8000)
pnpm dev:inference              # Start FastAPI inference server (port 8000)
```

## Architecture

### Monorepo Structure

The project uses two package managers:

- **pnpm**: Manages JS/TS packages (defined in `pnpm-workspace.yaml`)
- **uv**: Manages Python packages as a workspace (defined in root `pyproject.toml`)

### Communication Flow

**Skrebe (Translation Editor):**

```
Browser <──> Next.js API Routes <──> Vercel AI SDK (Google Gemini)
         └──> IndexedDB (Dexie) for local storage
```

**Papia ASR (Speech Recognition):**
Per [ADR-0007](docs/adr/0007-asr-web-first-hybrid.md), ASR uses a web-first hybrid architecture:

```
Browser (/papia) ─┬─[local]─> FastAPI localhost:8000
                  │           └── mlx-whisper / faster-whisper
                  └─[cloud]─> Modal HTTPS endpoint
                              └── faster-whisper (GPU)
```

Two Electron packages exist (both workspace-excluded): the legacy `packages/desktop` (ZeroMQ-era scaffolding, deprioritized per ADR-0007) and the active `packages/desktop-shell` (ADR-0027 Phase 1 thin shell over the hosted web app).

### Key Packages

1. **packages/desktop** - Electron + React UI _(scaffolding-only, deprioritized per ADR-0007)_
   - `src/main/index.ts`: Electron main process, spawns Python sidecar
   - `src/preload/index.ts`: IPC bridge exposing `window.api`
   - `src/renderer/`: React app with Vite + Tailwind CSS 4
   - Uses `electron-vite` for build tooling

1b. **packages/desktop-shell** - Electron thin shell _(ADR-0027 Phase 1 spec 054 + Phase 2 spec 055; workspace-excluded, self-managed install via `pnpm install --ignore-workspace`)_

- Loads the **hosted** Skrebe/Papia web app via `loadURL()` — no renderer bundle, no fork
- `src/main/`: lifecycle, `config.ts` (target-URL resolution), `token.ts` (per-launch 256-bit loopback token), hardened chromeless `window.ts`, `tray.ts`, `shortcuts.ts` (global hotkey), `protocol.ts` (`papia://` deep links + single-instance), `sidecar-ipc.ts` (status channels)
- **Managed sidecar (spec 055):** `src/main/sidecar/` spawns / supervises / shuts down the FastAPI sidecar. `spawn.ts` launches `uv run python -m src.http_server` in `packages/inference`, injecting the loopback token as `PAPIA_SIDECAR_TOKEN` (env, never argv/logs); `probe.ts` (liveness + authed health), `supervisor.ts` (poll + bounded restart/backoff; adopted sidecars monitored, never restarted), `shutdown.ts` (SIGTERM → 3s → SIGKILL, owned only), `state.ts` (status machine), `manager.ts` (probe → adopt-if-healthy / spawn → supervise). Orphan guard: `inference/src/watchdog.py` POSIX parent-PID self-exit. **Scope: macOS + system Python (`uv run`)** — bundled runtime, Windows Job Objects, and token rotation are deferred follow-ups.
- `src/preload/index.ts`: contextBridge exposes `getLoopbackToken`, `getSidecarStatus()`, and `onSidecarStatus(cb)` (status-string payload only — no token/PID/path). Renderer contract in `skrebe-web/src/lib/desktop/shell.ts`; the `/papia` `SidecarStatusBanner` consumes it.
- **Sidecar auth (spec 055, enforced):** the token is now **validated** server-side — every authed endpoint requires Origin + Host + Bearer token, fail-closed at boot (`inference/src/auth.py`, ADR-0027 §3). `GET /api/health` (no query) stays open + contentless; `?detail=1` and `/api/transcribe` are authed. A plain browser tab (no token) is rejected 401.
- Hardened webPreferences (`contextIsolation`/`sandbox` on, `nodeIntegration` off); no `zeromq`
- macOS-only, unsigned dev build (`pnpm dist`). Tests: `pnpm -C packages/desktop-shell test` (vitest, self-managed install)

2. **packages/inference** - Python ASR server
   - `src/http_server.py`: FastAPI server for web-first ASR (port 8000)
   - `src/server.py`: ZeroMQ server (legacy, for potential Electron revival)
   - `src/transcriber.py`: Platform-aware wrapper (mlx-whisper on Apple Silicon, faster-whisper elsewhere)
   - Default model: `mlx-community/whisper-large-v3-mlx`
   - Uses Portuguese (`pt`) as language token (closest to Kriolu)

3. **packages/skrebe-web** - Next.js web app (Skrebe + Papia ASR)
   - Markdown translation editor for English → Kriolu (main route)
   - `/editor/[id]` route: Document editor — renders split-view for bilingual bundles (`DocumentBundle.source` non-empty) and a single-pane **monolingual proofread mode** when `mode: "monolingual"` or `source` is empty/absent (spec 050, ADR-0022). Monolingual mode adds `[Proofread ▾]` + `[Register ▾]` toolbar affordances, a per-paragraph ✦ gutter button for inline-diff "Quick Polish", and a right-rail proposal queue for whole-document review. Mobile collapses the rail to a `BottomSheet` (50/90 snap). On viewports ≥1440px the docked panel header shows a split (`Columns2`) button that opens an "Open beside" chooser, letting the user pin one Action panel (Issues/Proofread/Review Log) beside one Reference panel (Glossary/Dictionary) — opt-in dual-pane per the panel-system design handoff Feature C (always opens single-pane; the choice is session-only).
   - **Mode constraint:** FS-mode (folder storage) is monolingual-only per ADR-0023 — `FsAdapter.create()` rejects bilingual creation at the adapter boundary, and the StartChooser disables the Bilingual ChoiceCard in FS mode. In IDB mode, the document header's mode chip is a clickable dropdown that lets the user convert between mono and bilingual (the destructive bilingual→mono direction shows a confirm modal because `bundle.source` is dropped).
   - `/papia` route: ASR interface for speech-to-text (per ADR-0007)
   - `/dictionary` route: Dictionary workbench (bundled datasets + user "My Collections", per ADR-0020)
   - `/glossary` route: Global glossary editor (normative `must`/`should`/`avoid`/`prefer` policies, per ADR-0021 + ADR-0028). Two-pane list+detail with D-badge cross-refs back into dictionary collections. Deep-link contract: `?selectedId={GlossaryEntry.id}`. The `prefer` policy (spec 056) is Kriolu→Kriolu: `source` = disfavored Kriolu form (flagged in the target/Kriolu text via `qc/glossary.ts` `checkPreferPolicy`, `unicodeWord` boundaries — not `\b`), `targets[0]` = preferred replacement (suggested + **autofixable** via the `data.expected` pipeline); serialized into translate **and** proofread prompts as a "PREFER" section (empty → byte-identical, ADR-0021). A `prefer` entry on a token suppresses the frequency-driven `AND_CONSISTENCY`/`AND_NP_NUDGE` finding on that token (post-filter at annotation aggregation — `linter.ts` + `useAnnotations.ts`). Schema stays glossary v1.0 (additive enum; older readers degrade gracefully).
   - `/settings` route: User preferences (theme, language model)
   - `api/translate` route: Server-side translation via Vercel AI SDK + Google Gemini. Accepts optional `dictionary?: DictionaryContext[]` field (capped 200 entries server-side); emits `<dictionary_context>` between `<accepted_vocabulary>` and `<source_text>` when non-empty (ADR-0021 prompt-cache invariance: empty → byte-identical to pre-spec-049).
   - `api/proofread` route: Server-side proofread via Vercel AI SDK `generateObject()` + Google Gemini (spec 050, ADR-0022). Mirrors translate's BYOK / rate-limit / `x-eval-run` posture; FR-007 caps (20,000 chars, 200 paragraphs, 200 rule hints) return HTTP 413 with explicit cap codes. Same XML-envelope prompt-cache invariance contract as translate.
   - Split-view editor: source (English) left, target (Kriolu) right
   - Uses CodeMirror 6 for editing
   - Local-first with IndexedDB (Dexie) storage
   - Document format: `.papia.json` bundles containing source, target, segments, annotations, glossary
   - Dictionary storage: `db.collections` + `db.collectionEntries` (Dexie v10/v11, spec 048 + spec 052). Bundled datasets (Peace Corps) and user-owned collections share the same `DictionaryProvider` interface; user collections are the curator's add/import/export surface. The legacy `db.userWords` table was dropped in v11 (spec 052 ADR-0026); `UserWordService` now thunks every CRUD operation to `db.collectionEntries` filtered to the default "My words" collection.
   - Composer modals: `<WordEntryModal>` (add/edit/suggest-fix) and `<GlossaryEntryModal>` (add/edit/from-dictionary) are the only entry-composer surfaces (spec 052, ADR-0026). Both compose six shared primitives in `components/ui/` (`ModalHeader`, `ModalFooter`, `ChipInput`, `SegmentedPolicy`, `ScopePillToggle`, `useResponsiveModalShell`); the shell auto-swaps `<Modal>` ↔ `<BottomSheet>` at 768px. See `docs/skrebe/10-product/design-system.md` §6 (Modal pattern) for the composition recipe.
   - Translation-context opt-in: `db.userPreferences["translationContextCollections"]: string[]` lists writable collection IDs the user has toggled "Use for translation" (spec 049 FR-005). Default empty array (all off); reconciled on collection delete inside the same handler.
   - Joint preset bundle: `.papia-preset.json` envelope (`PapiaPresetBundle` v1) bundles one collection + the entire device-local global glossary for curator hand-off (spec 049 FR-007/008). Export from the per-collection kebab; import via the My Collections eyebrow with a preview-before-commit modal + atomic three-table Dexie transaction + skip-on-`source` glossary merge.
   - Depends on `@papia/text-core` shared package
   - Runs on port 3001 in development

4. **packages/text-core** - Shared TypeScript utilities
   - Text processing utilities shared between apps
   - Must be built (`pnpm build:core`) before dependent packages

5. **packages/training** - LoRA fine-tuning (scaffold)
   - PyTorch + PEFT for Whisper fine-tuning
   - Optuna for hyperparameter optimization
   - Weights & Biases for experiment tracking

6. **packages/data-pipeline** - ALUPEC dictionary extraction (scaffold)
   - `extract_dictionary.py`: pulls dictionary entries from source PDFs
   - Distinct from `packages/asr-data-pipeline/` (audio + MFA tooling)

7. **packages/asr-data-pipeline** - ASR alignment quality spike (MFA)
   - CLI: `asr-download-grn`, `asr-prepare-corpus`, `asr-verify-alignment`
   - Inline-tested ALUPEC normalizer at `src/asr_data_pipeline/alupec_normalize.py`
   - MFA pronunciation dictionary at `src/asr_data_pipeline/lexicons/kriolu_lexicon.dict`
   - Decision artifact template at `docs/papia-asr/30-research/mfa-spike-template.md`
   - Output of the spike gates Themes 4–5 (un-park decision: GREEN/YELLOW/RED)

### Platform-Specific Notes

- **macOS PATH**: The Electron main process uses `fix-path` to fix PATH when launched from Finder/Dock
- **uv path**: Development assumes Homebrew location `/opt/homebrew/bin/uv` on Apple Silicon
- **Python backend toggle**: Set `ENABLE_PYTHON_BACKEND = true` in `packages/desktop/src/main/index.ts` to enable the Python sidecar
- **Dev server uses Turbopack** (`next dev --turbopack`): native Rust file watching + incremental compilation. This replaced the old webpack dev + `WATCHPACK_POLLING=true` script, which had two problems on this monorepo: it was added to work around `EMFILE: too many open files`, but polling drove constant HMR recompiles whose retained webpack module graphs leaked the dev process to a ~17 GB heap OOM after ~1h. Turbopack fixes both — do **not** reintroduce `WATCHPACK_POLLING`. (Note: `next.config.ts` has no custom webpack config, so the migration is config-free.)

## Project Conventions

- **Three project files, three roles** (per ADR-0025, superseding ADR-0014):

  | File                   | Role                                                                                                                             | Schema                                          |
  | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
  | `papia.config.json`    | **Settings** — AI provider, dialect, strict-spec                                                                                 | JSON, Zod, locked v1                            |
  | `papia.glossary.json`  | **Normative vocabulary** — translation policy (must/should/avoid) + Kriolu→Kriolu `prefer` (ADR-0028)                            | JSON, Zod, v1.0                                 |
  | `papia.vocabulary.txt` | **Descriptive vocabulary** — words this project uses (suppresses both ALUPEC orthography rules and cSpell unknown-word findings) | plain text, sorted, `#` comments, cSpell-native |

  Don't conflate them. `papia.dictionary.json` (introduced in PR #112) is deprecated as of 0.4.0 — migrate entries into `papia.vocabulary.txt`. See [ADR-0025](docs/adr/0025-consolidate-vocabulary-files.md).

## Code Style

- **Python**: Ruff with rules E, F, I, UP, B, SIM. Line length 100. Python 3.11+. Strict mypy.
- **TypeScript**: ESLint. React 19 with TypeScript strict mode.

## Testing

- **No hard wall-clock budgets in unit tests**. CI runs on shared `ubuntu-latest` runners that are ~3–5× slower than dev Apple Silicon. If a perf guard is needed, gate the threshold on `process.env.CI` (e.g. `const budgetMs = process.env.CI ? 1500 : 300`) or move it to a dedicated `bench` suite. Polling helpers (`waitFor`) should use ≥500ms timeouts for the same reason.

## Documentation

Documentation lives in `docs/` and uses the [Johnny.Decimal](https://johnnydecimal.com/) numbering convention:

```
docs/
├── README.md           # Landing page
├── glossary.md         # Kriolu terminology
├── adr/                # Architecture Decision Records
├── papia-asr/          # ASR product docs
│   ├── 20-architecture/
│   ├── 30-research/
│   └── 90-archive/
└── skrebe/             # Skrebe product docs
    ├── 10-product/
    ├── 20-architecture/
    ├── 30-research/
    └── 90-archive/
```

Folder prefixes: `00-` getting started, `10-` product, `20-` architecture, `30-` research, `90-` archive.

## Skrebe Design System

Skrebe follows an **Obsidian Light + Linear** design philosophy: minimal, distraction-free, content-first UI.

### Key Principles

- Content-first (UI fades into background)
- Keyboard-native (every action via keyboard)
- Minimal chrome (fewer borders, subtle shadows)

### Color System

Uses `oklch()` for perceptual uniformity with light/dark mode support via `.dark` class.

Key semantic tokens (defined in `globals.css`):

- `--background`, `--background-secondary`, `--background-tertiary` — surface hierarchy
- `--foreground`, `--foreground-muted`, `--foreground-faint` — text hierarchy
- `--primary`, `--primary-hover`, `--primary-foreground` — blue accent for buttons/links
- `--success`, `--warning`, `--destructive` — semantic states
- `--border`, `--ring` — borders and focus indicators

### Typography

- Sans: Inter (fallback: system fonts)
- Mono: JetBrains Mono (fallback: SF Mono, Monaco)

### Component Patterns

```html
<!-- Primary button -->
<button
  class="bg-primary text-primary-foreground hover:bg-primary-hover px-4 py-2 rounded-md font-medium"
>
  <!-- Card -->
  <div
    class="bg-card text-card-foreground border border-border rounded-lg p-4 shadow-sm"
  >
    <!-- Input -->
    <input
      class="bg-background border border-border-muted rounded-md px-3 py-2 focus:ring-2 focus:ring-ring"
    />
  </div>
</button>
```

### Skrebe Quality Features

- **ALUPEC linter**: Flags orthography violations for Cape Verdean Kriolu
- **Glossary enforcement**: Consistent terminology across translations
- **AST-safe editing**: Never breaks Markdown formatting

See `docs/skrebe/10-product/design-system.md` for complete token reference.

## Browser Automation

For visual verification, UI testing, and browser interaction:

- **Use the `playwright:playwright-cli` skill** — invoked via `/playwright-cli` or the Skill tool
- The skill uses Playwright CLI via shell commands — no MCP server configuration needed
- Skrebe dev server runs on `localhost:3001` (`pnpm dev:web`)
