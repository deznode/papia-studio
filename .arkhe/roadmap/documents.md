# Document Map

Key documents and their roles in the project. Used by the roadmap plugin for context discovery.

## Project Root

| Document | Role |
|----------|------|
| `CLAUDE.md` | Developer instructions, architecture overview, commands, design system |
| `README.md` | Project introduction (needs update for Skrebe workflow) |
| `.arkhe.yaml` | Plugin configuration (develop + roadmap settings) |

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
| `docs/skrebe/00-mvp/roadmap.md` | Full product spec with phases 0-4 and Definition of Done |
| `docs/skrebe/00-mvp/next-steps.md` | Phase-by-phase checklist with PR references |
| `docs/skrebe/00-mvp/execution-plan.md` | 12-week implementation plan with 10 engineering tasks |
| `docs/skrebe/00-mvp/requirements.md` | Non-negotiable MVP constraints |
| `docs/skrebe/10-product/design-system.md` | Obsidian Light + Linear design system tokens |
| `docs/skrebe/10-product/editor-features.md` | Editor feature inventory |
| `docs/skrebe/10-product/priority-framework.md` | Feature prioritization criteria |
| `docs/skrebe/10-product/branding.md` | Skrebe branding guidelines |
| `docs/skrebe/20-architecture/integration-strategy.md` | Four Primitives architecture explained |
| `docs/skrebe/20-architecture/flyio-deployment.md` | Fly.io deployment spec and cost analysis |
| `docs/skrebe/20-architecture/quality-checks.md` | Quality checks architecture |

## Skrebe User Stories (Priority Backlog)

| Document | Scope |
|----------|-------|
| `docs/skrebe/10-product/stories-priority-1-asr-integration.md` | P1-001 to P1-004: ASR integration gap |
| `docs/skrebe/10-product/stories-priority-2-test-coverage.md` | P2-001 to P2-007: Test coverage gaps |
| `docs/skrebe/10-product/stories-priority-3-asr-cloud.md` | P3-001 to P3-003: ASR cloud deployment |
| `docs/skrebe/10-product/stories-priority-4-housekeeping.md` | P4-001 to P4-005: README + desktop cleanup |

## Papia ASR Docs

| Document | Role |
|----------|------|
| `docs/papia-asr/README.md` | ASR product overview |
| `docs/papia-asr/20-architecture/web-first-plan.md` | Web-first implementation roadmap (3 phases) |
| `docs/papia-asr/20-architecture/ui-design-papia-asr.md` | ASR UI design spec |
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
