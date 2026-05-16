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

# Fetch the secrets list ONCE. Calling `fly secrets list` four times (one per
# check) produced occasional false-positive "secret not set" warnings on
# different calls within the same run — `fly` sometimes returns partial output
# under load. A single cached fetch + four greps eliminates the flakiness; if
# the API call fails entirely, we abort instead of silently warning everywhere.
SECRETS_LIST=$(fly secrets list -a "$APP_NAME" 2>&1) || {
  echo "Error: failed to fetch secrets for app '$APP_NAME':"
  echo "$SECRETS_LIST" | sed 's/^/  /'
  exit 1
}

check_secret() {
  local name="$1"
  local hint="${2:-}"
  if ! grep -q "$name" <<<"$SECRETS_LIST"; then
    echo "Warning: $name secret is not set."
    echo "  Run: fly secrets set $name=... -a $APP_NAME"
    [[ -n "$hint" ]] && echo "  $hint"
    read -rp "Continue anyway? [y/N] " confirm
    [[ "$confirm" =~ ^[Yy]$ ]] || exit 0
  fi
}

check_secret GOOGLE_GENERATIVE_AI_API_KEY
check_secret CLERK_SECRET_KEY
# Upstash REST credentials power the rate limiter (ADR-0015). Missing them
# causes `MissingUpstashConfig` at first request and a 503 from /api/health/deep.
check_secret UPSTASH_REDIS_REST_URL 'See RELEASING.md "One-time per-environment setup" for the full Upstash provisioning runbook.'
check_secret UPSTASH_REDIS_REST_TOKEN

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
