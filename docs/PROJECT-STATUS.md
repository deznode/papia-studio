# Papia Studio — Project Status

**Last updated:** 2026-04-03
**Branch:** `main` (`bb4804d`)
**Velocity:** 152 commits through April 2026

---

## Module Maturity

| Package | Status | Backend | Frontend | Tests | Maturity |
|---------|--------|---------|----------|-------|----------|
| `skrebe-web` | Active | 3 API routes | 5 routes, ~65 components, 15 hooks | 24 unit test files + 3 E2E suites | **Production Ready** |
| `text-core` | Active | N/A | N/A | 18 test files | **Production Ready** |
| `inference` | Active | FastAPI (4 Python files) | N/A | 2 pytest files (19 tests) | **Tested** |
| `desktop` | Deprioritized | Electron main process | React scaffold | 0 tests | **Stub** (ADR-0007, excluded from workspace) |
| `data-pipeline` | Scaffold | 1 extraction script | N/A | 1 test | **Domain Started** |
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
| **3e** | Glossary Management + Dictionary Browser | Done | Full CRUD, CSV/JSON I/O, inline highlighting, autocomplete, gap detection, dictionary browser — PRs #32, #33, specs 022–025 |
| **3f** | ALUPEC Phonology Rule | Done | Impossible digraph combinations — PR #31 |
| **4** | TM + Eval | In progress | TM core shipped (PR #35): storage, lookup, fuzzy matching, pre-translate, TMX export, segment approval ingestion, eval scaffold (alupec-score). Case-insensitive TM matching via `normalizeTMKey` (PR #38). Remaining: full eval harness, fuzzy match UX. |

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

### Test Coverage

| Area | Files | Notes |
|------|-------|-------|
| API routes | `route.test.ts` for `/api/translate` and `/api/suggest` | Mocked LLM responses |
| Prompts | `translate-prompt.test.ts`, `suggest-prompt.test.ts`, `glossary-formatter.test.ts` | Prompt construction and formatting |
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
| E2E | `phase0-acceptance.spec.ts` | Bundle CRUD (F1-F4, F10) |
| E2E | `enhanced-prompts.spec.ts` | 9 steps: prompt threading, lint CSS assertions (P2-002), review log accepted event (P2-003), dismiss + rejected event (P2-004) |
| E2E | `llm-regression.spec.ts` | 14 golden pairs from `golden-pairs.json` against `/api/translate` (tagged `@llm-regression`, spec 019) |

**Totals:** 24 Vitest unit test files (skrebe-web) + 18 test files (text-core), 19 pytest tests, 3 Playwright E2E suites
**Scripts:** `pnpm test:e2e` (all E2E), `pnpm test:llm-regression` (LLM-only)

---

## Papia ASR (Speech Recognition)

### Web-First Plan (ADR-0007)

| Phase | Scope | Status | Evidence |
|-------|-------|--------|----------|
| **1** | Local FastAPI + Web UI | Done | Bug fixes (MIME type, platform imports), pytest coverage, live E2E validated — spec 018 |
| **2** | Cloud Inference + Backend Toggle | Not started | `modal_app.py` does not exist. BackendToggle points to placeholder URL. |
| **3** | Polish & Deploy | Not started | Connection status indicator not built. |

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

All 26 specs complete. No specs in-progress or blocked.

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

---

## Risk Register

| Risk | Likelihood | Impact | Score | Mitigation |
|------|-----------|--------|-------|------------|
| ~~ASR never validated end-to-end~~ | — | — | **Closed** | Validated via spec 018 live E2E test |
| ~~Inference package has zero tests~~ | — | — | **Closed** | 2 pytest files added (spec 018) |
| ~~LLM translation quality drift undetected~~ | — | — | **Closed** | 14 golden pairs in `llm-regression.spec.ts` (spec 019, expanded PR #35) |
| ~~Phase 1-2 features lack E2E coverage~~ | — | — | **Closed** | Steps 5-9 in `enhanced-prompts.spec.ts` (spec 019) |
| No Kriolu-specific model (using `pt` token) | Medium | Medium | **Medium** | Fine-tuning pipeline (Papia ASR Theme 5) |
| Cloud ASR endpoint not deployed | Low | Medium | **Low** | P3-001 Modal deployment |
| Shared IPv4 reassignment on Fly.io | Low | Low | **Low** | ADR-0009: manual DNS update + IPv6 fallback |
| ~~`packages/desktop` pulls heavy deps~~ | — | — | **Closed** | Excluded from pnpm workspace (`a34006c`) |
| ~~`phase0-acceptance.spec.ts` F1 stale selector~~ | — | — | **Closed** | Updated button selector to `/new/i` regex matching current UI (PR #38) |
| ~~`docs/skrebe/roadmap.md` lists resolved risks as Open~~ | — | — | **Closed** | Updated risk entries in skrebe + ASR roadmap files |
| TM fuzzy matching has no UX surface yet | Low | Low | **Low** | Core engine built in text-core; needs editor integration for TM suggestions |
| ~~TM case-sensitive matching~~ | — | — | **Closed** | `normalizeTMKey()` provides case-insensitive exact matching (PR #38) |
| Rate limiter is in-process Map only | Medium | Medium | **Medium** | Module-scoped `Map` in `rate-limit.ts` — wiped on every Fly.io cold start (min 0 machines). 50 req/day limit unenforced across restarts. Migrate to Upstash Redis or accept at current scale. |
| `/api/health` is a static no-op | Low | Medium | **Medium** | Returns `{status: "ok"}` unconditionally — no Clerk, Gemini, or DB checks. Fly.io health checks always pass. |
| `dialect_preference` not set in `createBundle()` | Medium | Medium | **Medium** | New bundles always run linter in `general` mode. `BundleMeta.dialect_preference` is optional and never populated on create; user must manually set dialect in editor. |
| `validateBundle()` shallow field checks | Low | Low | **Low** | Checks `version === '0.2'` + 3 top-level fields. No field-level validation of `meta.id`, `source.text`, embedded `glossary`/`translationMemory` shapes. Malformed imports pass validation. |
| IndexedDB local-only with no backup warning | Low | High | **Medium** | All documents in browser storage with no cloud sync. Clearing browser data = total data loss. No user-facing warning or export reminder. |
| TM fuzzy search full table scan on main thread | Low | Medium | **Low** | `tmLookupFuzzy` calls `db.translationMemory.toArray()` then iterates O(n·m·k) in browser. Blocks UI as TM grows past ~1K entries. Defer fix until TM scale warrants it. |

---

### Documentation Debt

6 spec files have stale `Status:` headers that were never updated to "Complete" after implementation shipped: 000-trust-guards, 04-mvp-enhancement-sprint, 06-sidebar-collapse, 011-review-log-approvals, 019-p2-test-coverage, 024-glossary-gap-detection. PROJECT-STATUS.md remains the authoritative source for spec completion status.

---

## Recommended Next Actions

| # | Action | Priority | Rationale |
|---|--------|----------|-----------|
| 1 | Set `dialect_preference` default in `createBundle()` | High | 1-line fix; every new document currently runs linter in 'general' mode instead of user's preferred dialect |
| 2 | Add field-level checks to `validateBundle()` | High | Malformed `.papia.json` imports pass validation silently; errors surface at render time |
| 3 | Write specs for Phase 4 remainder (eval runner + TM gutter) | High | Both items lack specs — scope creep risk without acceptance criteria |
| 4 | Complete eval harness (Phase 4 remainder) | High | alupec-score + 14 golden pairs exist; needs standalone batch runner, result persistence, regression tracking |
| 5 | TM per-segment match indicators | Medium | Core TM UX works (pre-translate, toast feedback, settings); per-segment gutter indicators intentionally deferred in architecture |
| 6 | Deploy Modal endpoint (P3-001 to P3-003) | Deferred | Cloud ASR deprioritized; local FastAPI sufficient for now |
