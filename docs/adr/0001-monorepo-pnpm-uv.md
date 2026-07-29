# ADR-0001: Hybrid pnpm + uv Monorepo

## Status

Accepted

## Context

Papia Studio contains both JavaScript/TypeScript packages (Electron app, Next.js web app, shared utilities) and Python packages (ASR inference server, training pipeline, data processing). We needed a monorepo structure that could manage both ecosystems effectively.

Options considered:

1. **Single package manager with polyglot support** (Nx, Turborepo with Python plugins)
2. **Separate repositories** for JS and Python
3. **Hybrid approach** with pnpm for JS and uv for Python

## Decision

Use a hybrid monorepo with two package managers:

- **pnpm** for JavaScript/TypeScript packages (defined in `pnpm-workspace.yaml`)
- **uv** for Python packages (defined in root `pyproject.toml` as a workspace)

Directory structure:

```
packages/
├── desktop/          # Electron app (pnpm)
├── skrebe-web/       # Next.js web app (pnpm)
├── text-core/        # Shared TS utilities (pnpm)
├── inference/        # Python ASR server (uv)
├── training/         # Python training pipeline (uv)
└── data-pipeline/    # Python data processing (uv)
```

## Consequences

### Positive

- Native tooling for each ecosystem (faster, more reliable)
- uv is significantly faster than pip/poetry for Python
- pnpm workspaces handle JS dependencies efficiently
- Each ecosystem follows its own best practices

### Negative

- Two package managers to learn and maintain
- CI/CD must handle both `pnpm install` and `uv sync`
- No unified dependency graph across ecosystems

### Neutral

- Developers working on only JS or only Python can ignore the other ecosystem
- Build scripts (`pnpm build`) wrap both where needed
