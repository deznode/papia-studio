#!/usr/bin/env bash
# Seed fixture folder for spec 036 visual smoke (FS-mode editing chain).
# Idempotent: nukes and recreates /tmp/papia-smoke-036/ on each run.
# See: arkhe/specs/036-adr0012-phase5-workspace/smoke-evidence/README.md

set -euo pipefail

ROOT="${PAPIA_SMOKE_ROOT:-/tmp/papia-smoke-036}"

rm -rf "$ROOT"
mkdir -p "$ROOT/drafts"

cat > "$ROOT/drafts/lesson-01.md" <<'MD'
# Lison 01 — Komu nu sta?

Es e un draft di un lison di Kriolu. N'sta skrebe pa testa
file-tree drafts section + cursor preservation kandu n'troka
entre files.

## Vocabuláriu
- **bon dia** — good morning
- **obrigadu** — thank you
- **kuze** — what
MD

cat > "$ROOT/outline.md" <<'MD'
# Otlain

Project outline for the smoke test.

## Sections
1. Drafts — work in progress lessons
2. Other — root-level docs
3. Project — papia.glossary.json + papia.tm.json

This file lives at the project root, so it lands in the **Other** section.

We need enough body text to verify scroll preservation, so here is some
filler content that pushes the editor below the fold.

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod
tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim
veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea
commodo consequat.

Duis aute irure dolor in reprehenderit in voluptate velit esse cillum
dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non
proident, sunt in culpa qui officia deserunt mollit anim id est laborum.

Sed ut perspiciatis unde omnis iste natus error sit voluptatem
accusantium doloremque laudantium, totam rem aperiam, eaque ipsa quae
ab illo inventore veritatis et quasi architecto beatae vitae dicta sunt
explicabo.

Nemo enim ipsam voluptatem quia voluptas sit aspernatur aut odit aut
fugit, sed quia consequuntur magni dolores eos qui ratione voluptatem
sequi nesciunt.
MD

cat > "$ROOT/papia.glossary.json" <<'JSON'
{
  "version": "1.0",
  "entries": [
    {
      "id": "hello",
      "source": "hello",
      "targets": ["olá"],
      "policy": "must"
    },
    {
      "id": "thank-you",
      "source": "thank you",
      "targets": ["obrigadu"],
      "policy": "must"
    }
  ]
}
JSON

cat > "$ROOT/papia.tm.json" <<'JSON'
{
  "version": "1.0",
  "entries": [
    {
      "source": "Good morning",
      "target": "Bon dia"
    }
  ]
}
JSON

echo "Seeded $ROOT:"
find "$ROOT" -type f | sort
