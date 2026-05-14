#!/usr/bin/env bash
#
# release-audit.sh — Pre-release drift detector for publishable packages.
#
# Reports per-package state:
#   - local version in packages/<name>/package.json
#   - published version (npm registry or GitHub Releases, depending on package)
#   - whether the matching git tag exists
#   - source commits touching the package since the last tag/version-bump
#
# Exit code: 0 if every package is clean, 1 if any drift is detected.
#
# Read-only. Safe to run any time. Designed to be the first thing run before
# starting a release session.

set -euo pipefail

# --- Configuration ---

# Packages to audit. Format: <pkg-dir>:<release-channel>
#   npm        → audit against npmjs.org registry
#   gh-release → audit against GitHub Releases (for sideload artifacts)
PACKAGES=(
    "text-cli:npm"
    "cspell-kea:npm"
    "vscode-papia:gh-release"
)

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

# --- Output helpers ---

if [[ -t 1 ]]; then
    GREEN='\033[0;32m'
    RED='\033[0;31m'
    YELLOW='\033[1;33m'
    DIM='\033[2m'
    BOLD='\033[1m'
    NC='\033[0m'
else
    GREEN='' RED='' YELLOW='' DIM='' BOLD='' NC=''
fi

ok()   { printf "  ${GREEN}✓${NC} %s\n" "$1"; }
warn() { printf "  ${YELLOW}!${NC} %s\n" "$1"; }
bad()  { printf "  ${RED}✗${NC} %s\n" "$1"; }
dim()  { printf "  ${DIM}%s${NC}\n" "$1"; }

# --- Per-package helpers ---

get_local_version() {
    local pkg_dir="$1"
    node -p "require('${REPO_ROOT}/packages/${pkg_dir}/package.json').version"
}

get_npm_name() {
    local pkg_dir="$1"
    node -p "require('${REPO_ROOT}/packages/${pkg_dir}/package.json').name"
}

get_npm_version() {
    local pkg_name="$1"
    npm view "$pkg_name" version 2>/dev/null | tail -n1 || echo ""
}

get_gh_release_state() {
    # Echoes: "published" | "draft" | "missing"
    local tag="$1"
    local result
    result=$(gh release view "$tag" --json isDraft -q '.isDraft' 2>/dev/null || echo "MISSING")
    case "$result" in
        true)  echo "draft" ;;
        false) echo "published" ;;
        *)     echo "missing" ;;
    esac
}

tag_exists() {
    local tag="$1"
    git -C "$REPO_ROOT" rev-parse "$tag" >/dev/null 2>&1
}

# Resolve the ref to diff drift from. Prefer the tag matching the local version;
# fall back to the most recent commit that set version to the current value.
resolve_drift_ref() {
    local pkg_dir="$1" local_version="$2" tag="$3"
    if tag_exists "$tag"; then
        echo "$tag"
        return
    fi
    # Search for the commit that introduced the current version string. Walk
    # history newest-first and take the first commit whose diff contains the
    # version line addition.
    git -C "$REPO_ROOT" log --format='%H' -S "\"version\": \"${local_version}\"" \
        -- "packages/${pkg_dir}/package.json" 2>/dev/null | head -n1
}

# Print commits touching the package since the reference (excluding the ref itself).
list_drift_commits() {
    local pkg_dir="$1" ref="$2"
    git -C "$REPO_ROOT" log "${ref}..HEAD" --oneline -- "packages/${pkg_dir}/" 2>/dev/null
}

# --- Main audit loop ---

