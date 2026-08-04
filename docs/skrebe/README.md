# Skrebe Documentation

**Skrebe** (from Kriolu "skrebe" = to write) is a Markdown translation editor for English → Kriolu (ALUPEC orthography). It's part of the **Papia Studio** suite alongside Papia ASR (speech recognition).

**Status:** MVP complete and deployed at [papia.studio](https://papia.studio). Production-ready with multi-provider AI translation, ALUPEC linting, and segment-level review workflow.

## Quick Start

1. **Where are we?** See [`roadmap.md`](./roadmap.md) for current state and what's next
2. **What could we build?** See [`10-product/backlog.md`](./10-product/backlog.md) for the 9-theme backlog
3. **Where does code go?** See [`20-architecture/project-structure.md`](./20-architecture/project-structure.md)

## Folder Structure

| Folder             | Purpose                                                                                |
| ------------------ | -------------------------------------------------------------------------------------- |
| `10-product/`      | Product decisions: backlog, requirements, branding, features, priorities, user stories |
| `20-architecture/` | Technical decisions: structure, stack, integration, agents, deployment                 |
| `30-research/`     | Reference material: Kriolu resources, orthography, glossary research, extraction       |
| `90-archive/`      | Completed MVP planning docs preserved for context                                      |

## Key Documents

| Document                                                                               | Purpose                                                     |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| [`roadmap.md`](./roadmap.md)                                                           | Current state, what's next, completed phases                |
| [`10-product/backlog.md`](./10-product/backlog.md)                                     | All 9 post-MVP themes with cross-references                 |
| [`10-product/requirements.md`](./10-product/requirements.md)                           | Non-negotiable constraints (still active)                   |
| [`10-product/priority-framework.md`](./10-product/priority-framework.md)               | What to build first + pivot tracks                          |
| [`10-product/design-system.md`](./10-product/design-system.md)                         | UI tokens, colors, component patterns                       |
| [`20-architecture/deep-link-contract.md`](./20-architecture/deep-link-contract.md)     | URL shape for Skrebe editor deep-links (canonical contract) |
| [`20-architecture/integration-strategy.md`](./20-architecture/integration-strategy.md) | Four Primitives architecture                                |
| [`20-architecture/quality-checks.md`](./20-architecture/quality-checks.md)             | Linter + glossary architecture                              |
| [`20-architecture/lexicon-sources.md`](./20-architecture/lexicon-sources.md)           | Wordlist build sources, rank order, how to add an entry     |
| [`20-architecture/flyio-deployment.md`](./20-architecture/flyio-deployment.md)         | Deploy runbook + cost analysis                              |
| [`30-research/kriolu-resources.md`](./30-research/kriolu-resources.md)                 | ALUPEC references                                           |

## What's Built (MVP)

- Document bundle schema (`.papia.json`) + IndexedDB storage
- CodeMirror 6 split-view editor with autosave
- Multi-provider AI translation (Gemini, Claude, GPT) with BYOK
- ALUPEC linter (6 rule categories, 3,653-word dict) + glossary enforcement
- Segment-level approvals, version history, suggestion accept/reject
- Deployed to Fly.io with Clerk auth and rate limiting
- 13 unit + 2 E2E test suites

## Archive

Completed MVP planning docs are in [`90-archive/`](./90-archive/). The founding product spec is [`90-archive/mvp-roadmap.md`](./90-archive/mvp-roadmap.md).
