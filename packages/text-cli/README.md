# @papia/text-cli

`papia` is a Node CLI for ALUPEC orthography tooling on Cape Verdean Kriolu markdown:

- **`papia lint`** — flag ALUPEC orthography violations
- **`papia fix`** — apply auto-fixable corrections
- **`papia suggest`** — call an LLM for replacement suggestions on each violation

Pure-stateless v1 (per [ADR-0012](../../docs/adr/0012-ide-first-platform-architecture.md) Phase 1.5). Reads from `stdin` or a file path, writes to `stdout`. No filesystem-backed `.papia.json` sidecar yet — that lands with ADR-0012 P1.

## Install

### Inside this monorepo

```bash
pnpm install
pnpm -C packages/text-cli build   # produces a self-contained dist/cli.js
pnpm exec papia --version          # prints 0.1.0
```

### From a local tarball (for use in other repos — e.g. `skola-pipeline`)

The build is bundled with `tsup`, so `dist/cli.js` inlines `@papia/text-core` and `@papia/llm-core`. That means you can `pnpm pack` and install the resulting tarball anywhere — no `@papia` npm publish required.

```bash
# 1. Build the bundle and produce the tarball (run inside this repo)
pnpm -C packages/text-cli build
pnpm -C packages/text-cli pack
# → packages/text-cli/papia-text-cli-0.1.0.tgz

# 2. Install it in another project (run inside that project)
npm install -D /absolute/path/to/papia-studio/packages/text-cli/papia-text-cli-0.1.0.tgz
# or globally on your machine:
npm install -g  /absolute/path/to/papia-studio/packages/text-cli/papia-text-cli-0.1.0.tgz

# 3. Use it
npx papia --version       # local install
papia --version           # global install
```

The tarball is git-ignored (`*.tgz`), so rebuild whenever you bump or rebuild the bundle.

A public `npm` release under `@papia` will follow later under the `text-cli-v0.1.0` tag (see `RELEASING.md`).

## Commands

### `papia lint`

```bash
papia lint <file.md>           # read a file, emit diagnostics to stdout
cat draft.md | papia lint      # read stdin
papia lint --reporter json     # JSON output (one document, stable shape)
```

`pretty` (default) emits eslint-style `path:line:col severity rule message` lines, color-aware via `process.stdout.isTTY`. `json` emits `{ "diagnostics": [...], "summary": { files, errors, warnings } }`.

Exit codes: `0` clean, `1` violations present, `2` runtime error.

### `papia fix`

```bash
papia fix <file.md>            # corrected text to stdout
papia fix <file.md> --write    # rewrite the file in place
cat draft.md | papia fix       # corrected text to stdout (stdin)
```

`--write` requires a file argument; it is rejected (exit 2) when input comes from stdin. Auto-fixes are applied right-to-left so unfixed offsets stay valid; running `papia fix` twice on the same input is byte-identical.

Exit codes: `0` after a successful pass (whether or not fixes were applied), `1` when unfixable violations remain after the auto-fix pass, `2` runtime error.

### `papia suggest`

```bash
GOOGLE_GENERATIVE_AI_API_KEY=… papia suggest <file.md>
papia suggest <file.md> --reporter json
papia suggest --config ./papia.config.json <file.md>
```

Lints, then for each diagnostic asks `@papia/llm-core`'s `suggest()` for a replacement. The pretty reporter appends a dim `→ Suggestion: …` line under each diagnostic. The JSON reporter adds an optional `aiSuggestion: string` field per diagnostic.

`papia suggest` is sequential — one round-trip per diagnostic, no batching in v1. Pre-filter very large files if cost or latency is a concern.

Exit codes: `0` after a successful pass, `1` when violations remain, `2` runtime error or unresolved API key.

## Configuration

The CLI walks up from the current working directory looking for `papia.config.json`. `--config <path>` overrides the walk-up; missing file at the explicit path is exit 2. Missing config is fine for `lint` and `fix` (no API key is needed); `suggest` falls back to the provider's default env var.

```jsonc
{
  "$schema": "https://papia.studio/schema/papia.config.json",
  "version": 1,
  "aiProvider": "google",          // optional — "google" | "anthropic" | "openai"
  "aiModel": "gemini-2.5-flash",   // optional — defaults to llm-core's default
  "apiKey": { "envVar": "MY_KEY" } // optional — see precedence below
}
```

### API-key resolution precedence

`papia suggest` resolves the key in this order, stopping at the first hit:

1. `apiKey.literal` in `papia.config.json` (discouraged for committed configs)
2. `apiKey.envVar` in `papia.config.json` → `process.env[envVar]`
3. `apiKey.keychain` — **not implemented in v1**; the CLI returns a clear error pointing at the env var fallback
4. Provider default env var:
   - Google → `GOOGLE_GENERATIVE_AI_API_KEY`
   - Anthropic → `ANTHROPIC_API_KEY`
   - OpenAI → `OPENAI_API_KEY`

If none yield a value, `papia suggest` exits 2 before contacting the LLM and names the env var on stderr.

## Exit codes

| Code | Meaning |
|------|---------|
| `0` | Clean run (no violations, or `fix` succeeded) |
| `1` | Violations present (`lint`, `suggest`) or unfixable violations remain after `fix` |
| `2` | Runtime error: file not found, invalid config, unresolved API key, LLM failure, `--write` with stdin |

## Limitations (v0.1.0)

- Single file or stdin per invocation. No directories, globs, or watch mode.
- No filesystem-backed sidecar (`.papia.json`). State per invocation only.
- No glossary integration; `suggest` calls use `variant: "general"` and an empty glossary.
- No OS keychain bridging. `apiKey.keychain` parses but resolves to `undefined`.
- No batching for `suggest` — one LLM round-trip per diagnostic.

## Roadmap

See [ADR-0012 — IDE-First Platform Architecture](../../docs/adr/0012-ide-first-platform-architecture.md) for the rollout. Subsequent phases unlock filesystem-backed `.papia.json` (P1), folder/watch mode (P2), and glossary management commands (P4).