audit_npm_package() {
    local pkg_dir="$1"
    local pkg_name local_ver npm_ver tag drift_ref drift_commits drift_count
    local pkg_clean=true

    pkg_name=$(get_npm_name "$pkg_dir")
    local_ver=$(get_local_version "$pkg_dir")
    npm_ver=$(get_npm_version "$pkg_name")
    tag="${pkg_dir}-v${local_ver}"

    printf "${BOLD}%s${NC} ${DIM}(npm)${NC}\n" "$pkg_name"
    printf "  local:     %s\n" "$local_ver"
    if [[ -z "$npm_ver" ]]; then
        bad "npm:       (not on registry — first publish pending?)"
        pkg_clean=false
    elif [[ "$npm_ver" == "$local_ver" ]]; then
        ok "npm:       $npm_ver in sync"
    else
        warn "npm:       $npm_ver (behind local — publish pending)"
        pkg_clean=false
    fi

    if tag_exists "$tag"; then
        ok "tag:       $tag exists"
    else
        bad "tag:       $tag MISSING"
        pkg_clean=false
    fi

    drift_ref=$(resolve_drift_ref "$pkg_dir" "$local_ver" "$tag")
    if [[ -z "$drift_ref" ]]; then
        dim "drift:     (cannot resolve reference — skipping drift check)"
    else
        drift_commits=$(list_drift_commits "$pkg_dir" "$drift_ref" || true)
        drift_count=$([[ -z "$drift_commits" ]] && echo 0 || echo "$drift_commits" | wc -l | tr -d ' ')
        if [[ "$drift_count" -eq 0 ]]; then
            ok "drift:     no source changes since $(git -C "$REPO_ROOT" describe --tags --always "$drift_ref")"
        else
            bad "drift:     $drift_count commit(s) since $(git -C "$REPO_ROOT" describe --tags --always "$drift_ref") — needs publish"
            echo "$drift_commits" | sed "s/^/             /"
            pkg_clean=false
        fi
    fi

    echo ""
    if $pkg_clean; then return 0; else return 1; fi
}

audit_gh_release_package() {
    local pkg_dir="$1"
    local local_ver tag state drift_ref drift_commits drift_count
    local pkg_clean=true

    local_ver=$(get_local_version "$pkg_dir")
    tag="${pkg_dir}-v${local_ver}"

    printf "${BOLD}%s${NC} ${DIM}(GitHub Release — sideload artifact, not on npm)${NC}\n" "$pkg_dir"
    printf "  local:     %s\n" "$local_ver"

    state=$(get_gh_release_state "$tag")
    case "$state" in
        published) ok "release:   $tag published" ;;
        draft)     warn "release:   $tag exists but DRAFT (needs human publish)" ; pkg_clean=false ;;
        missing)   bad "release:   $tag missing on GitHub" ; pkg_clean=false ;;
    esac

    if tag_exists "$tag"; then
        ok "tag:       $tag exists"
    else
        bad "tag:       $tag MISSING"
        pkg_clean=false
    fi

    drift_ref=$(resolve_drift_ref "$pkg_dir" "$local_ver" "$tag")
    if [[ -z "$drift_ref" ]]; then
        dim "drift:     (cannot resolve reference — skipping drift check)"
    else
        drift_commits=$(list_drift_commits "$pkg_dir" "$drift_ref" || true)
        drift_count=$([[ -z "$drift_commits" ]] && echo 0 || echo "$drift_commits" | wc -l | tr -d ' ')
        if [[ "$drift_count" -eq 0 ]]; then
            ok "drift:     no source changes since $(git -C "$REPO_ROOT" describe --tags --always "$drift_ref")"
        else
            bad "drift:     $drift_count commit(s) since $(git -C "$REPO_ROOT" describe --tags --always "$drift_ref") — needs publish"
            echo "$drift_commits" | sed "s/^/             /"
            pkg_clean=false
        fi
    fi

    echo ""
    if $pkg_clean; then return 0; else return 1; fi
}

main() {
    local failed=0
    printf "${BOLD}Release audit${NC} ${DIM}— $(date +%Y-%m-%d) — branch $(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD)${NC}\n\n"

    for entry in "${PACKAGES[@]}"; do
        local pkg_dir="${entry%%:*}"
        local channel="${entry##*:}"
        case "$channel" in
            npm)        audit_npm_package "$pkg_dir" || failed=1 ;;
            gh-release) audit_gh_release_package "$pkg_dir" || failed=1 ;;
            *)          echo "unknown channel '$channel' for '$pkg_dir'" >&2; failed=1 ;;
        esac
    done

    if [[ "$failed" -eq 0 ]]; then
        printf "${GREEN}${BOLD}All clean.${NC} No drift detected.\n"
        exit 0
    else
        printf "${RED}${BOLD}Drift detected.${NC} Resolve the items marked above before releasing.\n"
        exit 1
    fi
}

main "$@"
