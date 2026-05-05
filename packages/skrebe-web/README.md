# Skrebe Web

Local-first Markdown translation editor for English → Kriolu (ALUPEC).

## Quick Start

From repo root:

```bash
pnpm install
pnpm -C packages/skrebe-web dev
```

Opens at http://localhost:3001

## Tech Stack

- Next.js 16 (App Router)
- React 19
- TypeScript 5.7
- Tailwind CSS 4
- @papia/text-core (workspace dependency)

## Scripts

| Command     | Description                                                     |
| ----------- | --------------------------------------------------------------- |
| `dev`       | Start dev server (port 3001)                                    |
| `build`     | Production build                                                |
| `start`     | Start production server                                         |
| `lint`      | ESLint                                                          |
| `test`      | Vitest unit tests (excludes `*.eval.test.ts`)                   |
| `test:eval` | Vitest unit tests for the eval scoring module                   |
| `eval`      | Run the LLM regression eval harness against the live dev server |

## Eval Harness

`pnpm eval` runs all 18 golden pairs from `e2e/llm-regression/golden-pairs.json`
against `http://localhost:3001/api/translate`, scores each via the shared
scoring module (`src/eval/score.ts`), and writes a JSON snapshot under
`arkhe/eval/runs/`. After the run it compares against the model's baseline
and writes a markdown diff report when regressions are detected.

### Pre-flight

1. Start the dev server in another terminal: `pnpm dev`
2. Make sure `GOOGLE_GENERATIVE_AI_API_KEY` is available to it (via `.env.local`)

### Commands

```bash
# Run the harness (uses arkhe/eval/<model>-baseline.json if present)
pnpm eval

# Bootstrap a baseline non-interactively (CI / piped stdin)
pnpm eval -- --write-baseline

# Overwrite the existing baseline with the current run (asks for confirmation
# in a TTY; pair with --write-baseline to skip the prompt)
pnpm eval -- --update-baseline
pnpm eval -- --update-baseline --write-baseline
```

### Exit codes

- `0` — completed without regressions (or baseline just written)
- `1` — regressions detected, or unexpected error
- `2` — dev server unreachable on `http://localhost:3001`

### Outputs

- `arkhe/eval/<model>-baseline.json` — committed per-model baseline
- `arkhe/eval/runs/<model>-<timestamp>.json` — per-run snapshot (gitignored)
- `arkhe/eval/runs/<model>-<timestamp>.json.diff.md` — regression report (only
  written when the run regresses against the baseline)

A pair counts as a regression if it newly fails (was passing in the baseline)
or if its ALUPEC score drops by 5 points or more. See `arkhe/eval/README.md`
for the directory layout and baseline workflow.

## Related Docs

- Product overview: [/README-SKREBE.md](../../README-SKREBE.md)
- Full documentation: [/docs/skrebe/](../../docs/skrebe/)
- Shared text utilities: [/packages/text-core/](../text-core/)
