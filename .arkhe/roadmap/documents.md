# Document Map

Key documents and their roles in the project. Used by the roadmap plugin for context discovery.

## Project Root

| Document | Role |
|----------|------|
| `CLAUDE.md` | Developer instructions, architecture overview, commands, design system |
| `README.md` | Project introduction (needs update for Skrebe workflow) |
| `.arkhe.yaml` | Plugin configuration (develop + roadmap settings) |
| `.jd-config.json` | Johnny.Decimal documentation convention (areas, products, ignore rules) |

## Architecture Decision Records

| Document | Decision | Status |
|----------|----------|--------|
| `docs/adr/0001-monorepo-pnpm-uv.md` | Hybrid monorepo | Active |
| `docs/adr/0002-codemirror-6-editor.md` | CodeMirror 6 | Active |
| `docs/adr/0003-zeromq-ipc.md` | ZeroMQ IPC | Superseded by 0007 |
| `docs/adr/0004-local-first-indexeddb.md` | IndexedDB via Dexie | Active |
| `docs/adr/0005-skrebe-four-primitives-architecture.md` | Four Primitives spine | Active |
| `docs/adr/0006-word-list-validation.md` | Word list for digraphs | Active |
| `docs/adr/0007-asr-web-first-hybrid.md` | Web-first ASR pivot | Active |
| `docs/adr/0008-english-ui-labels-mvp.md` | English UI labels | Active |

## Skrebe Product Docs

| Document | Role |
|----------|------|
| `docs/skrebe/roadmap.md` | Post-MVP roadmap: current state, what's next, completed phases |
| `docs/skrebe/10-product/backlog.md` | Post-MVP backlog: 9 themes with cross-references |
| `docs/skrebe/10-product/requirements.md` | Non-negotiable constraints (still active) |
| `docs/skrebe/10-product/design-system.md` | Obsidian Light + Linear design system tokens |
| `docs/skrebe/10-product/editor-features.md` | Editor feature inventory |
| `docs/skrebe/10-product/priority-framework.md` | Feature prioritization criteria |
| `docs/skrebe/10-product/branding.md` | Skrebe branding guidelines |
| `docs/skrebe/20-architecture/integration-strategy.md` | Four Primitives architecture explained |
| `docs/skrebe/20-architecture/flyio-deployment.md` | Fly.io deployment spec and cost analysis |
| `docs/skrebe/20-architecture/quality-checks.md` | Quality checks architecture |
| `docs/skrebe/90-archive/mvp-roadmap.md` | (Archived) Original product spec with phases 0-4 |
| `docs/skrebe/90-archive/mvp-execution-plan.md` | (Archived) 12-week implementation plan |
| `docs/skrebe/90-archive/mvp-next-steps.md` | (Archived) Phase-by-phase checklist with PR references |

## User Stories

| Document | Scope |
|----------|-------|
| `arkhe/roadmap/requirements/asr-integration-stories.md` | P1-001 to P1-004: ASR integration gap |
| `arkhe/roadmap/requirements/skrebe-test-coverage-stories.md` | P2-001 to P2-007: Test coverage gaps |
| `arkhe/roadmap/requirements/asr-cloud-stories.md` | P3-001 to P3-003: ASR cloud deployment |
| `arkhe/roadmap/requirements/housekeeping-stories.md` | P4-001 to P4-005: README + desktop cleanup |
| `arkhe/roadmap/requirements/llm-regression-backlog.md` | LLM regression tracked follow-ups |
| `arkhe/roadmap/requirements/mobile-responsive-stories.md` | S1–S8: Mobile responsive |

## Papia ASR Docs

| Document | Role |
|----------|------|
| `docs/papia-asr/README.md` | ASR product overview |
| `docs/papia-asr/roadmap.md` | Post-pivot roadmap: current state, what's next, known risks |
| `docs/papia-asr/10-product/backlog.md` | 6 themes: E2E validation, testing, cloud, data, fine-tuning, handoff |
| `docs/papia-asr/20-architecture/web-first-plan.md` | Web-first implementation roadmap (3 phases) |
| `docs/papia-asr/20-architecture/ui-design-papia-asr.md` | ASR UI design spec |
| `docs/papia-asr/20-architecture/technical-strategy.md` | (Partially superseded) Linguistics, data, training still valid |
| `docs/papia-asr/20-architecture/stack-recommendation.md` | (Partially superseded) Inference engine recs still valid |
| `docs/papia-asr/20-architecture/tech-stack-proposal.md` | (Partially superseded) Training pipeline still valid |
| `docs/papia-asr/30-research/kriolu-asr-research.md` | Kriolu ASR research notes |

## Research

| Document | Role |
|----------|------|
| `docs/skrebe/30-research/kriolu-alupec-orthography-dialects.md` | ALUPEC orthography and dialect research |
| `docs/skrebe/30-research/kriolu-resources.md` | Kriolu language resources inventory |
| `docs/skrebe/30-research/safe-autofix-patterns.md` | Safe autofix pattern research |
| `docs/skrebe/30-research/cat-tool-glossary-management.md` | CAT tool glossary patterns |
| `docs/glossary.md` | Kriolu terminology glossary |

## Deployment

| Document | Role |
|----------|------|
| `packages/skrebe-web/fly.toml` | Fly.io app configuration |
| `packages/skrebe-web/Dockerfile` | Multi-stage Docker build |
| `scripts/deploy-skrebe.sh` | Deployment script with pre-flight checks |
