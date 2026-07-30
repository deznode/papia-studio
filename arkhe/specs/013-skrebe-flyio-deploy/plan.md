# Skrebe Fly.io Deployment Plan

**Spec:** 013-skrebe-flyio-deploy
**Created:** 2026-02-21
**Architecture:** Package-scoped config, monorepo build context

---

## Overview

Deploy Skrebe (Next.js 15) to Fly.io using standalone output mode, a multi-stage Docker build, and scale-to-zero configuration. Deployment files live in `packages/skrebe-web/` but the Docker build context is the monorepo root to resolve the `@papia/text-core` workspace dependency.

---

## Technical Architecture

### Build & Deploy Flow

```
monorepo root (build context)
├── package.json              ─┐
├── pnpm-workspace.yaml        │ copied in deps stage
├── pnpm-lock.yaml             │
├── packages/text-core/        │ built in builder stage
└── packages/skrebe-web/       │
    ├── Dockerfile             │ multi-stage build
    ├── fly.toml               │ Fly.io config
    └── src/app/api/health/    │ health check endpoint
                               ▼
              Docker image (~150-200MB)
              └── node server.js (standalone)
                               ▼
              Fly.io (iad region)
              ├── HTTPS termination
              ├── auto-stop on idle
              └── auto-start on request
```

### Key Files

| File                                              | Purpose                                         |
| ------------------------------------------------- | ----------------------------------------------- |
| `packages/skrebe-web/next.config.ts`              | Add `output: "standalone"`                      |
| `packages/skrebe-web/Dockerfile`                  | Multi-stage build (deps → builder → runner)     |
| `packages/skrebe-web/fly.toml`                    | Fly.io region, scaling, health checks           |
| `.dockerignore`                                   | Exclude .git, .env, non-web packages from build |
| `packages/skrebe-web/src/app/api/health/route.ts` | Health check endpoint                           |

---

## Implementation Phases

### Phase 1: Build Configuration

- Add `output: "standalone"` to next.config.ts
- Create health check API route

### Phase 2: Docker & Fly.io

- Create .dockerignore at repo root
- Create multi-stage Dockerfile
- Create fly.toml configuration

### Phase 3: Verification

- Build Docker image locally
- Document deployment commands

---

## Dependencies & Risks

### Dependencies

- Fly.io CLI (`flyctl`) installed locally
- Fly.io account with billing configured
- `GOOGLE_GENERATIVE_AI_API_KEY` for translation API routes

### Risks

| Risk                                       | Mitigation                                         |
| ------------------------------------------ | -------------------------------------------------- |
| Standalone build doesn't include text-core | Explicitly trace workspace deps in next.config.ts  |
| Cold start too slow                        | Monitor; upgrade to always-on if needed            |
| pnpm workspace resolution in Docker        | Use `--filter` flag or copy workspace config files |
