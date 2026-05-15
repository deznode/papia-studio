#!/usr/bin/env bash
set -euo pipefail

APP_NAME="skrebe"
FLY_CONFIG="packages/skrebe-web/fly.toml"
# Reads NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY from .env.production (or shell env)

# --- Pre-flight checks ---

# Must run from repo root
if [[ ! -f "pnpm-workspace.yaml" ]]; then
  echo "Error: Run this script from the monorepo root."
  exit 1
fi

# flyctl must be installed
if ! command -v fly &>/dev/null; then
  echo "Error: flyctl is not installed. Install from https://fly.io/docs/flyctl/install/"
  exit 1
fi

# Warn on uncommitted changes
if [[ -n "$(git status --porcelain 2>/dev/null)" ]]; then
  echo "Warning: You have uncommitted changes. They will be included in this deploy."
  read -rp "Continue? [y/N] " confirm
  [[ "$confirm" =~ ^[Yy]$ ]] || exit 0
fi

# Check that required secrets are set
if ! fly secrets list -a "$APP_NAME" 2>/dev/null | grep -q "GOOGLE_GENERATIVE_AI_API_KEY"; then
  echo "Warning: GOOGLE_GENERATIVE_AI_API_KEY secret is not set."
  echo "  Run: fly secrets set GOOGLE_GENERATIVE_AI_API_KEY=... -a $APP_NAME"
  read -rp "Continue anyway? [y/N] " confirm
  [[ "$confirm" =~ ^[Yy]$ ]] || exit 0
fi

if ! fly secrets list -a "$APP_NAME" 2>/dev/null | grep -q "CLERK_SECRET_KEY"; then
  echo "Warning: CLERK_SECRET_KEY secret is not set."
  echo "  Run: fly secrets set CLERK_SECRET_KEY=... -a $APP_NAME"
  read -rp "Continue anyway? [y/N] " confirm
  [[ "$confirm" =~ ^[Yy]$ ]] || exit 0
fi

# Upstash REST credentials power the rate limiter (ADR-0015). Missing them
# causes `MissingUpstashConfig` at first request and a 503 from /api/health/deep.
if ! fly secrets list -a "$APP_NAME" 2>/dev/null | grep -q "UPSTASH_REDIS_REST_URL"; then
  echo "Warning: UPSTASH_REDIS_REST_URL secret is not set."
  echo "  Run: fly secrets set UPSTASH_REDIS_REST_URL=... -a $APP_NAME"
  echo "  See RELEASING.md \"One-time per-environment setup\" for the full Upstash provisioning runbook."
  read -rp "Continue anyway? [y/N] " confirm
  [[ "$confirm" =~ ^[Yy]$ ]] || exit 0
fi

if ! fly secrets list -a "$APP_NAME" 2>/dev/null | grep -q "UPSTASH_REDIS_REST_TOKEN"; then
  echo "Warning: UPSTASH_REDIS_REST_TOKEN secret is not set."
  echo "  Run: fly secrets set UPSTASH_REDIS_REST_TOKEN=... -a $APP_NAME"
  read -rp "Continue anyway? [y/N] " confirm
  [[ "$confirm" =~ ^[Yy]$ ]] || exit 0
fi

# Clerk publishable key must be passed as build arg (NEXT_PUBLIC_* inlined by Next.js at build time)
if [[ -z "${NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:-}" ]]; then
  ENV_FILE=".env.production"
  if [[ -f "$ENV_FILE" ]]; then
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=$(sed -n 's/^NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=//p' "$ENV_FILE" | tr -d "'\"" | tr -d '[:space:]')
    export NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
    echo "Read NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY from $ENV_FILE"
  fi
fi

if [[ -z "${NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:-}" ]]; then
  echo "Error: NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY not found."
  echo "  Add it to .env.production or export it before deploying."
  exit 1
fi

# --- Deploy ---

echo "Deploying $APP_NAME from repo root..."
fly deploy . \
  --config "$FLY_CONFIG" \
  --dockerfile packages/skrebe-web/Dockerfile \
  --build-arg "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY" \
  "$@"
