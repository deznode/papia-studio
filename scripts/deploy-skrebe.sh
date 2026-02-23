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

# Check that the required secret is set
if ! fly secrets list -a "$APP_NAME" 2>/dev/null | grep -q "GOOGLE_GENERATIVE_AI_API_KEY"; then
  echo "Warning: GOOGLE_GENERATIVE_AI_API_KEY secret is not set."
  echo "  Run: fly secrets set GOOGLE_GENERATIVE_AI_API_KEY=... -a $APP_NAME"
  read -rp "Continue anyway? [y/N] " confirm
  [[ "$confirm" =~ ^[Yy]$ ]] || exit 0
fi

# Supabase public keys must be passed as build args (NEXT_PUBLIC_* are inlined at build time)
if [[ -z "${NEXT_PUBLIC_SUPABASE_URL:-}" || -z "${NEXT_PUBLIC_SUPABASE_ANON_KEY:-}" ]]; then
  echo "Error: Supabase build args are required (inlined by Next.js at build time)."
  echo "  Export before deploying:"
  echo "    export NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co"
  echo "    export NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key"
  exit 1
fi

# --- Deploy ---

echo "Deploying $APP_NAME from repo root..."
fly deploy . \
  --config "$FLY_CONFIG" \
  --dockerfile packages/skrebe-web/Dockerfile \
  --build-arg "NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL" \
  --build-arg "NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY" \
  "$@"
