# Eval Harness

LLM regression eval for Skrebe's translation pipeline.

`pnpm -C packages/skrebe-web eval` runs the 18 golden pairs from
`packages/skrebe-web/e2e/llm-regression/golden-pairs.json` against the live
dev server, scores each pair, and persists the result here.

## Layout

```
arkhe/eval/
├── README.md
├── __fixtures__/
│   └── example-baseline.json    # Reference shape for an EvalSummary
├── <model>-baseline.json        # Per-model committed baseline
└── runs/                        # Snapshots + diff reports (gitignored)
    ├── <model>-<timestamp>.json
    └── <model>-<timestamp>.json.diff.md
```

- **Baselines** (`<model>-baseline.json`) are committed to git so regressions
  can be detected across branches and CI runs.
- **Runs** (`runs/`) are ephemeral and gitignored — they are kept locally
  for inspection but never pushed.
- **Diff reports** (`<run>.json.diff.md`) are written next to a run when a
  regression is detected; they are also gitignored.

## Schema

A run is an `EvalSummary` (defined in
`packages/skrebe-web/src/eval/types.ts`):

```ts
{
  schemaVersion: '1';
  generatedAt: string;          // ISO timestamp
  commit: string;               // short SHA
  branch: string;
  model: string;                // e.g., 'gemini-2.5-flash'
  totalPairs: number;
  passCount: number;
  failCount: number;
  pairs: PairResult[];
}
```

See `__fixtures__/example-baseline.json` for the exact shape with one
illustrative pair.

## Regression rules

A pair counts as a regression when:

- it newly fails (was passing in the baseline, now failing), **or**
- its `alupecScore` drops by **5 points or more** (the
  `ALUPEC_REGRESSION_DELTA` constant in `src/eval/baseline.ts`).

When any pair regresses, the runner exits with code `1` and writes a
markdown report next to the snapshot. CI / scripts can rely on the exit
code without parsing the JSON.

## Workflows

### First-time setup

There is no baseline yet for your target model. Run the harness, accept
the prompt to write the current run as the baseline:

```bash
pnpm -C packages/skrebe-web eval
# > No baseline for gemini-2.5-flash. Write current run as baseline? [y/N] y
```

Or do it non-interactively (CI, piped stdin):

```bash
pnpm -C packages/skrebe-web eval -- --write-baseline
```

### Routine runs

```bash
pnpm -C packages/skrebe-web eval
```

Exit code 0 → no regressions. Exit code 1 → regressions detected;
`runs/<model>-<timestamp>.json.diff.md` describes them.

### Updating the baseline

Only update the baseline when the new run is a deliberate, reviewed
improvement (e.g., a prompt change you want to lock in). The CLI requires
explicit confirmation:

```bash
pnpm -C packages/skrebe-web eval -- --update-baseline
# > Overwrite baseline for gemini-2.5-flash? (current: 16/18 pass) [y/N] y
```

In CI / piped stdin, combine with `--write-baseline` to skip the prompt:

```bash
pnpm -C packages/skrebe-web eval -- --update-baseline --write-baseline
```

## See also

- `packages/skrebe-web/README.md` — script reference
- `packages/skrebe-web/src/eval/` — implementation
- `arkhe/specs/026-eval-tm-gutter/` — spec that introduced the harness
