# Wave 0 Context — Spec 055

**Wave goal:** Promote ADR-0028 + ADR-0029 from Proposed → Accepted; cut spec branch.
**Completed:** 2026-06-04

---

## What shipped

| Task | Status    | Files changed                                                                                                                        |
| ---- | --------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| T-01 | COMPLETED | `docs/adr/0028-mdx-pipeline-for-skrebe-user-docs.md`, `docs/adr/0029-in-app-help-drawer-and-changelog-feed.md`, `docs/adr/README.md` |

## Confessions — Wave 0

### T-01: Promote ADR-0028 + ADR-0029 to Accepted; cut spec branch

- **Shortcuts**: None. Edits were mechanical.
- **Assumptions**: ADR-0029 deferred-implementation note belongs in the Status line itself (made it parseable for grep + the README index). Alternative was a footnote — picked inline for at-a-glance signal.
- **Uncertainties**: None.
- **Deviations**: None.

## Acceptance evidence

- `grep "^\*\*Status:\*\* Accepted" docs/adr/0024-*.md docs/adr/0025-*.md` returns both with `(2026-06-04)`.
- `docs/adr/README.md` lines 38–39 show both rows flipped to `Accepted (2026-06-04)`, with ADR-0028 cross-linking spec 055 and ADR-0029 noting "implementation deferred to spec 056".
- `git branch --show-current` → `feat/055-skrebe-docs-content`, branched off `feat/054-skrebe-docs-audit` per plan.

## Decisions to carry into Wave 1

1. **Branch base.** Spec branch is off `feat/054-skrebe-docs-audit` (not `main`). All W1+ commits land here. PR target on close-out is TBD (likely `main` after squashing 051 if 051 hasn't merged by then).
2. **Content root path.** Per plan.md, MDX corpus lives at `packages/skrebe-web/content/docs/` — outside `src/`. W1/T-03 needs `path.resolve(process.cwd(), 'content/docs')` and verification that `next.config.ts` doesn't exclude `content/` from server-component tracing.
3. **MDX dep posture.** W1/T-02 adds `next-mdx-remote`, `gray-matter`, `shiki` as production deps under `@papia/skrebe-web`. Per ADR-0028 §Consequences, if `next-mdx-remote` flags Next 16 incompatibility, halt + escalate — do not silently swap to `@next/mdx`.

## Wave Review Result

Single-task wave. Self-review: spec compliance (FR-008) verified; architecture deviation = none. No issues.

## Resume

To continue (Wave 1):

```bash
/core:develop @arkhe/specs/055-skrebe-docs-content/
```
