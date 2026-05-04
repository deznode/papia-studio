#!/usr/bin/env bash
#
# release-vscode-papia.sh - Automate the vscode-papia per-package release
#
# Usage: release-vscode-papia.sh <version> [--yes] [--skip-monitor] [--skip-smoke]
# Example: release-vscode-papia.sh 0.3.0
#
# This script:
#   1. Validates version format and that the release does not already exist
#   2. Bumps packages/vscode-papia/package.json version
#   3. Stamps packages/vscode-papia/CHANGELOG.md (Unreleased -> [X.Y.Z])
#   4. Confirms manual smoke test was run (interactive, unless --skip-smoke)
#   5. Commits, tags vscode-papia-vX.Y.Z, pushes the tag (triggers workflow)
#   6. Monitors release-vscode-papia.yml; reports the draft release URL
#
# The workflow creates a DRAFT GitHub release with the .vsix attached.
# After the workflow succeeds, edit the auto-generated release notes
# (drawing from the per-package CHANGELOG) and publish via the GitHub UI.
#
# Options:
#   --yes, -y        Skip interactive confirmation prompts
#   --skip-monitor   Push tag but don't wait for the workflow to complete
#   --skip-smoke     Skip the smoke-test confirmation prompt (not recommended)
#
# Prerequisites:
#   - gh CLI installed and authenticated
#   - node available (used to read/write package.json)
#   - Run from repo root
#   - packages/vscode-papia/CHANGELOG.md has populated [Unreleased] section

set -euo pipefail

# --- Output Helpers ---

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

print_error()   { echo -e "${RED}Error: $1${NC}" >&2; }
print_success() { echo -e "${GREEN}✓ $1${NC}"; }
print_warning() { echo -e "${YELLOW}$1${NC}"; }

print_banner() {
    local color="$1"
    local message="$2"
    echo -e "${color}=======================================${NC}"
    echo -e "${color}  $message${NC}"
    echo -e "${color}=======================================${NC}"
}

# --- Constants ---

PACKAGE_DIR="packages/vscode-papia"
PACKAGE_JSON="${PACKAGE_DIR}/package.json"
CHANGELOG="${PACKAGE_DIR}/CHANGELOG.md"
WORKFLOW="release-vscode-papia.yml"
TAG_PREFIX="vscode-papia-v"
SMOKE_PATH="${PACKAGE_DIR}/src/__tests__/fixtures/smoke/SMOKE.md"

# --- Validation ---

validate_version_arg() {
    if [[ -z "${1:-}" ]]; then
        print_error "Version required"
        echo "Usage: release-vscode-papia.sh <version> [--yes] [--skip-monitor] [--skip-smoke]"
        echo "Example: release-vscode-papia.sh 0.3.0"
        exit 1
    fi
}

