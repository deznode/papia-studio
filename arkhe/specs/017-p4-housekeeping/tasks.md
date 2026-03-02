# P4 Housekeeping — Task Breakdown

**Spec:** 017-p4-housekeeping
**Total Tasks:** 5
**Total Effort:** ~1.5h
**Waves:** 2

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1["Wave 1 — Docs (no deps)"]
        T-01["T-01: README Quick Start"]
        T-02["T-02: README Package Table"]
        T-03["T-03: README Architecture + ADRs"]
        T-04["T-04: Desktop DEPRECATED.md"]
    end
    subgraph Wave2["Wave 2 — Config"]
        T-05["T-05: Workspace Exclusion"]
    end
    T-01 --> T-02
    T-02 --> T-03
    T-04 -.-> T-05
```

## Summary

| Task | Title | Wave | Effort | Status |
|------|-------|------|--------|--------|
| T-01 | README Quick Start polish | 1 | S | SELECTED |
| T-02 | README package status table | 1 | S | SELECTED |
| T-03 | README architecture + ADR links | 1 | S | SELECTED |
| T-04 | Desktop DEPRECATED.md | 1 | S | SELECTED |
| T-05 | Workspace exclusion | 2 | M | SELECTED |

---

## T-01: README Quick Start polish

**Type**: task
**Priority**: P2
**Effort**: S (15 min)
**Dependencies**: none
**Wave**: 1
**Files**: `README.md`

### Description
Polish the existing Quick Start section: add `postinstall` note, production URL, mark uv as optional, remove/relabel Electron commands.

### Acceptance Criteria
- [ ] Notes that `pnpm install` auto-builds text-core
- [ ] `uv sync` marked optional
- [ ] Production URL (`papia.studio`) mentioned
- [ ] Links to flyio-deployment.md for deploy docs
- [ ] No Electron commands in Quick Start

### Technical Notes
Existing README already has Quick Start (lines 57-89). Enhance in-place.

---

## T-02: README package status table

**Type**: task
**Priority**: P2
**Effort**: S (15 min)
**Dependencies**: T-01
**Wave**: 1
**Files**: `README.md`

### Description
Replace the bare directory tree in Project Structure with a table that has Status labels.

### Acceptance Criteria
- [ ] Table with Package, Status, Description columns
- [ ] Active/Scaffold/Deprioritized labels
- [ ] `desktop` links to ADR-0007

### Technical Notes
Existing tree (lines 93-107) has inline notes but no formal status. Replace with table, keep the directory tree as visual aid if helpful.

---

## T-03: README architecture + ADR links

**Type**: task
**Priority**: P2
**Effort**: S (15 min)
**Dependencies**: T-02
**Wave**: 1
**Files**: `README.md`

### Description
Add Skrebe communication flow and ADR links. Keep existing ASCII diagram.

### Acceptance Criteria
- [ ] Skrebe flow: Browser → Next.js API → Vercel AI SDK → Google Gemini
- [ ] ADR index linked or listed
- [ ] No Electron as current architecture path

### Technical Notes
ASCII diagram (lines 29-48) is already accurate. Add text below it describing both flows, link to `docs/adr/`.

---

## T-04: Desktop DEPRECATED.md

**Type**: task
**Priority**: P2
**Effort**: S (5 min)
**Dependencies**: none
**Wave**: 1
**Files**: `packages/desktop/DEPRECATED.md`

### Description
Create a DEPRECATED.md file in the desktop package.

### Acceptance Criteria
- [ ] File exists at `packages/desktop/DEPRECATED.md`
- [ ] References ADR-0007
- [ ] Points to `packages/skrebe-web/`
- [ ] Notes potential future archival

### Technical Notes
Lightweight marker file. No code changes.

---

## T-05: Workspace exclusion

**Type**: refactor
**Priority**: P2
**Effort**: M (45 min)
**Dependencies**: T-04
**Wave**: 2
**Files**: `pnpm-workspace.yaml`, `package.json`

### Description
Remove `packages/desktop` from pnpm workspace participation. Clean up root scripts and onlyBuiltDependencies.

### Acceptance Criteria
- [ ] `pnpm-workspace.yaml` has `!packages/desktop` negation
- [ ] Root `package.json` removes `dev` and `build` scripts (desktop)
- [ ] `electron` and `zeromq` removed from `onlyBuiltDependencies`
- [ ] `esbuild` and `sharp` retained
- [ ] `pnpm install` (clean) doesn't download Electron binaries
- [ ] `pnpm -r lint`, `pnpm test` still work

### Technical Notes
- `zeromq` only used in `packages/desktop/package.json:17` — safe to remove
- `pnpm-workspace.yaml` currently: `packages: ["packages/*"]`
- Root `package.json` scripts `dev`/`build` point to desktop filter
- After exclusion, verify recursive commands skip desktop
