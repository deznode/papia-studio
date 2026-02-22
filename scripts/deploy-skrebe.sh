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

# --- Deploy ---

echo "Deploying $APP_NAME from repo root..."
fly deploy . --config "$FLY_CONFIG" --dockerfile packages/skrebe-web/Dockerfile "$@"
