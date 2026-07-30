# User Stories: Priority 4 — Housekeeping

_Author: product-manager agent | Date: 2026-02-22_

## Context

Skrebe is production-complete and deployed at `skrebe.fly.dev`. With the product shipped, two
housekeeping items remain that affect the experience of anyone contributing to or learning about
the project:

1. The root `README.md` does not yet document the Skrebe development workflow (noted as an open
   item in `docs/skrebe/90-archive/mvp-execution-plan.md`, workspace integration checklist).
2. `packages/desktop/` contains full Electron scaffolding that was explicitly deprioritized in
   ADR-0007. The code is not wired to any active workflow, but it still participates in
   `pnpm install` (pulling Electron, ZeroMQ, electron-builder binaries) and is referenced by the
   root `dev` and `build` scripts.

These stories address both gaps. They are low-risk documentation and repo hygiene tasks with no
user-facing product risk.

---

## Personas

| Persona             | Description                                                                | Key Needs                                                                                              |
| ------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **New Contributor** | Developer evaluating or joining the project for the first time             | Understands what to run, what is active, and what to ignore within minutes of cloning                  |
| **Maintainer**      | Joaquim Costa or a trusted collaborator maintaining the codebase long-term | Clean dependency graph, no misleading scripts, confident that `pnpm install` pulls only what is needed |
| **Casual Visitor**  | Someone who reads the README on GitHub without cloning                     | Understands what Papia Studio is, what Skrebe is, and how to reach the deployed app                    |

---

## Stories

---

### P4-001: README quick-start for Skrebe web development

**As a** new contributor
**I want to** read the root `README.md` and immediately know how to run Skrebe locally
**So that** I can start editing code or testing the app without hunting through multiple files

#### Acceptance Criteria

- [ ] The root `README.md` contains a "Quick Start" or "Development" section that lists every prerequisite (Node.js version, pnpm version, uv for local ASR — with a note that uv is optional if only developing Skrebe).
- [ ] The section includes the exact commands to install dependencies and start the Skrebe web app:
  ```
  pnpm install          # installs JS/TS dependencies and builds text-core
  pnpm dev:web          # starts Next.js on port 3001
  ```
- [ ] A separate subsection documents the optional local ASR inference server:
  ```
  uv sync               # Python dependencies (only needed for local ASR)
  pnpm dev:inference    # FastAPI on port 8000
  ```
- [ ] The README makes clear which commands are required for Skrebe-only development vs. which are only needed for Papia ASR local mode.
- [ ] The README links to `docs/skrebe/20-architecture/flyio-deployment.md` for deployment instructions rather than repeating them inline.
- [ ] The deployed production URL (`https://skrebe.fly.dev`) is mentioned so a visitor knows where to find the running app.
- [ ] The README remains accurate as of the current state: `pnpm dev` (Electron) and `pnpm build` (Electron) are either removed from the quick-start section, clearly labelled as "not active", or absent entirely.

#### Constraints

- **Dependencies:** None — this is a documentation-only change.
- **Phase:** Housekeeping (post-Phase 3).

#### Notes

The existing `README.md` already has a "Quick Start" section (added during an earlier pass) with
`pnpm dev:web` and `pnpm dev:inference`. Verify whether the existing content already satisfies
the criteria above before rewriting. The open item in `execution-plan.md` says "Update root README
to document Skrebe dev workflow" and remains unchecked, suggesting the section is incomplete or
missing the Skrebe-specific framing. Pay attention to the `postinstall` hook — `pnpm install`
already triggers `pnpm build:core`, so contributors do not need to run `pnpm build:core` manually;
this should be noted to avoid confusion.

**Priority within group:** High — affects every new contributor on day one.
**Estimated complexity:** S — the content is already known; this is assembly and verification.

---

### P4-002: README monorepo structure and package overview

**As a** new contributor
**I want to** understand which packages are active and which are deprioritized, from reading the README
**So that** I do not waste time exploring `packages/desktop/` or `packages/training/` expecting them to work

#### Acceptance Criteria

