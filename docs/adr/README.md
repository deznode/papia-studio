# Architecture Decision Records

This directory contains Architecture Decision Records (ADRs) for this project.

## What is an ADR?

An Architecture Decision Record captures an important architectural decision made along with its context and consequences. ADRs help us:

- Document the "why" behind technical decisions
- Onboard new team members quickly
- Avoid revisiting settled decisions
- Track the evolution of the architecture

## ADR Index

| Number | Title                                                                                                                           | Status                                                                                                                                                                                                                                                                                       | Date |
| ------ | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| 0001   | [Hybrid pnpm + uv Monorepo](0001-monorepo-pnpm-uv.md)                                                                           | Accepted                                                                                                                                                                                                                                                                                     |      |
| 0002   | [CodeMirror 6 for Skrebe Editor](0002-codemirror-6-editor.md)                                                                   | Accepted                                                                                                                                                                                                                                                                                     |      |
| 0003   | [ZeroMQ for Electron-Python IPC](0003-zeromq-ipc.md)                                                                            | Accepted                                                                                                                                                                                                                                                                                     |      |
| 0004   | [Local-First Architecture with IndexedDB](0004-local-first-indexeddb.md)                                                        | Accepted                                                                                                                                                                                                                                                                                     |      |
| 0005   | [Skrebe Four Primitives Architecture](0005-skrebe-four-primitives-architecture.md)                                              | Accepted                                                                                                                                                                                                                                                                                     |      |
| 0006   | [Word List Validation for ALUPEC Rules](0006-word-list-validation.md)                                                           | Accepted                                                                                                                                                                                                                                                                                     |      |
| 0007   | [Web-First Hybrid Architecture for Papia ASR](0007-asr-web-first-hybrid.md)                                                     | Accepted                                                                                                                                                                                                                                                                                     |      |
| 0008   | [English UI Labels for MVP](0008-english-ui-labels-mvp.md)                                                                      | Accepted                                                                                                                                                                                                                                                                                     |      |
| 0009   | [Shared IPv4 on Fly.io for Initial Deployment](0009-shared-ipv4-fly-io.md)                                                      | Accepted                                                                                                                                                                                                                                                                                     |      |
| 0010   | [skrebe.app Domain as 301 Redirect to papia.studio](0010-skrebe-app-domain-redirect.md)                                         | Accepted                                                                                                                                                                                                                                                                                     |      |
| 0011   | [Typed Variant Fields in Wordlist Schema](0011-typed-variant-fields.md)                                                         | Accepted (2026-05-02)                                                                                                                                                                                                                                                                        |      |
| 0012   | [IDE-First Platform Architecture](0012-ide-first-platform-architecture.md)                                                      | Accepted (2026-04-30) — proposed 2026-04-29; load-bearing Open Questions Q4 (LLM provider strategy), Q7 (annotation landing site), Q8 (Clerk localhost bypass) resolved 2026-04-30 with implementations in `packages/text-core/src/config/` and `packages/skrebe-web/src/lib/local-mode.ts`. |      |
| 0013   | [ALUPEC "and" Conjunction — Consistency-First Rule Design](0013-alupec-and-conjunction-design.md)                               | Unknown                                                                                                                                                                                                                                                                                      |      |
| 0014   | [Papia Project Vocabulary — Separate File over Glossary Schema Extension](0014-papia-vocabulary-architecture.md)                | Unknown                                                                                                                                                                                                                                                                                      |      |
| 0015   | [Upstash Redis Rate Limiting via `@upstash/ratelimit`](0015-upstash-redis-rate-limiting.md)                                     | Unknown                                                                                                                                                                                                                                                                                      |      |
| 0016   | [Bundle Kriolu dictionary via cSpell extension API](0016-bundle-kriolu-dictionary-via-cspell-extension-api.md)                  | Accepted (2026-05-21) — implemented in [#101](https://github.com/deznode/papia-studio/pull/101)                                                                                                                                                                                              |      |
| 0017   | [vscode-papia Rebrand — `papia.*` Namespace, Feature Folders, Clean-Break Strategy](0017-vscode-papia-rebrand.md)               | Proposed (2026-05-21)                                                                                                                                                                                                                                                                        |      |
| 0018   | [Sunset `@papia/cspell-kea` npm publication; keep source as internal build artifact](0018-sunset-cspell-kea-npm-publication.md) | Accepted (2026-05-22) — reverses [ADR-0016](0016-bundle-kriolu-dictionary-via-cspell-extension-api.md)                                                                                                                                                                                       |      |
| 0019   | [ALUPEC `c`/`q` Elimination + Forbidden-Diacritic Expansion](0019-alupec-c-q-elimination-and-forbidden-diacritics.md)           | Proposed (2026-05-24) — spec [046](../../arkhe/specs/046-alupec-ortho-rules/)                                                                                                                                                                                                                |      |
| 0020   | [Dictionary Collections — Data Model & Migration](0020-dictionary-collections-data-model.md)                                    | Accepted (2026-05-29) — spec [048](../../arkhe/specs/048-dictionary-collections/)                                                                                                                                                                                                            |      |
| 0021   | [Glossary↔Dictionary Integration — Contracts](0021-glossary-dictionary-integration-contracts.md)                                | Accepted (2026-05-31) — spec [049](../../arkhe/specs/049-glossary-dictionary/)                                                                                                                                                                                                               |      |
| 0022   | [Monolingual Proofread Mode](0022-monolingual-proofread-mode.md)                                                                | Accepted (2026-06-03) — spec [050](../../arkhe/specs/050-skrebe-proofread/)                                                                                                                                                                                                                  |      |
| 0023   | [FS-Mode is Monolingual-Only](0023-fs-mode-is-monolingual-only.md)                                                              | Accepted (2026-06-03) — closes PR #123 Finding #5                                                                                                                                                                                                                                            |      |
| 0024   | [Desktop Shell with Managed Localhost Agent](0024-desktop-shell-managed-localhost-agent.md)                                     | Proposed (2026-06-05)                                                                                                                                                                                                                                                                        |      |

## ADR Lifecycle

| Status         | Meaning                                              |
| -------------- | ---------------------------------------------------- |
| **Proposed**   | Under discussion, not yet accepted                   |
| **Accepted**   | Decision has been made and is in effect              |
| **Deprecated** | No longer relevant but kept for historical reference |
| **Superseded** | Replaced by a newer ADR (link to replacement)        |

## Creating a New ADR

Use the adr_create.py script:

```bash
uv run scripts/adr_create.py --title "Your Decision Title"
uv run scripts/adr_create.py --title "..." --template madr  # Full MADR template
```

## References

- [MADR Template](https://adr.github.io/madr/)
- [ADR GitHub Organization](https://adr.github.io/)
