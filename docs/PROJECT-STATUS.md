# Papia Studio — Project Status

**Last updated:** 2026-03-01
**Branch:** `main` (`5312e20`)
**Velocity:** 68 commits through March 2026

---

## Module Maturity

| Package | Status | Backend | Frontend | Tests | Maturity |
|---------|--------|---------|----------|-------|----------|
| `skrebe-web` | Active | 3 API routes | 4 routes, 50 components, 11 hooks | 13 unit + 2 E2E suites | **Production Ready** |
| `text-core` | Active | N/A | N/A | 8 test files | **Tested** |
| `inference` | Active | FastAPI (4 Python files) | N/A | 0 tests | **API Ready** (untested) |
| `desktop` | Deprioritized | Electron main process | React scaffold | 0 tests | **Stub** (ADR-0007) |
| `data-pipeline` | Scaffold | 1 extraction script | N/A | 1 test | **Domain Started** |
| `training` | Scaffold | Empty `__init__.py` | N/A | 0 tests | **Stub** |

---

## Skrebe (Translation Editor)

### Phase Completion

| Phase | Scope | Status | Evidence |
|-------|-------|--------|----------|
| **0** | Bundle + Editor | Done | Dexie storage, CodeMirror split-view, import/export `.papia.json` |
| **1a-b** | Core Quality Checks | Done | ALUPEC linter (6 rule categories, 3,653-word dict), glossary, preservation — PRs #3, #4 |
| **1c** | Advanced Grammar Rules | Done | TMA consistency, ka negation — PR #6 |
| **1d** | Version History UI | Done | Inline diff viewer, snapshots on Cmd+S — commit `2fa521a` |
| **1e** | UX & Settings Sprint | Done | Sidebar, autofix, theme toggle, settings page — PRs #8-#12 |
| **2** | Intelligence | Done | Translate (Gemini), annotations, suggestions, review log, segment approvals — PRs #13-#15 |
| **3a** | UX Polish | Done | Toasts (sonner), empty/loading states, meta tags, favicon, mobile notice — PRs #17-#18 |
| **3b** | Deploy to Fly.io | Done | Dockerfile, fly.toml, health endpoint, deploy script, Clerk auth, rate limiting — PRs #19, #21, #24 |
| **3c** | Multi-Provider AI + Prompt Hardening | Done | Model factory, provider abstraction, XML tag delimiters for prompt integrity — PRs #25-#26, `5312e20` |
| **4** | TM + Eval | Not started | No translation memory or eval harness |

### Production Infrastructure

- **Domain:** papia.studio (Fly.io, `iad` region, shared IPv4 per ADR-0009)
- **Auth:** Clerk + Supabase OAuth with rate-limited demo access
- **Rate limiting:** Token bucket with reset time tracking (`X-RateLimit-Reset` headers)
- **Health check:** `GET /api/health` with 30s polling interval
- **Deploy:** `scripts/deploy-skrebe.sh` with pre-flight checks (flyctl, git state, secrets)
- **Scaling:** Auto-stop enabled, min 0 machines, 512 MB RAM shared CPU

### Test Coverage

| Area | Files | Notes |
|------|-------|-------|
| API routes | `route.test.ts` for `/api/translate` and `/api/suggest` | Mocked LLM responses |
| Prompts | `translate-prompt.test.ts`, `suggest-prompt.test.ts`, `glossary-formatter.test.ts` | Prompt construction and formatting |
| Model | `model-factory.test.ts` | Multi-provider model creation |
| Hooks | `useSuggestions.test.ts`, `useReviewLog.test.ts` | Core interaction hooks |
| Services | `translationService.test.ts`, `suggestService.test.ts` | Service layer |
| Auth/Rate | `api-auth.test.ts`, `api-key-store.test.ts`, `rate-limit.test.ts` | Full rate limiting coverage |
| E2E | `phase0-acceptance.spec.ts`, `enhanced-prompts.spec.ts` | Bundle CRUD + prompt threading |
| **Gap** | No E2E for translate flow, ALUPEC highlighting, suggestion accept/reject | Documented as P2-001 to P2-004 |

---

## Papia ASR (Speech Recognition)

### Web-First Plan (ADR-0007)