- [ ] The root `README.md` contains a "Project Structure" or "Packages" section that lists each package in `packages/` with a one-line status label: **Active**, **Deprioritized**, or **Stub/Scaffold**.
- [ ] `packages/desktop/` is explicitly marked as "Deprioritized — scaffolding only, see ADR-0007" with a link to `docs/adr/0007-asr-web-first-hybrid.md`.
- [ ] `packages/training/` and `packages/data-pipeline/` are marked as "Stub" or "Scaffold" so contributors do not expect working code.
- [ ] `packages/skrebe-web/`, `packages/text-core/`, and `packages/inference/` are marked as Active.
- [ ] The section uses a table or labeled list (not a raw directory tree without explanations) so the status of each package is scannable.

#### Constraints

- **Dependencies:** P4-001 — should be written in the same README edit pass.
- **Phase:** Housekeeping (post-Phase 3).

#### Notes

The existing README already has a "Project Structure" section with a directory tree. The tree
includes `desktop/` with the note "(scaffolding, deprioritized)" — check whether this satisfies
the criteria or whether status labels need to be more prominent (e.g., a table).

**Priority within group:** High — directly reduces contributor confusion.
**Estimated complexity:** S — the content exists; this is about clarity and formatting.

---

### P4-003: README architecture overview linking to ADRs

**As a** casual visitor or new contributor
**I want to** understand how the pieces of Papia Studio connect, from reading the README
**So that** I have a mental model of the system before diving into source code or docs

#### Acceptance Criteria

- [ ] The root `README.md` includes or retains an architecture overview that describes the two products (Skrebe and Papia ASR) and their communication flows.
- [ ] The overview references or links to `docs/adr/` for deeper context rather than duplicating ADR content.
- [ ] The Electron desktop path is not presented as a current architecture path — any diagram or description should reflect the web-first reality documented in ADR-0007.
- [ ] The communication flow for Skrebe (`Browser → Next.js API Routes → Vercel AI SDK → Gemini`) is present.
- [ ] The communication flow for Papia ASR (local FastAPI OR cloud Modal endpoint) is present.

#### Constraints

- **Dependencies:** P4-001, P4-002 — the architecture section belongs in the same README.
- **Phase:** Housekeeping (post-Phase 3).

#### Notes

The existing README already contains an ASCII architecture diagram. Verify that it is up to date:
the diagram currently shows "FastAPI / Modal Cloud" under Papia ASR and "text-core utilities"
under Skrebe — this appears correct. The main risk is that the diagram may still be accurate but
the surrounding prose or links to the Electron app may contradict ADR-0007.

**Priority within group:** Medium — informational; does not block anyone from working.
**Estimated complexity:** S — verification pass with minor text updates if needed.

---

### P4-004: Add deprecation notice to `packages/desktop/`

**As a** new contributor who clones the repo
**I want to** immediately see that `packages/desktop/` is not active
**So that** I do not try to run it, troubleshoot Electron setup issues, or assume it represents the intended product path

#### Acceptance Criteria

- [ ] A `DEPRECATED.md` file exists at `packages/desktop/DEPRECATED.md` with the following content:
  - A clear one-sentence statement that this package is deprioritized and not actively maintained.
  - A reference to ADR-0007 (`docs/adr/0007-asr-web-first-hybrid.md`) explaining why.
  - A pointer to `packages/skrebe-web/` as the active web app.
  - A note that the package may be archived or removed in a future cleanup.
- [ ] The file is committed to `main`.
- [ ] No code in the package is changed — this is documentation only.

#### Constraints

- **Dependencies:** None — this is a self-contained file addition.
- **Phase:** Housekeeping (post-Phase 3).

#### Notes

This is deliberately the lightest-weight option. Heavier alternatives (deleting the package,
moving it to a branch, or creating an archive zip) carry more risk and are covered in P4-005. A
`DEPRECATED.md` file is zero-risk and can be done immediately regardless of what is decided for
P4-005.

The `packages/desktop/package.json` root scripts (`dev`, `build`) still reference this package.
A future task (out of scope here) would update those scripts.