validate_semver_format() {
    local version="$1"
    if ! [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
        print_error "Invalid version format '$version'"
        echo "Expected semantic version (e.g., 0.3.0)"
        exit 1
    fi
}

check_files_exist() {
    if [[ ! -f "$PACKAGE_JSON" || ! -f "$CHANGELOG" ]]; then
        print_error "Cannot find $PACKAGE_JSON or $CHANGELOG"
        echo "Run this script from the repo root."
        exit 1
    fi
}

check_release_files_clean() {
    if ! git diff --quiet -- "$PACKAGE_JSON" "$CHANGELOG"; then
        print_error "$PACKAGE_JSON or $CHANGELOG has uncommitted changes"
        echo "Commit or stash them first; this script needs to author them cleanly."
        exit 1
    fi
}

check_release_not_exists() {
    local tag="$1"

    echo "Checking that $tag does not already exist..."
    if git rev-parse "$tag" >/dev/null 2>&1; then
        print_error "Tag $tag already exists locally"
        echo "Delete it first with: git tag -d $tag"
        exit 1
    fi
    if gh release view "$tag" >/dev/null 2>&1; then
        print_error "Release $tag already exists on GitHub"
        echo "Delete it first with: gh release delete $tag --yes"
        exit 1
    fi
    print_success "Release does not exist"
}

# --- Mutators ---

bump_package_version() {
    local version="$1"
    local current
    current=$(node -p "require(process.cwd() + '/${PACKAGE_JSON}').version")
    if [[ "$current" == "$version" ]]; then
        print_success "package.json already at $version"
        return 0
    fi

    echo "Bumping ${PACKAGE_JSON}: ${current} -> ${version}"
    PKG="$PACKAGE_JSON" VER="$version" node -e '
        const fs = require("fs");
        const path = process.env.PKG;
        const ver = process.env.VER;
        const content = fs.readFileSync(path, "utf8");
        const updated = content.replace(/("version":\s*")[^"]+(")/, "$1" + ver + "$2");
        if (content === updated) {
            console.error("No top-level version line found in " + path);
            process.exit(1);
        }
        fs.writeFileSync(path, updated);
    '
    print_success "package.json bumped to $version"
}

stamp_changelog() {
    local version="$1"
    local today
    today=$(date +%Y-%m-%d)

    if grep -qE "^## \[$version\]" "$CHANGELOG"; then
        print_success "CHANGELOG already has [$version] entry"
        return 0
    fi

    if ! grep -qE "^## \[Unreleased\]" "$CHANGELOG"; then
        print_error "$CHANGELOG missing '## [Unreleased]' section"
        echo "Add one (with this release's notes) before re-running."
        exit 1
    fi

    echo "Stamping ${CHANGELOG}: [Unreleased] -> [$version] — $today"
    local tmp
    tmp=$(mktemp)
    # Match existing CHANGELOG style (em-dash between version and date), e.g.
    # "## [0.2.0] — 2026-05-03". Hyphen would diverge from prior entries.
    awk -v ver="$version" -v today="$today" '
        /^## \[Unreleased\][[:space:]]*$/ && !done {
            print "## [Unreleased]"
            print ""
            print "## [" ver "] — " today
            done = 1
            next
        }
        { print }
    ' "$CHANGELOG" > "$tmp"
    mv "$tmp" "$CHANGELOG"

    if ! grep -qE "^## \[$version\] — " "$CHANGELOG"; then
        print_error "CHANGELOG stamp did not apply (no [$version] heading found)"
        echo "Restore the file from git and inspect $CHANGELOG manually."
        exit 1
    fi
    print_success "CHANGELOG stamped"
}

# --- Smoke Confirmation ---

confirm_smoke_test() {
    local skip_smoke="$1"
    local auto_confirm="$2"

    if [[ "$skip_smoke" == "true" ]]; then
        print_warning "Skipping smoke-test confirmation (--skip-smoke)"
        return 0
    fi

    echo ""
    print_warning "Manual smoke test required."
    echo "Per RELEASING.md, run all three flows from:"
    echo "  $SMOKE_PATH"
    echo "  - Run A: Extension Development Host"
    echo "  - Run B: Clean .vsix install"
    echo "  - Run C: Cursor"
    echo ""

    if [[ "$auto_confirm" == "true" ]]; then
        print_warning "--yes flag set; assuming smoke test passed."
        return 0
    fi

    read -p "Did you run SMOKE.md and all three flows pass? [y/N] " -n 1 -r
    echo ""
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        print_error "Smoke test not confirmed. Aborting."
        echo "Re-run with --skip-smoke to bypass (not recommended)."
        exit 1
    fi
    print_success "Smoke test confirmed"
}

# --- Git ---

commit_release_prep() {
    local version="$1"
    local auto_confirm="$2"

    if git diff --quiet -- "$PACKAGE_JSON" "$CHANGELOG"; then
        echo "No CHANGELOG/package.json changes to commit."
        return 0
    fi

    echo ""
    echo "Files to commit:"
    git diff --stat -- "$PACKAGE_JSON" "$CHANGELOG"
    echo ""

    if [[ "$auto_confirm" == "true" ]]; then
        echo "Auto-confirming commit and push..."
    else
        read -p "Commit and push? [y/N] " -n 1 -r
        echo ""
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            print_warning "Skipping commit. Run manually before re-running this script."
            exit 0
        fi
    fi

    local branch
    branch=$(git rev-parse --abbrev-ref HEAD)

    git add "$PACKAGE_JSON" "$CHANGELOG"
    git commit -m "chore(vscode-papia): prepare release $version"
    git push origin "$branch"
    print_success "Changes committed and pushed to $branch"
}

create_and_push_tag() {
    local version="$1"
    local tag="${TAG_PREFIX}${version}"

    echo ""
    echo "Creating and pushing tag $tag (this triggers $WORKFLOW)..."
    git tag "$tag"
    git push origin "$tag"
    print_success "Tag $tag pushed"
}

wait_for_workflow() {
    local version="$1"
    local repo_url="$2"
    local tag="${TAG_PREFIX}${version}"

    echo ""
    echo "Waiting for workflow to start..."
    sleep 5

    local run_id
    run_id=$(gh run list --workflow="$WORKFLOW" --limit=1 --json databaseId -q '.[0].databaseId')

    if [[ -z "$run_id" ]]; then
        print_error "Could not find workflow run"
        exit 1
    fi

    echo "Monitoring workflow run $run_id..."
    echo "View at: $repo_url/actions/runs/$run_id"
    echo ""

    local status conclusion
    while true; do
        status=$(gh run view "$run_id" --json status -q '.status')
        if [[ "$status" == "completed" ]]; then
            conclusion=$(gh run view "$run_id" --json conclusion -q '.conclusion')
            break
        fi
        echo "  Status: $status..."
        sleep 5
    done

    echo ""
    if [[ "$conclusion" == "success" ]]; then
        print_banner "$GREEN" "Draft release $tag created!"
        echo ""
        echo "Next steps:"
        echo "  1. Edit the auto-generated release notes (replace with notes drawn from $CHANGELOG)."
        echo "  2. Publish the draft via the GitHub UI:"
        echo "     $repo_url/releases"
    else
        print_banner "$RED" "Workflow failed with: $conclusion"
        echo ""
        echo "View logs: $repo_url/actions/runs/$run_id"
        echo "The tag was pushed; delete it before retrying:"
        echo "  git push --delete origin $tag && git tag -d $tag"
        exit 1
    fi
}

# --- Main ---

main() {
    local version=""
    local auto_confirm="false"
    local skip_monitor="false"
    local skip_smoke="false"

    while [[ $# -gt 0 ]]; do
        case "$1" in
            --yes|-y)        auto_confirm="true"; shift ;;
            --skip-monitor)  skip_monitor="true"; shift ;;
            --skip-smoke)    skip_smoke="true"; shift ;;
            *)               version="$1"; shift ;;
        esac
    done

    validate_version_arg "$version"
    version="${version#v}"
    validate_semver_format "$version"

    check_files_exist
    check_release_files_clean

    local repo_url
    repo_url=$(gh repo view --json url -q '.url')

    local tag="${TAG_PREFIX}${version}"

    print_banner "$YELLOW" "Preparing vscode-papia $version"
    echo ""

    check_release_not_exists "$tag"

    # Confirm smoke BEFORE mutating files, so an abort leaves the worktree clean.
    confirm_smoke_test "$skip_smoke" "$auto_confirm"

    bump_package_version "$version"
    stamp_changelog "$version"

    commit_release_prep "$version" "$auto_confirm"
    create_and_push_tag "$version"

    if [[ "$skip_monitor" == "true" ]]; then
        echo ""
        echo "Tag pushed. Skipping monitoring."
        echo "View at: $repo_url/actions"
    else
        wait_for_workflow "$version" "$repo_url"
    fi
}

main "$@"
