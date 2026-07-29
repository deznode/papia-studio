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

| Task | Title                           | Wave | Effort | Status    |
| ---- | ------------------------------- | ---- | ------ | --------- |
| T-01 | README Quick Start polish       | 1    | S      | COMPLETED |
| T-02 | README package status table     | 1    | S      | COMPLETED |
| T-03 | README architecture + ADR links | 1    | S      | COMPLETED |
| T-04 | Desktop DEPRECATED.md           | 1    | S      | COMPLETED |
| T-05 | Workspace exclusion             | 2    | M      | COMPLETED |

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

- [x] Notes that `pnpm install` auto-builds text-core
- [x] `uv sync` marked optional
- [x] Production URL (`papia.studio`) mentioned
- [x] Links to flyio-deployment.md for deploy docs
- [x] No Electron commands in Quick Start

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

- [x] Table with Package, Status, Description columns
- [x] Active/Scaffold/Deprioritized labels
- [x] `desktop` links to ADR-0007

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

- [x] Skrebe flow: Browser → Next.js API → Vercel AI SDK → Google Gemini
- [x] ADR index linked or listed
- [x] No Electron as current architecture path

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

- [x] File exists at `packages/desktop/DEPRECATED.md`
- [x] References ADR-0007
- [x] Points to `packages/skrebe-web/`
- [x] Notes potential future archival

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

- [x] `pnpm-workspace.yaml` has `!packages/desktop` negation
- [x] Root `package.json` removes `dev` and `build` scripts (desktop)
- [x] `electron` and `zeromq` removed from `onlyBuiltDependencies`
- [x] `esbuild` and `sharp` retained
- [x] `pnpm install` (clean) doesn't download Electron binaries
- [x] `pnpm -r lint`, `pnpm test` still work

### Technical Notes

- `zeromq` only used in `packages/desktop/package.json:17` — safe to remove
- `pnpm-workspace.yaml` currently: `packages: ["packages/*"]`
- Root `package.json` scripts `dev`/`build` point to desktop filter
- After exclusion, verify recursive commands skip desktop
