# Fly.io Deployment - Skrebe

## Overview

Skrebe is deployed to [Fly.io](https://fly.io) as a containerized Next.js app using the standalone output mode.

- **App name:** `skrebe`
- **URL:** https://skrebe.fly.dev/
- **Region:** `iad` (Ashburn, Virginia)
- **Machines:** 1x `shared-cpu-1x` with 512MB RAM

## Cost Analysis (February 2026)

### Compute (shared-cpu-1x, 512MB RAM)

| Resource | Rate | Monthly (always-on) |
|----------|------|---------------------|
| shared-cpu-1x | $0.0028/hr | ~$2.02/mo |
| 512MB RAM | ~$0.0035/hr | ~$2.50/mo |
| **Total per machine** | | **~$4.52/mo** |

### Auto-Stop Savings

The app is configured with `auto_stop_machines = 'stop'` and `min_machines_running = 0`:

| Scenario | Cost |
|----------|------|
| Always running (24/7) | ~$4.52/mo |
| Stopped (no traffic) | ~$0.15/mo (rootfs storage only) |
| Light usage (few hours/day) | < $1/mo |

Stopped machines are charged only for rootfs storage at $0.15/GB/month.

### Networking

| Resource | Cost |
|----------|------|
| Shared IPv4 | Free |
| Dedicated IPv4 | $2/mo (not allocated) |
| Bandwidth egress (NA/EU) | $0.02/GB |
| Inbound + same-region | Free |

### Estimated Monthly Cost

For a low-traffic side project with auto-stop enabled: **< $1/mo**

## Infrastructure

### VM Configuration

```toml
[[vm]]
  memory = '512mb'
  cpu_kind = 'shared'
  cpus = 1
  swap_size_mb = 512
```

### Health Check

```toml
[[http_service.checks]]
  type = 'http'
  path = '/api/health'
  interval = '30s'
  grace_period = '10s'
  timeout = '5s'
```

### Machine Scaling

Currently scaled to 1 machine. Fly.io defaults to 2 for high availability but 1 is sufficient for a side project.

```bash
# Scale machines
fly scale count 1 -a skrebe        # single machine
fly scale count 2 -a skrebe        # HA (two machines)
```

## Deploy Commands

```bash
# From monorepo root:
pnpm deploy:web

# Or directly:
fly deploy . --config packages/skrebe-web/fly.toml --dockerfile packages/skrebe-web/Dockerfile

# Set required secret (enables translation via Gemini):
fly secrets set GOOGLE_GENERATIVE_AI_API_KEY=<key> -a skrebe
```

## Required Secret

| Variable | Purpose |
|----------|---------|
| `GOOGLE_GENERATIVE_AI_API_KEY` | Server-side translation via Vercel AI SDK + Google Gemini |

The app runs without this secret but translation features will be unavailable.

## Key Files

| File | Purpose |
|------|---------|
| `packages/skrebe-web/fly.toml` | Fly.io app configuration |
| `packages/skrebe-web/Dockerfile` | Multi-stage Docker build |
| `scripts/deploy-skrebe.sh` | Deploy script with pre-flight checks |
| `packages/skrebe-web/src/app/api/health/route.ts` | Health check endpoint |

## Useful Commands

```bash
fly status -a skrebe              # App status
fly machines list -a skrebe       # List machines
fly logs -a skrebe                # View logs
fly scale show -a skrebe          # Current scale config
fly secrets list -a skrebe        # List secrets
fly apps destroy skrebe --yes     # Tear down completely
```
