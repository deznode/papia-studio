# Skrebe Fly.io Deployment Tasks

**Spec:** 013-skrebe-flyio-deploy
**Total Tasks:** 5
**Estimated Effort:** ~3-4 hours

---

## Wave 1 (Parallel - No Dependencies)

### T-01: Configure Next.js standalone output

**Type**: task
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/next.config.ts`

#### Description

Add `output: "standalone"` to the Next.js config. This produces a self-contained build at `.next/standalone/server.js` that includes only the required node_modules.

#### Acceptance Criteria

- [x] `next.config.ts` includes `output: "standalone"`
- [x] `pnpm build:web` succeeds and produces `.next/standalone/server.js`

#### Technical Notes

Standalone mode traces dependencies automatically. The `@papia/text-core` workspace package should be included if it's imported by the app.

---

### T-02: Create health check API route

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/api/health/route.ts`

#### Description

Add a lightweight `GET /api/health` endpoint for Fly.io health checks.

#### Acceptance Criteria

- [x] `GET /api/health` returns `200` with `{ status: "ok" }`
- [x] Route is a static export (no dynamic runtime needed)

#### Technical Notes

Use `export const dynamic = 'force-static'` if possible, or keep it minimal. No auth required.

---

## Wave 2 (Depends on Wave 1)

### T-03: Create .dockerignore

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 2
**Files**: `.dockerignore`

#### Description

Create a `.dockerignore` at the repo root to minimize Docker build context. Must exclude non-web packages, secrets, and build artifacts while keeping workspace config files.

#### Acceptance Criteria

- [x] Excludes `.git/`, `node_modules/`, `.next/`, `.env*`
- [x] Excludes `packages/desktop/`, `packages/inference/`, `packages/training/`, `packages/data-pipeline/`
- [x] Keeps `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`

#### Technical Notes

Place at repo root since that's the Docker build context.

---

### T-04: Create multi-stage Dockerfile

**Type**: task
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `packages/skrebe-web/Dockerfile`

#### Description

Create a 3-stage Dockerfile (deps → builder → runner) that builds the monorepo app for production.

#### Acceptance Criteria

- [x] Uses `node:20-alpine` as base image
- [x] Stage 1 (deps): Installs pnpm, copies workspace config, runs `pnpm install --frozen-lockfile`
- [x] Stage 2 (builder): Copies text-core + skrebe-web source, builds text-core then skrebe-web
- [x] Stage 3 (runner): Copies standalone output, `.next/static`, `public/`, sets `HOSTNAME=0.0.0.0`
- [x] `docker build` succeeds with context at repo root
- [x] Final image runs `node server.js` on port 3000

#### Technical Notes

- Must `corepack enable pnpm` in deps and builder stages
- Copy only `packages/text-core/` and `packages/skrebe-web/` (not the whole monorepo)
- Set `ENV HOSTNAME "0.0.0.0"` in runner — Fly.io proxy requires this
- Set `ENV PORT 3000` and `EXPOSE 3000`

---

### T-05: Create fly.toml configuration

**Type**: task
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 2
**Files**: `packages/skrebe-web/fly.toml`

#### Description

Create the Fly.io configuration with region, scaling, and health check settings.

#### Acceptance Criteria

- [x] Primary region: `iad`
- [x] `auto_stop_machines = "stop"` (scale to zero)
- [x] `auto_start_machines = true`
- [x] `min_machines_running = 0`
- [x] HTTPS enforced (`force_https = true`)
- [x] Health check on `/api/health` with sensible intervals
- [x] `NEXT_TELEMETRY_DISABLED = "1"` in env section
- [x] Internal port 3000

#### Technical Notes

- Add `swap_size_mb = 512` for build safety
- App name will be set on first `fly launch` / `fly deploy`

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1[Wave 1 - No Dependencies]
        T-01[T-01: Standalone output]
        T-02[T-02: Health check route]
    end

    subgraph Wave2[Wave 2]
        T-03[T-03: .dockerignore]
        T-04[T-04: Dockerfile]
        T-05[T-05: fly.toml]
    end

    T-01 --> T-04
    T-04 --> T-05
```

**Legend:**

- Tasks in same subgraph can run in parallel
- Arrows show blocking dependencies
- Critical path: T-01 → T-04 → T-05

---

## Summary

| Wave      | Tasks            | Effort     | Dependencies       |
| --------- | ---------------- | ---------- | ------------------ |
| 1         | T-01, T-02       | S, S       | none               |
| 2         | T-03, T-04, T-05 | S, M, S    | T-01 → T-04 → T-05 |
| **Total** | 5                | ~3-4 hours |                    |
