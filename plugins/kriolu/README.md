# kriolu — Claude Code plugin

Cape Verdean Kriolu (ALUPEC) proofreading **learning loop** for Claude Code,
backed by the [`@papia/text-cli`](../../packages/text-cli) deterministic linter.

It works standalone in any project (the Skrebe editor, nosilha, cabo-verde-pos)
and inside the Skola content pipeline.

## Skills

| Skill              | Invoke                          | What it does                                                                                                                                                                                                                                              |
| ------------------ | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kriolu-proofread` | `/kriolu-proofread <file\|dir>` | Two-layer proofread: `papia` handles deterministic ALUPEC rules, the LLM handles the contextual layer (TMA consistency, dialect mixing, naturalness). `--fix` applies auto-fixes + minimal LLM disambiguation and records an override-detection snapshot. |
| `kriolu-audit`     | `/kriolu-audit`                 | Aggregates the correction ledger across runs/topics and **proposes** human-reviewable diffs to the proofreader's reference files. Never edits them directly.                                                                                              |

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
