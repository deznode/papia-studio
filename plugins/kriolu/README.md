# kriolu — Claude Code plugin

Cape Verdean Kriolu (ALUPEC) proofreading **learning loop** for Claude Code,
backed by the [`@papia/text-cli`](../../packages/text-cli) deterministic linter.

It works standalone in any project (the Skrebe editor, nosilha, cabo-verde-pos)
and inside the Skola content pipeline.

## Skills

| Skill              | Invoke                          | What it does                                                                                                                                                                                                                                                                                              |
| ------------------ | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kriolu-proofread` | `/kriolu-proofread <file\|dir>` | Two-layer proofread: `papia` handles deterministic ALUPEC rules, the LLM handles the contextual layer (TMA consistency, dialect mixing, naturalness). `--fix` applies auto-fixes + minimal LLM disambiguation (gated by an independent overcorrection critic) and records an override-detection snapshot. |
| `kriolu-audit`     | `/kriolu-audit`                 | Aggregates the correction ledger across runs/topics and **proposes** human-reviewable diffs to the proofreader's reference files. Never edits them directly.                                                                                                                                              |

## Agents

| Agent                          | Used by                  | What it does                                                                                                                                                                                                                                                                            |
| ------------------------------ | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kriolu-overcorrection-critic` | `kriolu-proofread --fix` | Adversarial reviewer dispatched after the LLM _proposes_ disambiguation edits and before any is written. Runs in isolated context to escape builder bias, returning APPROVE/REJECT/DOWNGRADE per edit — hunting overcorrection toward Portuguese, dialect drift, and non-minimal edits. |

## The learning loop

```
kriolu-proofread (per run) → PostToolUse hook → <state-dir>/ledger.jsonl
   → kriolu-audit → proposed-diffs/ → human review
   → skills/kriolu-proofread/references/learned-corrections.md → next proofread run
```

The ledger producer is the bundled PostToolUse hook (`hooks/scripts/append_ledger.py`),
wired in `hooks/hooks.json`.

## Requirements

- **`papia` CLI** (`@papia/text-cli` ≥ 0.3.0, for the `--reporter kriolu` mode) on
  `PATH` or runnable via `npx`. This is the deterministic ALUPEC source of truth and
  the single owner of the report shape; the skill never falls back to pure-prompt
  reasoning over the reference files.

## Installation

### 1. Install the `papia` CLI

The plugin shells out to `papia` for deterministic ALUPEC linting — install it
first (≥ 0.3.0 for `--reporter kriolu`):

```bash
pnpm add -g @papia/text-cli
papia --version   # verify it's on PATH
```

No global install? The skill also runs it via `npx @papia/text-cli` — slower per
invocation, but zero PATH setup.

### 2. Add the marketplace and install the plugin

The plugin ships from the `papia-studio-plugins` marketplace inside this repo.
While `deznode/papia-studio` is private, add it from a local checkout:

```bash
git clone https://github.com/deznode/papia-studio.git
```

Then, in Claude Code:

```
/plugin marketplace add ./papia-studio
/plugin install kriolu@papia-studio-plugins
```

> Once the repo is public, skip the clone and add it by GitHub shorthand:
> `/plugin marketplace add deznode/papia-studio`.

### Standalone projects (outside Skola)

The plugin works in any project (Skrebe, nosilha, cabo-verde-pos). For a non-Skola
consumer, point the learning loop at a state dir and ignore it in git:

```bash
export KRIOLU_STATE_DIR="$PWD/.kriolu"   # or rely on git-root auto-detection
echo ".kriolu/" >> .gitignore
```

See [State directory](#state-directory-kriolu) below for the full resolution order.

## State directory (`.kriolu/`)

Ledger, dedup sidecar, and override snapshots live in the resolved state dir,
chosen by `lib/kriolu_state.py::resolve_state_dir` (first match wins):

1. `$KRIOLU_STATE_DIR` — explicit path (how non-git / non-Skola projects opt in)
2. nearest existing `.kriolu/` walking up
3. `<git-root>/.kriolu` (the Skola default)
4. `<target>/.kriolu` fallback

Add `.kriolu/` to the consuming project's `.gitignore`.

## Layout

```
plugins/kriolu/
├── .claude-plugin/plugin.json
├── agents/kriolu-overcorrection-critic.md   # fix-mode edit critic (dispatched by kriolu-proofread)
├── hooks/{hooks.json, scripts/append_ledger.py}
├── lib/kriolu_state.py            # shared state-dir resolver
├── skills/kriolu-proofread/       # proofreader + override detection
├── skills/kriolu-audit/           # ledger aggregation + diff proposals
└── docs/                          # vendored design docs (ADR-0013, ADR-0009, spec-040)
```

## Tests

```bash
uvx pytest plugins/kriolu/skills/kriolu-proofread/scripts/tests
uvx pytest plugins/kriolu/skills/kriolu-audit/scripts/tests
```
