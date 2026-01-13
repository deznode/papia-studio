<!--
SYNC IMPACT REPORT
==================
Version change: 1.1.0 → 1.2.0

Modified sections:
- Title: "Papia ASR Constitution" → "Papia Studio Constitution"
- Governance: Updated project reference to "Papia Studio"
- Added suite/product framing after title

Added sections: None

Removed sections: None

Templates verified:
- .specify/templates/plan-template.md ✅ (Constitution Check section compatible)
- .specify/templates/spec-template.md ✅ (No changes needed)
- .specify/templates/tasks-template.md ✅ (No changes needed)

Follow-up TODOs: None

Prior versions:
- 1.1.0 (2026-01-09): Added Skrebe stack, UI/UX, Community-First Voice, Translation Quality Standards
- 1.0.0 (2026-01-09): Initial creation with 5 core principles
-->

# Papia Studio Constitution

**Suite:** Papia Studio — Tools for Cape Verdean Kriolu language preservation

**Modules:**
- **Papia ASR** — "Speak Kriolu. Get text." (Offline speech recognition)
- **Skrebe** — "Write Kriolu." (English → Kriolu Markdown translation editor)

---

## Core Principles

### I. Prototype-First Development

Working software takes precedence over comprehensive upfront planning:

- Rapid iteration to validate ideas before investing in test coverage
- Tests SHOULD be added after initial functionality proves viable
- Refactoring is encouraged once patterns stabilize
- A working MVP is more valuable than a perfectly architected skeleton

**Rationale**: For a research-heavy project targeting an underserved language (Cape Verdean Kriolu),
quick feedback loops are essential to validate linguistic assumptions and model behavior.

### II. Monorepo Discipline

Package boundaries MUST be respected to maintain codebase health:

- All packages live in `packages/` managed by pnpm workspaces (JS/TS) and uv workspace (Python)
- Shared dependencies MUST be defined at root level (`package.json`, `pyproject.toml`)
- Cross-package imports MUST use published interfaces only (no reaching into `src/` internals)
- Circular dependencies between packages are forbidden
- Each package MUST have a clear, singular purpose

**Rationale**: The hybrid JS/Python architecture requires strict boundaries to prevent coupling
that would make the codebase unmaintainable as it grows.

### III. Technology Stack Lock

The following stack is locked for this project:

| Layer | Technology | Version/Config |
|-------|------------|----------------|
| Python | Python | 3.11+ |
| Python Linting | Ruff | rules: E, F, I, UP, B, SIM; line-length: 100 |
| Python Types | mypy | strict mode |
| JS/TS | TypeScript | strict mode |
| JS Linting | ESLint | project config |
| JS Package Manager | pnpm | 9.0.0+ |
| Python Package Manager | uv | latest |
| Desktop | Electron + React 19 | Vite, Tailwind CSS 4 |
| Web | Next.js | latest stable |
| IPC | ZeroMQ | TCP port 5555 |
| ML Inference | mlx-whisper (macOS) / faster-whisper (other) | - |
| Web Framework | Next.js | latest stable |
| Editor | CodeMirror 6 | - |
| Local Storage | Dexie (IndexedDB) | - |
| Design Tokens | Tailwind CSS 4 | oklch() color system |
| Typography | Inter + JetBrains Mono | system fallbacks |

Adding new major dependencies MUST be justified in the PR description.

**Rationale**: Consistency across the codebase reduces cognitive load and prevents
dependency sprawl that plagues many ML projects.

### IV. Local-First & Privacy

All user-facing features MUST respect privacy by design:

- Inference MUST run locally on the user's device
- User audio and transcriptions MUST NOT leave the device
- No cloud API calls for core functionality
- Offline-capable is the default expectation

**Rationale**: Language preservation tools should empower communities, not extract their data.
Cape Verdean diaspora users may have limited connectivity and strong privacy expectations.

### V. Simplicity & Pragmatism

Complexity MUST be justified:

- YAGNI: Do not build for hypothetical future requirements
- Prefer a working solution over an elegant abstraction
- Three similar lines of code are better than a premature abstraction
- Document decisions (ADRs, comments) when non-obvious choices are made
- Delete unused code rather than commenting it out

