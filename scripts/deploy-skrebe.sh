#!/usr/bin/env bash
set -euo pipefail

APP_NAME="skrebe"
FLY_CONFIG="packages/skrebe-web/fly.toml"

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

# Clerk publishable key must be passed as build arg (NEXT_PUBLIC_* inlined by Next.js at build time)
if [[ -z "${NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:-}" ]]; then
  echo "Error: Clerk build arg is required (inlined by Next.js at build time)."
  echo "  Export before deploying:"
  echo "    export NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_..."
  exit 1
fi

# --- Deploy ---

echo "Deploying $APP_NAME from repo root..."
fly deploy . \
  --config "$FLY_CONFIG" \
  --dockerfile packages/skrebe-web/Dockerfile \
  --build-arg "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=$NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY" \
  "$@"
