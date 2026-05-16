# Architecture Decision Records

This directory contains Architecture Decision Records (ADRs) for Papia Studio.

## What is an ADR?

An ADR is a short document that captures an important architectural decision along with its context and consequences. ADRs help current and future team members understand why the codebase is structured the way it is.

## Index

| ID                                                    | Title                                                                   | Status   | Date    |
| ----------------------------------------------------- | ----------------------------------------------------------------------- | -------- | ------- |
| [0001](./0001-monorepo-pnpm-uv.md)                    | Hybrid pnpm + uv monorepo                                               | Accepted | 2025-01 |
| [0002](./0002-codemirror-6-editor.md)                 | CodeMirror 6 for Skrebe editor                                          | Accepted | 2025-01 |
| [0003](./0003-zeromq-ipc.md)                          | ZeroMQ for Electron-Python IPC                                          | Accepted | 2025-01 |
| [0004](./0004-local-first-indexeddb.md)               | Local-first with IndexedDB                                              | Accepted | 2025-01 |
| [0005](./0005-skrebe-four-primitives-architecture.md) | Skrebe Four Primitives Architecture                                     | Accepted | 2026-01 |
| [0006](./0006-word-list-validation.md)                | Word List Validation for ALUPEC Rules                                   | Accepted | 2026-01 |
| [0007](./0007-asr-web-first-hybrid.md)                | Web-First Hybrid Architecture for ASR                                   | Accepted | 2026-01 |
| [0008](./0008-english-ui-labels-mvp.md)               | English UI Labels for MVP                                               | Accepted | 2026-02 |
| [0009](./0009-shared-ipv4-fly-io.md)                  | Shared IPv4 on Fly.io for Initial Deployment                            | Accepted | 2026-02 |
| [0010](./0010-skrebe-app-domain-redirect.md)          | Skrebe app domain redirect                                              | Accepted | 2026-02 |
| [0011](./0011-typed-variant-fields.md)                | Typed Variant Fields in Wordlist Schema                                 | Accepted | 2026-04 |
| [0012](./0012-ide-first-platform-architecture.md)     | IDE-First Platform Architecture                                         | Proposed | 2026-04 |
| [0013](./0013-alupec-and-conjunction-design.md)       | ALUPEC "and" Conjunction — Consistency-First Rule Design                | Proposed | 2026-05 |
| [0014](./0014-papia-vocabulary-architecture.md)       | Papia Project Vocabulary — Separate File over Glossary Schema Extension | Proposed | 2026-05 |
| [0015](./0015-upstash-redis-rate-limiting.md)         | Upstash Redis Rate Limiting via `@upstash/ratelimit`                    | Accepted | 2026-05 |

## Template

When creating a new ADR, use this template:

```markdown
# ADR-XXXX: Title

## Status

Proposed | Accepted | Deprecated | Superseded by [ADR-XXXX](./XXXX-title.md)

## Context

What is the issue that we're seeing that is motivating this decision?

## Decision

What is the change that we're proposing or have decided to do?

## Consequences

What becomes easier or more difficult because of this decision?

### Positive

- ...

### Negative

- ...

### Neutral

- ...
```

## Naming Convention

- Files: `XXXX-short-title.md` (4-digit zero-padded number)
- Numbers are sequential and never reused
- Use lowercase and hyphens in filenames
