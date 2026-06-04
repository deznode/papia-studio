# Reuse Matrix — Spec 051 (Skrebe Docs Audit)

**Date:** 2026-06-04

The "feature" being shipped here is a single markdown audit file. There is no code reuse axis in the usual sense — only doc-artifact reuse (what we can already point matrix cells at).

## Existing artifacts the audit can reference

| Artifact                                                    | Type               | Diátaxis fit                            | Status as user-facing doc                                                                               |
| ----------------------------------------------------------- | ------------------ | --------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `docs/adr/0001-0023*.md`                                    | ADRs               | **Explanation**                         | ✅ exists (but written for the team, not end users — partial reuse: cell links to ADR for "deeper why") |
| `arkhe/specs/037-050/spec.md`                               | Spec requirements  | Reference-adjacent                      | 🟡 partial (defines behavior precisely but in spec language)                                            |
| `docs/skrebe/10-product/requirements.md`                    | Product reqs       | Explanation/reference                   | 🟡 partial (team-internal)                                                                              |
| `docs/skrebe/10-product/editor-features.md`                 | Feature brainstorm | Explanation                             | 🟡 partial (early ideation, not curated)                                                                |
| `docs/skrebe/10-product/glossary-dictionary-integration.md` | Feature explainer  | Explanation                             | 🟡 partial (team-internal)                                                                              |
| `docs/skrebe/10-product/design-system.md`                   | Design tokens      | Reference (for contributors, not users) | ❌ out of audit scope                                                                                   |
| `docs/skrebe/20-architecture/*.md`                          | Tech docs          | Reference (for contributors)            | ❌ out of audit scope                                                                                   |
| `CLAUDE.md` route descriptions                              | Inline docs        | Reference (machine-targeted)            | 🟡 partial (very dense)                                                                                 |
| `CHANGELOG.md`                                              | Release notes      | Reference                               | ✅ exists (already user-facing — release-notes column candidate)                                        |
| `README.md` (root + per-package)                            | Install/setup      | Tutorial-adjacent                       | 🟡 partial (developer-focused)                                                                          |
| `docs/skrebe/README.md`                                     | Doc site map       | Navigation                              | ❌ team-internal site map, not user docs                                                                |

## Classification

| Decision    | Items                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------- |
| **REUSE**   | ADR links (Explanation cells), spec links (Reference cells), CHANGELOG.md (Release-notes row) |
| **ENHANCE** | None — we are not editing the listed artifacts in this spec                                   |
| **CREATE**  | The audit file itself + every user-facing doc downstream (out of scope here)                  |

## Key files identified for the audit's accuracy

To accurately catalog what exists in the product, the audit author MUST read:

- `packages/skrebe-web/src/app/(app)/**/page.tsx` for each route in scope
- `packages/skrebe-web/src/app/api/{translate,proofread,suggest,health}/route.ts`
- `packages/skrebe-web/src/components/{Editor,SplitView,proofread,Dictionary,Glossary,Marketplace,Settings,Sidebar,StartChooser}.tsx` (and sub-folders)
- `packages/skrebe-web/src/lib/prompts/` (model-facing, but informs settings docs)
- `packages/text-core/src/alupec/*` (rule catalog — informs ALUPEC reference)
- `CHANGELOG.md` (release-notes row)
- `arkhe/specs/{049-glossary-dict-integration,050-proofread-mode}/spec.md` (most-recent feature shape)

## Integration points (downstream tickets, NOT in this spec)

- MDX pipeline ADR (next-mdx-remote vs Fumadocs vs Contentlayer)
- In-app help drawer architecture ADR (route-aware contextual help; trigger via header `?` icon + Cmd+K, no global hotkey)
- Public `(marketing)/docs/*` IA + nav
- Changelog feed renderer (chose local CHANGELOG.md parsing at build per discuss output — flagged for re-confirmation)
