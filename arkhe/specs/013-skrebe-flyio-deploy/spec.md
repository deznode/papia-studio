# Skrebe Fly.io Deployment Specification

**ID:** 013-skrebe-flyio-deploy
**Created:** 2026-02-21
**Status:** Complete

---

## Overview

Deploy the Skrebe web app (`packages/skrebe-web`) to Fly.io with standalone Next.js output, multi-stage Docker build, and scale-to-zero configuration in the `iad` region.

---

## Requirements

### FR-001: Standalone Next.js Build

**Description:** Configure Next.js to produce a standalone output for containerized deployment.
**Acceptance Criteria:**

- [ ] `next.config.ts` includes `output: "standalone"`
- [ ] `pnpm build:web` produces `.next/standalone/server.js`
- [ ] Standalone build includes the `@papia/text-core` workspace dependency

### FR-002: Multi-Stage Dockerfile

**Description:** Create a Dockerfile that builds the monorepo app in stages (deps → builder → runner) for minimal image size.
**Acceptance Criteria:**

- [ ] 3-stage Dockerfile: deps, builder, runner
- [ ] Uses `node:20-alpine` as base
- [ ] Copies `@papia/text-core` and builds it before `skrebe-web`
- [ ] Final image is under 250MB
- [ ] `.next/static` and `public/` assets are correctly copied to runner stage
- [ ] `HOSTNAME=0.0.0.0` set in runner stage

### FR-003: Fly.io Configuration

**Description:** Create `fly.toml` with appropriate region, scaling, and health check settings.
**Acceptance Criteria:**

- [ ] Primary region: `iad`
- [ ] Auto-stop machines when idle (scale to zero)
- [ ] Auto-start machines on request
- [ ] HTTPS enforced
- [ ] Health check configured on `/api/health`
- [ ] Next.js telemetry disabled

### FR-004: Health Check Endpoint

**Description:** Add a lightweight health check API route for Fly.io monitoring.
**Acceptance Criteria:**

- [ ] `GET /api/health` returns `200` with `{ status: "ok" }`
- [ ] No authentication required
- [ ] Response time under 50ms

### FR-005: Docker Ignore

**Description:** Create `.dockerignore` to exclude unnecessary files from the build context.
**Acceptance Criteria:**

- [ ] Excludes `node_modules/`, `.next/`, `.env*`, `.git/`
- [ ] Excludes non-web packages (desktop, inference, training, data-pipeline)
- [ ] Keeps workspace config files (root `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`)

### FR-006: Secret Management

**Description:** Document and configure the `GOOGLE_GENERATIVE_AI_API_KEY` as a Fly.io secret.
**Acceptance Criteria:**

- [ ] API key injected via `fly secrets set` (never baked into image)
- [ ] App starts and serves requests without the key (translation fails gracefully, app works)

---

## Constraints

### Performance

- Cold start under 5 seconds (acceptable for scale-to-zero)
- Health check response under 50ms

### Security

- No secrets baked into Docker image
- `.env*` files excluded via `.dockerignore`
- HTTPS enforced via Fly.io proxy

### Dependencies

- Google Gemini API (for `/api/translate` and `/api/suggest` routes)
- No database required (client-side IndexedDB)

### Compatibility

- Node.js 20+ runtime
- pnpm 9+ for workspace builds
