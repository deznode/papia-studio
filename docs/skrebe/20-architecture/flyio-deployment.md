# Fly.io Deployment - Skrebe

## Overview

Skrebe is deployed to [Fly.io](https://fly.io) as a containerized Next.js app using the standalone output mode.

- **App name:** `skrebe`
- **Primary URL:** https://papia.studio/
- **Redirect domain:** https://skrebe.app/ → 301 to papia.studio (see [ADR-0010](../../adr/0010-skrebe-app-domain-redirect.md))
- **Fly.io URL:** https://skrebe.fly.dev/
- **Region:** `iad` (Ashburn, Virginia)
- **Machines:** 1x `shared-cpu-1x` with 512MB RAM

## Cost Analysis (February 2026)

### Compute (shared-cpu-1x, 512MB RAM)

| Resource              | Rate        | Monthly (always-on) |
| --------------------- | ----------- | ------------------- |
| shared-cpu-1x         | $0.0028/hr  | ~$2.02/mo           |
| 512MB RAM             | ~$0.0035/hr | ~$2.50/mo           |
| **Total per machine** |             | **~$4.52/mo**       |

### Auto-Stop Savings

The app is configured with `auto_stop_machines = 'stop'` and `min_machines_running = 0`:

| Scenario                    | Cost                            |
| --------------------------- | ------------------------------- |
| Always running (24/7)       | ~$4.52/mo                       |
| Stopped (no traffic)        | ~$0.15/mo (rootfs storage only) |
| Light usage (few hours/day) | < $1/mo                         |

Stopped machines are charged only for rootfs storage at $0.15/GB/month.

### Networking

| Resource                 | Cost                  |
| ------------------------ | --------------------- |
| Shared IPv4              | Free                  |
| Dedicated IPv4           | $2/mo (not allocated) |
| Bandwidth egress (NA/EU) | $0.02/GB              |
| Inbound + same-region    | Free                  |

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

## Deploy Runbook

Step-by-step guide to deploy Skrebe to production after merging to `main`.

### Prerequisites

- [flyctl](https://fly.io/docs/flyctl/install/) installed and authenticated (`fly auth login`)
- Access to the `skrebe` Fly.io app
- The Clerk publishable key for production

### Steps

1. **Merge your feature branch to `main`** and pull locally:

   ```bash
   git checkout main
   git pull origin main
   ```

2. **Export the Clerk publishable key** (required as a Docker build arg — `NEXT_PUBLIC_*` vars are inlined by Next.js at build time):

   ```bash
   export NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
   ```

3. **Run the deploy script** from the monorepo root:

   ```bash
   pnpm deploy:web
   ```

   The script (`scripts/deploy-skrebe.sh`) will:
   - Verify you're at the repo root
   - Check `flyctl` is installed
   - Warn if you have uncommitted changes
   - Verify Fly.io secrets are set (`GOOGLE_GENERATIVE_AI_API_KEY`, `CLERK_SECRET_KEY`)
   - Run `fly deploy` with the Dockerfile and fly.toml

4. **Verify the deployment**:

   ```bash
   fly status -a skrebe                    # Check machine is running
   curl -s https://skrebe.fly.dev/api/health  # Health check
   fly logs -a skrebe                      # Tail logs for errors
   ```

### First-Time Secret Setup

If deploying for the first time or secrets are missing:

```bash
fly secrets set GOOGLE_GENERATIVE_AI_API_KEY=<key> -a skrebe
fly secrets set CLERK_SECRET_KEY=<key> -a skrebe
```

### Rollback

If a deploy goes wrong, redeploy the previous release:

```bash
fly releases -a skrebe                   # List recent releases
fly deploy . --config packages/skrebe-web/fly.toml \
  --dockerfile packages/skrebe-web/Dockerfile \
  --image-ref <previous-image-ref>       # Redeploy a specific image
```

Or revert the commit on `main` and redeploy with `pnpm deploy:web`.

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

| Variable                       | Purpose                                                   |
| ------------------------------ | --------------------------------------------------------- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Server-side translation via Vercel AI SDK + Google Gemini |

The app runs without this secret but translation features will be unavailable.

## Custom Domains

The app serves two custom domains, both on Namecheap, both pointing to the same Fly.io IPs:

| Domain         | Role     | Behavior                                          |
| -------------- | -------- | ------------------------------------------------- |
| `papia.studio` | Primary  | Serves the full app (Skrebe, ASR, dictionary)     |
| `skrebe.app`   | Redirect | 301 redirects to `papia.studio` (path-preserving) |

### DNS Records (both domains on Namecheap)

| Domain       | Type | Host | Value                    |
| ------------ | ---- | ---- | ------------------------ |
| papia.studio | A    | @    | `66.241.124.113`         |
| papia.studio | AAAA | @    | `2a09:8280:1::d7:6831:0` |
| skrebe.app   | A    | @    | `66.241.124.113`         |
| skrebe.app   | AAAA | @    | `2a09:8280:1::d7:6831:0` |
| skrebe.app   | A    | www  | `66.241.124.113`         |
| skrebe.app   | AAAA | www  | `2a09:8280:1::d7:6831:0` |

### TLS Certificates

Fly.io provisions Let's Encrypt certificates for all custom domains:

```bash
fly certs list -a skrebe          # List all certificates
fly certs create skrebe.app -a skrebe      # Add a new domain
fly certs create www.skrebe.app -a skrebe  # Add www variant
```

The `.app` TLD requires HTTPS (HSTS preloaded), so TLS certs must be provisioned before the domain will work.

### Redirect Implementation

The redirect is handled in the Next.js proxy (`packages/skrebe-web/src/proxy.ts`, the Next.js 16 successor to the `middleware.ts` file convention). Requests with `Host: skrebe.app` or `Host: www.skrebe.app` receive a 301 redirect to `papia.studio` with the path and query string preserved. The redirect runs before Clerk auth, so no authentication processing occurs for redirected requests.

See [ADR-0010](../../adr/0010-skrebe-app-domain-redirect.md) for the decision rationale.

## Key Files

| File                                              | Purpose                                                    |
| ------------------------------------------------- | ---------------------------------------------------------- |
| `packages/skrebe-web/fly.toml`                    | Fly.io app configuration                                   |
| `packages/skrebe-web/Dockerfile`                  | Multi-stage Docker build                                   |
| `scripts/deploy-skrebe.sh`                        | Deploy script with pre-flight checks                       |
| `packages/skrebe-web/src/app/api/health/route.ts` | Health check endpoint                                      |
| `packages/skrebe-web/src/proxy.ts`                | Domain redirect + Clerk auth (Next.js 16 proxy convention) |

## Useful Commands

```bash
fly status -a skrebe              # App status
fly machines list -a skrebe       # List machines
fly logs -a skrebe                # View logs
fly scale show -a skrebe          # Current scale config
fly secrets list -a skrebe        # List secrets
fly apps destroy skrebe --yes     # Tear down completely
```
