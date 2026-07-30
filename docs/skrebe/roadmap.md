# Skrebe — Roadmap

**Last updated:** 2026-04-01

Skrebe is a Markdown translation editor for English → Cabo Verde Kriolu (ALUPEC). It's part of the Papia Studio suite.

---

## Current State: MVP Complete

The Skrebe MVP shipped across Phases 0–3f (January–March 2026). The editor is **production-ready** and deployed at [papia.studio](https://papia.studio) on Fly.io (also reachable via `skrebe.app` redirect, ADR-0010).

### What's Built

| Capability              | Details                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Document Bundles**    | `.papia.json` format with source, target, segments, annotations, versions, glossary, review log                                                                           |
| **Editor**              | CodeMirror 6 split-view (source left, target right) with autosave to IndexedDB                                                                                            |
| **Translation**         | Multi-provider AI (Gemini, Claude, GPT) with BYOK key management                                                                                                          |
| **Quality Checks**      | ALUPEC linter (7 rule categories incl. phonology, 3,653-word dict), glossary enforcement with gap detection, preservation checks                                          |
| **Glossary Management** | Global + per-bundle glossary CRUD, CSV/JSON import/export, inline source highlighting (blue/yellow/red), target autocomplete, dictionary browser with pluggable providers |
| **Translation Memory**  | Segment-level TM from approvals, exact + fuzzy matching (word-level edit distance), pre-translate with TM, TMX 1.4b export/import, settings UI with threshold slider      |
| **Tokenizer**           | Full pipeline: text normalization, sentence segmentation, word tokenization, MWE detection                                                                                |
| **Eval Scaffold**       | `scoreALUPECCompliance()` scorer, 14 golden pairs, ALUPEC compliance assertion in LLM regression suite                                                                    |
| **Review Workflow**     | Segment-level approvals, version history with inline diffs, suggestion accept/reject with logging                                                                         |
| **Prompt Integrity**    | XML tag delimiters preventing prompt header translation, enhanced few-shot examples                                                                                       |
| **UX**                  | Sidebar navigation, unified app header, theme toggle, settings page, toast notifications, mobile responsive (MobileTabBar, BottomSheet, Drawer)                           |
| **Deployment**          | Fly.io with Clerk auth, rate limiting, health checks, auto-stop scaling; `skrebe.app` redirect; SOPS + age encrypted secrets                                              |
| **Tests**               | 24 unit test files + 18 text-core test files + 3 E2E suites; 630+ passing tests                                                                                           |

### Architectural Foundation

The MVP is built on the [Four Primitives](./20-architecture/integration-strategy.md) (ADR-0005):

1. **Document Bundle** — canonical `.papia.json` artifact with full schema
2. **Checks Pipeline** — ALUPEC linter + glossary + preservation, producing annotations
3. **Suggestions Engine** — pluggable interface (currently prompt-only, designed for TM/RAG/fine-tune)
4. **Review Log** — event stream capturing every edit, approval, and suggestion interaction

These primitives are intentionally stable — future features plug into them without rewriting the editor.

---

## What's Next

The MVP validated the core workflow: **paste English → translate → edit Kriolu → fix highlighted issues → export**. The next phase focuses on making that workflow smarter and more reliable.

### Strategic Direction

Following [Track A](./10-product/priority-framework.md) (Ship fast, then get smarter):

```
Alt 1 (No-RAG MVP) ✅ → Alt 2 (Translation Memory) → Alt 3 (RAG) → Alt 4 (Fine-tune)
```

### Backlog

All deferred ideas from MVP ideation are captured in the [Post-MVP Backlog](./10-product/backlog.md) across 9 themes:

| #   | Theme                                                                            | Scope                                                        | Status                                                                        |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| 1   | [TM + Eval](./10-product/backlog.md#theme-1-translation-memory--eval-harness)    | Translation memory from approvals, eval harness, RAG         | **In progress** — TM core shipped (PR #35); eval harness + fuzzy UX remaining |
| 2   | [Agent Orchestrator](./10-product/backlog.md#theme-2-python-agent-orchestrator)  | Batch translation pipeline via `skrebe-agents` Python CLI    | Not started                                                                   |
| 3   | [Glossary Management](./10-product/backlog.md#theme-3-glossary-management-ui)    | User-editable glossary with import/export                    | **Done** — Phase 3e (PRs #32, #33)                                            |
| 4   | [Dialect-Aware Linting](./10-product/backlog.md#theme-4-dialect-aware-linting)   | Dialect variant support in ALUPEC linter                     | Not started                                                                   |
| 5   | [Word List Quality](./10-product/backlog.md#theme-5-word-list-quality)           | Clean up extracted dictionary, establish extraction pipeline | Not started                                                                   |
| 6   | [Editor Features](./10-product/backlog.md#theme-6-editor-feature-ideas)          | Heatmaps, multi-candidate, rewrite constraints, explain mode | Not started                                                                   |
| 7   | [ASR-Skrebe Integration](./10-product/backlog.md#theme-7-asr-skrebe-integration) | Speak → edit workflow, cloud ASR via Modal                   | Not started                                                                   |
| 8   | [Community UI Copy](./10-product/backlog.md#theme-8-community-friendly-ui-copy)  | Warm, accessible button labels and tone                      | Not started                                                                   |
| 9   | [Housekeeping](./10-product/backlog.md#theme-9-housekeeping)                     | README, desktop deprecation, workspace cleanup               | **Done** — P4 stories (spec 017)                                              |

### Known Risks

| Risk                                     | Impact | Status                                                                               |
| ---------------------------------------- | ------ | ------------------------------------------------------------------------------------ |
| ~~ASR never validated end-to-end~~       | —      | **Closed** — spec 018 live E2E test                                                  |
| ~~Inference package has zero tests~~     | —      | **Closed** — 2 pytest files (spec 018)                                               |
| ~~LLM quality drift undetected~~         | —      | **Closed** — 14 golden pairs in `llm-regression.spec.ts` (spec 019, expanded PR #35) |
| ~~Phase 1-2 features lack E2E coverage~~ | —      | **Closed** — Steps 5-9 in `enhanced-prompts.spec.ts` (spec 019)                      |
| ~~No CI test gate on PRs~~               | —      | **Closed** — CI added in PR #37 (lint + test-js + test-python)                       |

Full risk register in [`docs/PROJECT-STATUS.md`](../PROJECT-STATUS.md).

### User Story Status

| Priority | Stories          | Theme           | Status              |
| -------- | ---------------- | --------------- | ------------------- |
| P1       | P1-001 to P1-004 | ASR Integration | **Done** (spec 018) |
| P2       | P2-001 to P2-007 | Test Coverage   | **Done** (spec 019) |
| P3       | P3-001 to P3-003 | ASR Cloud       | Not started         |
| P4       | P4-001 to P4-005 | Housekeeping    | **Done** (spec 017) |

Story details: [`arkhe/roadmap/requirements/`](../../arkhe/roadmap/requirements/)

---

## Completed Phases

| Phase    | Scope                                                                                                                               | PR/Commit         |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| **0**    | Bundle + Editor (Dexie, CodeMirror, import/export)                                                                                  | Initial commits   |
| **1a-b** | Core Quality Checks (ALUPEC linter, glossary, preservation)                                                                         | PRs #3, #4        |
| **1c**   | Advanced Grammar Rules (TMA consistency, ka negation)                                                                               | PR #6             |
| **1d**   | Version History UI (inline diffs, snapshots)                                                                                        | `2fa521a`         |
| **1e**   | UX & Settings Sprint (sidebar, autofix, theme, settings)                                                                            | PRs #8–#12        |
| **2**    | Intelligence (translate, annotations, suggestions, review log, approvals)                                                           | PRs #13–#15       |
| **3a**   | UX Polish (toasts, empty states, meta tags, mobile notice)                                                                          | PRs #17–#18       |
| **3b**   | Deploy to Fly.io (Dockerfile, fly.toml, Clerk auth, rate limiting)                                                                  | PRs #19, #21, #24 |
| **3c**   | Multi-Provider AI + Prompt Hardening (model factory, XML delimiters)                                                                | PRs #25–#26       |
| **3d**   | Mobile Responsive Redesign (MobileTabBar, BottomSheet, Drawer)                                                                      | PR #30            |
| **3e**   | Glossary Management + Dictionary Browser (CRUD, CSV/JSON I/O, inline highlighting, autocomplete, gap detection, dictionary browser) | PRs #32, #33      |
| **3f**   | ALUPEC Phonology Rule (impossible digraph combinations)                                                                             | PR #31            |
| **4**    | TM + Eval (in progress) — TM core, tokenizer, eval scaffold shipped; full eval harness + fuzzy UX remaining                         | PR #35            |

MVP planning docs archived at [`90-archive/`](./90-archive/).

---

## Key Documents

| Document                                                          | Purpose                                     |
| ----------------------------------------------------------------- | ------------------------------------------- |
| [Post-MVP Backlog](./10-product/backlog.md)                       | All 9 themes with cross-references          |
| [Priority Framework](./10-product/priority-framework.md)          | What to build first + pivot tracks          |
| [Design System](./10-product/design-system.md)                    | UI tokens, color system, component patterns |
| [Integration Strategy](./20-architecture/integration-strategy.md) | Four Primitives architecture                |
| [Quality Checks](./20-architecture/quality-checks.md)             | Linter + glossary architecture              |
| [Fly.io Deployment](./20-architecture/flyio-deployment.md)        | Deploy runbook + cost analysis              |
| [Requirements](./10-product/requirements.md)                      | Non-negotiable constraints (still active)   |
| [PROJECT-STATUS.md](../PROJECT-STATUS.md)                         | Full project dashboard                      |

---

## Architecture Decision Records

| ADR  | Decision                                      | Status             |
| ---- | --------------------------------------------- | ------------------ |
| 0001 | Hybrid pnpm + uv monorepo                     | Active             |
| 0002 | CodeMirror 6 editor                           | Active             |
| 0003 | ZeroMQ IPC                                    | Superseded by 0007 |
| 0004 | Local-first IndexedDB via Dexie               | Active             |
| 0005 | Four Primitives architecture                  | Active             |
| 0006 | Word list validation for digraph rules        | Active             |
| 0007 | Web-first hybrid ASR (deprioritizes Electron) | Active             |
| 0008 | English UI labels for MVP                     | Active             |
| 0009 | Shared IPv4 on Fly.io                         | Active             |
| 0010 | skrebe.app → papia.studio 301 redirect        | Active             |
