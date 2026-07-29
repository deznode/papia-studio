# P4 Housekeeping Implementation Plan

**Spec:** 017-p4-housekeeping
**Status:** In Progress
**Created:** 2026-03-02

---

## Approach: Single-Pass Sequential

Only one viable approach — these are documentation and config changes with a clear dependency chain. No architectural alternatives to evaluate.

### Wave 1: README + DEPRECATED.md (PR A + PR B merged)

**Files:** `README.md`, `packages/desktop/DEPRECATED.md`

P4-001/002/003: Enhance existing README sections (Quick Start, Project Structure, Architecture). Content already 80% there — add status table, postinstall note, production URL, ADR links.

P4-004: Create `packages/desktop/DEPRECATED.md` (5 lines).

Ship as a single commit since both are zero-risk documentation.

### Wave 2: Workspace Exclusion (PR C)

**Files:** `pnpm-workspace.yaml`, `package.json`

P4-005: Add `!packages/desktop` negation glob, remove desktop scripts and `electron`/`zeromq` from `onlyBuiltDependencies`.

Separate commit — requires `pnpm install` verification.

## Key Decisions

- Merge PR A + PR B into one commit (both are docs-only, saves PR overhead)
- Keep PR C separate (workspace config needs careful verification)
- Keep `esbuild` and `sharp` in `onlyBuiltDependencies` (used by Next.js)
- `zeromq` confirmed only in `packages/desktop/package.json:17` — safe to remove

## Critical Files

| File                             | Action                                                           |
| -------------------------------- | ---------------------------------------------------------------- |
| `README.md`                      | ENHANCE — add status table, polish Quick Start, add ADR links    |
| `packages/desktop/DEPRECATED.md` | CREATE — deprecation notice                                      |
| `pnpm-workspace.yaml`            | ENHANCE — add `!packages/desktop`                                |
| `package.json`                   | ENHANCE — remove desktop scripts + onlyBuiltDependencies cleanup |

## Verification

1. After Wave 1: Visual review of README diff
2. After Wave 2: `pnpm install` from clean state, `pnpm -r lint`, `pnpm test`