**Rationale**: ML projects tend toward accidental complexity. Active resistance is required.

### VI. UI/UX Design Philosophy

All user-facing interfaces MUST follow the **Obsidian Light + Linear** design philosophy:

- **Content-first**: UI fades into background; text is the hero
- **Keyboard-native**: Every action MUST be accessible via keyboard shortcuts
- **Minimal chrome**: Reduce visual noise with fewer borders, subtle shadows
- **Density control**: Establish hierarchy through spacing, not decoration
- **Cohesive transitions**: Smooth, purposeful animations (150-300ms)
- **Color system**: Use `oklch()` tokens for perceptual uniformity with light/dark mode support

Design decisions MUST prioritize distraction-free workflows over feature discoverability.

**Rationale**: Translation and transcription require sustained focus. Visual clutter and mouse-dependent
interactions break concentration and slow professional users.

### VII. Community-First Voice

All user-facing copy MUST use community-friendly language:

- Use short, warm verbs: Talk, Write, Fix, Share
- AVOID enterprise terminology in UI: "compliance", "workflow", "governance", "submit"
- Reassure local ownership: "Your text stays yours"
- Use "we" language sparingly and only for collective improvement: "Help us improve"
- Button labels MUST feel inviting: "Make a draft" (not "Translate"), "Check my Kriolu" (not "Run validation")

Error messages SHOULD guide without blame. Empty states SHOULD encourage without pressure.

**Rationale**: Language preservation tools should feel like community resources, not corporate software.
Cape Verdean diaspora users deserve interfaces that respect their language and agency.

### VIII. Translation Quality Standards

All Kriolu translation workflows MUST enforce quality guardrails:

- **ALUPEC linting**: Kriolu text MUST pass orthography validation before export
- **Glossary enforcement**: Consistent terminology via must-use/should-use/avoid term lists
- **AST-safe editing**: Markdown operations MUST NOT break formatting (operate on parsed AST)
- **Integrity checks**: Numbers, links, and named entities MUST be preserved across translation
- **Segment approvals**: Approved translations become reusable translation memory entries

Quality checks SHOULD surface as inline highlights, not blocking dialogs. Users MUST be able to
override warnings with explicit acknowledgment.

**Rationale**: Quality translation at scale requires automated guardrails. Human review catches meaning;
machines catch consistency. The combination produces professional-grade output.

## Development Workflow

Standard commands for all contributors:

```bash
# Install dependencies
pnpm install && uv sync

# Development
pnpm dev          # Electron app
pnpm dev:web      # Skrebe web app (port 3001)

# Build
pnpm build        # Production Electron
pnpm build:web    # Production Skrebe
pnpm build:core   # Shared text-core package (run before dependent packages)

# Quality
pnpm lint         # ESLint + Ruff
pnpm test         # pytest

# Standalone Python server
cd packages/inference && uv run python -m src.server --port 5555
```

All commands MUST pass before merging to main.

## Quality Gates

Before any PR can be merged:

1. `pnpm lint` MUST pass (zero errors)
2. `pnpm build` MUST succeed
3. `pnpm test` MUST pass (if tests exist for changed code)
4. PR description MUST explain the change and any new dependencies

Manual review is required for:
- Changes to constitution or governance
- New package additions
- Major dependency updates

## Governance

This constitution defines non-negotiable standards for the Papia Studio project:

- **Amendments**: Changes to this document require a PR with clear rationale, impact assessment,
  and must update the version number following semantic versioning
- **Versioning**:
  - MAJOR: Principle removal or incompatible redefinition
  - MINOR: New principle or significant expansion
  - PATCH: Clarifications, typo fixes, non-semantic changes
- **Compliance**: All PRs should be reviewed against these principles; violations require
  explicit justification in the Complexity Tracking section of the plan

For day-to-day development guidance, see `CLAUDE.md` at the repository root.

**Version**: 1.2.0 | **Ratified**: 2026-01-09 | **Last Amended**: 2026-01-10