| Phase | Scope | Status | Evidence |
|-------|-------|--------|----------|
| **1** | Local FastAPI + Web UI | Partial | FastAPI server + `/papia` route with all components scaffolded. **Live end-to-end test NOT performed.** |
| **2** | Cloud Inference + Backend Toggle | Not started | `modal_app.py` does not exist. BackendToggle points to placeholder URL. |
| **3** | Polish & Deploy | Not started | Connection status indicator not built. |

### ASR Components Built (Phase 1)

**Backend:** `packages/inference/src/http_server.py` — FastAPI with `POST /api/transcribe` and `GET /api/health`
**Frontend:** `/papia` route with RecordButton, TranscriptPanel, BackendToggle, AudioVisualizer, RecordingTimer, ErrorState
**Hooks:** `useAudioRecorder.ts`, `useTranscribe.ts`, `useAudioAnalysis.ts`
**Config:** `src/lib/asr/config.ts` with local/cloud URL routing

### ASR Gap

Individual pieces were built and verified in isolation but the **full recording-to-transcript flow has never been tested end-to-end**. This is the critical P1-001 story.

---

## Planned Work (User Story Backlog)

| Priority | Group | Stories | Status |
|----------|-------|---------|--------|
| **P1** | Close ASR Integration Gap | P1-001 to P1-004 | Not started |
| **P2** | Strengthen Test Coverage | P2-001 to P2-007 | Not started |
| **P3** | Ship ASR Cloud Path | P3-001 to P3-003 | Not started |
| **P4** | Housekeeping | P4-001 to P4-005 | Not started |

### Story Details

**P1 — ASR Integration (4 stories)**
- P1-001: Live end-to-end recording and transcription test
- P1-002: Diagnose and resolve integration bugs
- P1-003: Inference health endpoint pytest
- P1-004: Inference transcription pytest with fixture audio

**P2 — Test Coverage (7 stories)**
- P2-001: E2E translate flow (paste -> translate -> draft)
- P2-002: E2E ALUPEC highlighting after translation
- P2-003: E2E suggestion accept flow
- P2-004: E2E suggestion reject flow
- P2-005: LLM regression golden pairs
- P2-006: pytest inference health endpoint
- P2-007: pytest `transcribe_bytes` with mock audio

**P3 — ASR Cloud (3 stories)**
- P3-001: Deploy Modal serverless ASR endpoint
- P3-002: Wire BackendToggle to real Modal URL
- P3-003: Backend connection status indicator

**P4 — Housekeeping (5 stories)**
- P4-001: README quick-start for Skrebe
- P4-002: README monorepo structure overview
- P4-003: README architecture linking to ADRs
- P4-004: Add `DEPRECATED.md` to `packages/desktop/`
- P4-005: Remove desktop from active workspace

Story details: `docs/skrebe/10-product/stories-priority-{1,2,3,4}-*.md`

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

---

## Risk Register

| Risk | Likelihood | Impact | Score | Mitigation |
|------|-----------|--------|-------|------------|
| ASR never validated end-to-end | High | High | **Critical** | P1-001 live test — must be done before any ASR expansion |
| Inference package has zero tests | High | Medium | **High** | P1-003/P2-006 — establish pytest pattern |
| LLM translation quality drift undetected | Medium | High | **High** | P2-005 golden pairs regression harness |
| Phase 1-2 features lack E2E coverage | Medium | Medium | **Medium** | P2-001 to P2-004 Playwright tests |
| Shared IPv4 reassignment on Fly.io | Low | Medium | **Low** | ADR-0009: manual DNS update + IPv6 fallback |
| `packages/desktop` pulls heavy deps | Low | Low | **Low** | P4-005 workspace exclusion |

---

## Recommended Next Actions

| # | Action | Priority | Rationale |
|---|--------|----------|-----------|
| 1 | Run P1-001: Live ASR end-to-end test | Critical | Recording -> transcription never validated as a system |
| 2 | Add inference pytest (P1-003/P2-006) | High | Only active Python package has zero tests |
| 3 | E2E translate flow test (P2-001) | High | Core value prop has no automated regression protection |
| 4 | Deploy Modal endpoint (P3-001) | Medium | Unblocks cloud ASR for users without local Python |
| 5 | README quick-start (P4-001 + P4-002 + P4-003) | Low | One PR, high contributor onboarding impact |
