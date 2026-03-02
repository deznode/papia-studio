# P4 Housekeeping Specification

**Spec ID:** 017-p4-housekeeping
**Status:** In Progress
**Created:** 2026-03-02

---

## Summary

Implement all 5 P4 Housekeeping stories: README polish (P4-001/002/003), desktop deprecation notice (P4-004), and workspace exclusion (P4-005). Documentation and repo hygiene with no user-facing product risk.

## Functional Requirements

### FR-001: README Quick-Start (P4-001)

**Description:** Root README documents Skrebe development workflow clearly.
**Acceptance Criteria:**
- [ ] Quick Start notes `pnpm install` auto-builds text-core via `postinstall`
- [ ] `uv sync` marked optional (only for local ASR)
- [ ] Production URL mentioned (`papia.studio` / `skrebe.fly.dev`)
- [ ] Links to deployment docs instead of repeating inline
- [ ] Electron `dev`/`build` commands not presented as active workflows

### FR-002: README Package Overview (P4-002)

**Description:** Package listing uses status labels (Active/Scaffold/Deprioritized).
**Acceptance Criteria:**
- [ ] Table format with Status column for each package
- [ ] `desktop` explicitly marked Deprioritized with ADR-0007 link
- [ ] `training` and `data-pipeline` marked as Scaffold
- [ ] Active packages clearly identified

### FR-003: README Architecture + ADRs (P4-003)

**Description:** Architecture overview reflects web-first reality with ADR links.
**Acceptance Criteria:**
- [ ] ASCII diagram retained (already accurate)
- [ ] Skrebe communication flow documented (Browser → Next.js → Gemini)
- [ ] ADR index linked
- [ ] No Electron presented as current path

### FR-004: Desktop Deprecation Notice (P4-004)

**Description:** `DEPRECATED.md` in `packages/desktop/` warns contributors.
**Acceptance Criteria:**
- [ ] File exists at `packages/desktop/DEPRECATED.md`
- [ ] References ADR-0007
- [ ] Points to `packages/skrebe-web/` as replacement
- [ ] Notes potential future archival

### FR-005: Workspace Exclusion (P4-005)

**Description:** Remove desktop from pnpm workspace participation.
**Acceptance Criteria:**
- [ ] `pnpm-workspace.yaml` excludes desktop via negation glob
- [ ] Root `package.json` removes `dev`/`build` desktop scripts
- [ ] `electron`/`zeromq` removed from `onlyBuiltDependencies`
- [ ] `pnpm install` (clean) doesn't download Electron binaries
- [ ] `pnpm -r lint`, `pnpm test`, `pnpm dev:web` still work

## Constraints

- Documentation-only changes for FR-001 through FR-004
- FR-005 touches workspace config — requires `pnpm install` verification
- No source code changes in any package
- Desktop source files remain in repository

## Source

- `docs/skrebe/10-product/stories-priority-4-housekeeping.md`