**Priority within group:** High — solves the confusion problem for zero engineering effort.
**Estimated complexity:** S — file creation only.

---

### P4-005: Remove `packages/desktop/` from active workspace participation

**As a** maintainer
**I want to** exclude `packages/desktop/` from active pnpm scripts and installation
**So that** contributors running `pnpm install` do not pull Electron, ZeroMQ, and electron-builder binaries, and `pnpm lint` / `pnpm test` do not attempt to process the package

#### Acceptance Criteria

- [ ] Root `package.json` scripts `dev` and `build` no longer point to `packages/desktop`. [NEEDS VALIDATION: confirm whether removing these breaks any existing automation or CI.]
- [ ] If the workspace includes `packages/desktop` in the pnpm workspace glob (`packages/*`), evaluate whether to exclude it via `.npmrc` or a negation glob in `pnpm-workspace.yaml`. Document the decision either way.
- [ ] After the change, a fresh `pnpm install` on a clean machine does not download Electron, electron-builder, or ZeroMQ unless a developer explicitly `cd packages/desktop && pnpm install`.
- [ ] `pnpm lint` and `pnpm test` at the root no longer attempt to lint or test `packages/desktop`.
- [ ] A comment or note in `pnpm-workspace.yaml` or `package.json` explains why `desktop` is excluded, referencing ADR-0007.
- [ ] `packages/desktop/` source files remain in the repository — no code deletion in this story.

#### Constraints

- **Dependencies:** P4-004 must be done first (deprecation notice in place before workspace changes).
- **Phase:** Housekeeping (post-Phase 3).
- **Risk:** Removing `desktop` from the pnpm workspace may affect `pnpm -r` recursive commands. Verify that `pnpm -r lint`, `pnpm -r test`, and `pnpm -r build` still work correctly for the remaining packages after the exclusion.

#### Notes

The `pnpm.onlyBuiltDependencies` array in root `package.json` currently lists `electron`,
`zeromq`, and `sharp`. If `packages/desktop` is removed from workspace participation, `electron`
and `zeromq` entries in this list may become unnecessary. [NEEDS VALIDATION: confirm whether
`packages/inference` has any dependency on `zeromq` that would keep it needed.]

This is a Medium complexity change because it touches build infrastructure. It should be tested by
running `pnpm install --frozen-lockfile` in a clean environment before merging.

Heavier alternatives (deleting the package or moving it to a separate branch) are intentionally
out of scope here. The goal is to stop the package from adding noise to the active workflow
without losing the work.

**Priority within group:** Medium — reduces install time and mental overhead, but the product
ships and works fine without this change.
**Estimated complexity:** M — workspace configuration changes require careful testing; no code
deleted.

---

## Dependency Map

```
P4-001  ─────────────────────────┐
P4-002  → depends on P4-001      │  (write in one README pass)
P4-003  → depends on P4-001      │
                                  └─ Can all ship in one PR

P4-004  ─────────────────────────┐
                                  └─ Can ship independently; no dependency on P4-001–003

P4-005  → depends on P4-004      ─ Must come after deprecation notice is in place
```

Recommended sequencing:

1. **PR A**: P4-001 + P4-002 + P4-003 (README update — one focused PR)
2. **PR B**: P4-004 (DEPRECATED.md — trivial, can merge any time)
3. **PR C**: P4-005 (workspace exclusion — requires more care; defer if low priority)

---

## Summary Table

| ID     | Title                                            | Priority | Complexity | Dependency |
| ------ | ------------------------------------------------ | -------- | ---------- | ---------- |
| P4-001 | README quick-start for Skrebe web development    | High     | S          | None       |
| P4-002 | README monorepo structure and package overview   | High     | S          | P4-001     |
| P4-003 | README architecture overview linking to ADRs     | Medium   | S          | P4-001     |
| P4-004 | Add deprecation notice to `packages/desktop/`    | High     | S          | None       |
| P4-005 | Remove `packages/desktop/` from active workspace | Medium   | M          | P4-004     |
