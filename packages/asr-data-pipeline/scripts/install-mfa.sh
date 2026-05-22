#!/usr/bin/env bash
# Install Montreal Forced Aligner (MFA) 3.x for the Theme 4-lite alignment
# quality spike. Idempotent — safe to re-run; each step checks before acting.
#
# Steps (each step skipped if already done):
#   1. Verify macOS Apple Silicon
#   2. Verify Miniforge3 / conda is installed (instructs + exits if not)
#   3. Install mamba into base env (faster solver)
#   4. Create the `aligner` conda env with montreal-forced-aligner
#   5. Download portuguese_mfa acoustic + dictionary + portuguese_brazil_mfa g2p
#   6. Print verification output (mfa version, model list, phoneset)
#
# Companion runbook: docs/papia-asr/30-research/mfa-install.md
# Usage:
#   bash packages/asr-data-pipeline/scripts/install-mfa.sh
#   bash packages/asr-data-pipeline/scripts/install-mfa.sh --skip-models   # env only
#
# Note: this script does NOT auto-download Miniforge3 — curl|bash of a 100MB+
# installer is too invasive to run without consent. If conda is missing, the
# script prints the exact install command and exits 1.

set -euo pipefail

ENV_NAME="aligner"
SKIP_MODELS=0

for arg in "$@"; do
  case "$arg" in
    --skip-models) SKIP_MODELS=1 ;;
    -h|--help)
      sed -n '2,20p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown argument: $arg" >&2
      exit 2
      ;;
  esac
done

say() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
ok()  { printf '    \033[1;32mok\033[0m %s\n' "$*"; }
warn(){ printf '    \033[1;33mwarn\033[0m %s\n' "$*" >&2; }
die() { printf '\n\033[1;31merror:\033[0m %s\n' "$*" >&2; exit 1; }

# ─── 1. Platform check ────────────────────────────────────────────────
say "Checking platform"
if [[ "$(uname -s)" != "Darwin" ]]; then
  warn "Detected $(uname -s) — this script is tuned for macOS. Continue at your own risk."
fi
if [[ "$(uname -m)" != "arm64" ]]; then
  warn "Detected $(uname -m) — runbook targets Apple Silicon (arm64). x86_64 should work but is untested."
fi
ok "$(uname -s) $(uname -m)"

# ─── 2. Conda check ───────────────────────────────────────────────────
say "Checking for conda (Miniforge3)"
if ! command -v conda >/dev/null 2>&1; then
  cat >&2 <<'EOF'
error: conda not found on PATH.

This script does not auto-install Miniforge3 (too invasive). Install it
manually with the documented commands, then re-run this script:

  curl -L -O "https://github.com/conda-forge/miniforge/releases/latest/download/Miniforge3-MacOSX-arm64.sh"
  bash Miniforge3-MacOSX-arm64.sh
  source ~/.zshrc        # or restart your shell

Mambaforge is deprecated (retired 2025-01) — use Miniforge3.

Full install runbook: docs/papia-asr/30-research/mfa-install.md
EOF
  exit 1
fi
ok "conda $(conda --version | awk '{print $2}')"

# Make sure `conda activate` works inside this non-interactive shell.
# shellcheck disable=SC1091
source "$(conda info --base)/etc/profile.d/conda.sh"

# ─── 3. Mamba check ──────────────────────────────────────────────────
say "Checking for mamba (faster solver)"
if ! conda list -n base mamba 2>/dev/null | grep -q '^mamba '; then
  echo "    installing mamba into base env..."
  conda install -n base -c conda-forge -y mamba
  ok "mamba installed"
else
  ok "mamba already in base"
fi

# ─── 4. MFA env ───────────────────────────────────────────────────────
say "Checking for '$ENV_NAME' conda env"
if conda env list | awk '{print $1}' | grep -qx "$ENV_NAME"; then
  ok "env '$ENV_NAME' exists"
else
  echo "    creating env '$ENV_NAME' (this can take several minutes)..."
  mamba create -n "$ENV_NAME" -c conda-forge -y montreal-forced-aligner
  ok "env '$ENV_NAME' created"
fi

conda activate "$ENV_NAME"

if ! command -v mfa >/dev/null 2>&1; then
  die "mfa binary not on PATH after activating '$ENV_NAME'. Try: conda remove -n $ENV_NAME --all && re-run."
fi
ok "$(mfa version 2>&1 | head -1)"

# ─── 5. Models ────────────────────────────────────────────────────────
if [[ $SKIP_MODELS -eq 1 ]]; then
  say "Skipping model download (--skip-models)"
else
  say "Downloading MFA models (idempotent — skips if already cached)"

  download_if_missing() {
    local kind="$1" name="$2"
    if mfa model list "$kind" 2>/dev/null | grep -qF "'$name'"; then
      ok "$kind/$name already cached"
    else
      echo "    downloading $kind/$name..."
      mfa model download "$kind" "$name"
      # Verify the download actually cached the model — `mfa model download`
      # can return success while leaving an incomplete cache on network blips.
      if ! mfa model list "$kind" 2>/dev/null | grep -qF "'$name'"; then
        die "$kind/$name download appeared to succeed but model is not in the cache. Check network / disk space and re-run."
      fi
      ok "$kind/$name downloaded"
    fi
  }

  download_if_missing acoustic   portuguese_mfa
  download_if_missing dictionary portuguese_mfa
  download_if_missing g2p        portuguese_brazil_mfa
fi

# ─── 6. Verification ──────────────────────────────────────────────────
say "Verification"
echo "    mfa version : $(mfa version 2>&1 | head -1)"
echo "    env path    : $CONDA_PREFIX"
echo
echo "    acoustic models cached:"
mfa model list acoustic 2>/dev/null | sed 's/^/      /'
echo
echo "    dictionary models cached:"
mfa model list dictionary 2>/dev/null | sed 's/^/      /'
echo
echo "    g2p models cached:"
mfa model list g2p 2>/dev/null | sed 's/^/      /'

say "Installation complete — but you need to activate the env in YOUR shell"
echo "    conda activate $ENV_NAME"
echo

say "Next steps"
cat <<EOF
  1. Activate the env in your shell:
       conda activate $ENV_NAME

  2. Inspect the portuguese_mfa phoneset:
       mfa model inspect acoustic portuguese_mfa

  3. Audit kriolu_lexicon.dict phones against the model:
       cd $(git rev-parse --show-toplevel 2>/dev/null || echo "<repo root>")
       awk -F'\t' '\$0 !~ /^#/ && NF>=2 {for(i=2;i<=NF;i++) print \$i}' \\
         packages/asr-data-pipeline/src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \\
         | tr ' ' '\n' | grep -v '^\$' | sort -u > /tmp/kriolu_phones.txt
       # then compare against the model's phone list

  4. Once a corpus is prepared, run a fast lexicon-only validation:
       mfa validate /path/to/corpus_dir \\
         packages/asr-data-pipeline/src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \\
         --ignore_acoustics --output_directory /tmp/mfa_val --clean

  Full runbook: docs/papia-asr/30-research/mfa-install.md
EOF
