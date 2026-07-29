# ADR-0012 Phase 2 (P0): VS Code Extension Implementation Plan

**Spec:** 031-adr0012-phase2-vscode  
**Status:** In Progress  
**Created:** 2026-05-01  
**Architecture Approved:** 2026-05-02 — Option A (Modular Adapters)

---

## Budget

**Headline (ADR):** 10–15h (engine fixes only)  
**Realistic (with LLM-backed suggest + workspace lint):** 23–32h

Breakdown:

- 2h: Extension scaffold (`packages/vscode-papia` manifest, esbuild config, activation)
- 4–6h: ALUPECLinter → DiagnosticCollection adapter + code actions (engine fixes)
- 6–8h: `@papia/llm-core` extraction from skrebe-web `api/translate` + provider adapter
- 4–6h: `suggest` command wiring + status bar + command palette
- 3–4h: Workspace lint command (FR-7) — file discovery, parallel processing, progress UI, cancellation
- 2–3h: Vitest test suite + manual Extension Development Host smoke
- 2–3h: `.vsix` build script + GitHub Release workflow + sideload README

---

## Architecture: Option A (Modular Adapters)

### Package Structure

```
packages/vscode-papia/
├── package.json              # Extension manifest + contributes
├── tsconfig.json             # Strict mode + noUncheckedIndexedAccess
├── esbuild.config.mjs        # Bundler config
├── README.md                 # Sideload installation instructions
├── .vscodeignore             # Files excluded from .vsix
├── src/
│   ├── extension.ts          # activate() / deactivate() — registers everything
│   ├── adapters/
│   │   ├── diagnostic-adapter.ts     # Annotation[] → vscode.Diagnostic[]
│   │   ├── code-action-provider.ts   # CodeActionProvider impl
│   │   └── markdown-parser.ts        # micromark wrapper; lint-region extraction
│   ├── commands/
│   │   ├── lint-active.ts            # FR-1: lint current editor
│   │   ├── lint-workspace.ts         # FR-7: workspace-wide lint with progress
│   │   ├── fix-all.ts                # FR-2 engine path: applyFix loop
│   │   ├── suggest.ts                # FR-2 LLM path: calls llm-core
│   │   ├── select-dialect.ts         # FR-4: quickPick of dialects
│   │   └── open-config.ts            # FR-4: open or scaffold papia.config.json
│   ├── ui/
│   │   └── status-bar.ts             # FR-3: status bar item + click handler
│   ├── config/
│   │   └── loader.ts                 # FR-5: discover + parse papia.config.json
│   ├── utils/
│   │   ├── debounce.ts               # 300ms debounce for FR-1
│   │   ├── concurrency.ts            # p-limit-style queue for FR-7
│   │   └── logger.ts                 # OutputChannel wrapper
│   └── __tests__/
│       ├── diagnostic-adapter.test.ts
│       ├── code-action-provider.test.ts
│       ├── markdown-parser.test.ts
│       ├── lint-workspace.test.ts
│       ├── config-loader.test.ts
│       └── fixtures/
│           ├── sample.md
│           └── sample.papia.config.json
└── dist/                              # esbuild output (gitignored)
    └── extension.js
```

### Module Responsibilities

| Module                       | Responsibility                                                                            | Key Dependencies            |
| ---------------------------- | ----------------------------------------------------------------------------------------- | --------------------------- |
| `extension.ts`               | Lifecycle: activate, register all commands/providers, dispose                             | All adapters/commands       |
| `diagnostic-adapter.ts`      | Convert `Annotation[]` (text-core) to `vscode.Diagnostic[]`; map char offsets to line/col | text-core annotations       |
| `code-action-provider.ts`    | Provide quick-fix actions per diagnostic; route to engine fix or LLM suggest              | adapters, commands/suggest  |
| `markdown-parser.ts`         | Extract lintable regions; preserve code blocks, frontmatter; map char offset ↔ line/col   | micromark                   |
| `commands/lint-active.ts`    | Lint current editor with debounce; populate DiagnosticCollection                          | adapters, utils/debounce    |
| `commands/lint-workspace.ts` | Find all .md/.mdx in workspace; parallel lint with progress + cancel                      | adapters, utils/concurrency |
| `commands/fix-all.ts`        | Iterate diagnostics, apply engine fixes via WorkspaceEdit                                 | adapters                    |
| `commands/suggest.ts`        | Call llm-core suggest; surface as code actions                                            | llm-core                    |
| `commands/select-dialect.ts` | Show quickPick; persist to workspace state                                                | config                      |
| `commands/open-config.ts`    | Open existing papia.config.json or scaffold default                                       | config                      |
| `ui/status-bar.ts`           | StatusBarItem: "{count} alerts · {dialect} · {config-source}"                             | text-core annotations       |
| `config/loader.ts`           | Discover papia.config.json (workspace root → setting → defaults)                          | text-core/config            |

### Data Flow: Diagnostic Pipeline (FR-1)

```
TextDocument.onDidChange
    ↓
debounce(300ms)
    ↓
markdown-parser.extractLintableRegions(text)
    ↓ Region[] (with offset map)
ALUPECLinter.lint(region.text, { dialect, glossary })
    ↓ Annotation[]
diagnostic-adapter.toLinterDiagnostics(annotations, offsetMap)
    ↓ vscode.Diagnostic[]
DiagnosticCollection.set(uri, diagnostics)
    ↓
status-bar.update(count)
```

### Data Flow: Suggest Action (FR-2 LLM)

```
User clicks lightbulb on diagnostic
    ↓
code-action-provider.provideCodeActions(...)
    ↓
{
  engineFixes: applyFix() result as TextEdit (sync, instant),
  llmSuggest: { title: "Suggest...", command: alupec.suggest }
}
    ↓
User picks "Suggest..."
    ↓
commands/suggest.ts:
  config = config/loader.load()
  apiKey = resolveApiKey(config)
  suggestions = await llm-core.suggest({ word, context, glossary, dialect })
    ↓
QuickPick of suggestions; user picks → TextEdit applied
```

### Data Flow: Workspace Lint (FR-7)

```
User runs "alupec.lintWorkspace"
    ↓
vscode.workspace.findFiles("**/*.{md,mdx}", "**/{node_modules,.git,dist,build}/**")
    ↓ Uri[]
withProgress({ location: Notification, cancellable: true }):
  concurrency.runQueue(uris, concurrency=4, async (uri, token) => {
    if (token.cancelled) return
    text = await readFile(uri)
    diagnostics = lint(text)
    DiagnosticCollection.set(uri, diagnostics)
    progress.report({ message: `Linted ${i}/${total}`, increment: 100/total })
  })
```

### Cancellation Strategy

- `lint-workspace` accepts `vscode.CancellationToken`
- `concurrency.ts` queue checks token between each task
- LLM calls accept AbortSignal (when supported by SDK)
- Dispose patterns: every registered listener pushed to `context.subscriptions`

---

## New Package: @papia/llm-core

### Package Structure

```
packages/llm-core/
├── package.json              # @papia/llm-core
├── tsconfig.json
├── src/
│   ├── index.ts              # Public exports
│   ├── types.ts              # SuggestRequest, SuggestResponse, GlossaryContext
│   ├── prompts/
│   │   ├── translate-prompt.ts       # MOVED from skrebe-web/lib/prompts
│   │   ├── suggest-prompt.ts         # MOVED
│   │   ├── glossary-formatter.ts     # MOVED
│   │   ├── examples.ts               # MOVED
│   │   └── index.ts
│   ├── providers/
│   │   ├── gemini.ts                 # Google Gemini via @google/generative-ai SDK
│   │   └── types.ts                  # LLMProvider interface
│   ├── suggest.ts                    # Public suggest() function
│   └── __tests__/
│       ├── prompts.test.ts
│       ├── suggest.test.ts
│       └── fixtures/
└── dist/
```

### Public API

```typescript
// packages/llm-core/src/index.ts

export { suggest } from "./suggest.js";
export type { SuggestOptions, SuggestionResult } from "./types.js";

export {
  buildTranslateSystemPrompt,
  buildTranslateUserPrompt,
  buildSuggestSystemPrompt,
  buildSuggestUserPrompt,
  formatGlossary,
  formatUserWords,
} from "./prompts/index.js";

export type { GlossaryContext, UserWordContext } from "./types.js";
```

### suggest() Signature

```typescript
export async function suggest(opts: SuggestOptions): Promise<SuggestionResult[]> {
  // opts:
  //   text: string              — word or phrase to suggest replacements for
  //   sourceLanguage: "en"      — currently fixed
  //   targetLanguage: "kv"      — currently fixed
  //   variant: DialectPreference — "general" | "sotavento" | "barlavento" (from @papia/text-core)
  //   glossary: GlossaryContext[]
  //   userWords?: string[]      — entries to avoid touching
  //   apiKey: string            — resolved upstream
  //   model?: string            — default "gemini-2.5-flash"
  //   signal?: AbortSignal      — cancellation

  const provider = createGeminiProvider(opts.apiKey);
  const system = buildSuggestSystemPrompt(opts.variant);
  const user = buildSuggestUserPrompt({ ... });

  const result = await provider.generate(system, user, opts.signal);
  return parseSuggestions(result);
}
```

### Skrebe-web Migration

**Skrebe-web `api/translate/route.ts` and `api/suggest/route.ts` will:**

- Import builders from `@papia/llm-core` instead of inline `lib/prompts/`
- Continue using Vercel AI SDK (`generateText`) for streaming + provider abstraction
- Keep all current behavior (BYOK, Clerk gate, rate limit, local-mode bypass)

**Files to delete from skrebe-web after migration:**

- `packages/skrebe-web/src/lib/prompts/translate-prompt.ts`
- `packages/skrebe-web/src/lib/prompts/suggest-prompt.ts`
- `packages/skrebe-web/src/lib/prompts/glossary-formatter.ts`
- `packages/skrebe-web/src/lib/prompts/examples.ts`
- `packages/skrebe-web/src/lib/prompts/types.ts`

**Files to create:**

- `packages/skrebe-web/src/lib/prompts/index.ts` (re-exports from `@papia/llm-core`)

This ensures skrebe-web tests continue to pass without API churn.

---

## Build & Distribution

### esbuild Config

```javascript
// packages/vscode-papia/esbuild.config.mjs
import esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/extension.ts"],
  outfile: "dist/extension.js",
  bundle: true,
  platform: "node",
  target: "node18", // VS Code 1.85 ships Node 18.15; bump to node20 only when engines.vscode is bumped to ^1.89.0
  format: "cjs", // VS Code requires CommonJS
  external: ["vscode"], // Provided by host
  minify: process.env.NODE_ENV === "production",
  sourcemap: process.env.NODE_ENV !== "production",
});
```

### Manifest (package.json)

```json
{
  "name": "vscode-papia",
  "displayName": "ALUPEC for Cape Verdean Kriolu",
  "version": "0.1.0",
  "publisher": "joaquimscosta",
  "engines": { "vscode": "^1.85.0" },
  "main": "./dist/extension.js",
  "activationEvents": ["onLanguage:markdown", "onLanguage:mdx"],
  "contributes": {
    "commands": [
      { "command": "alupec.lint", "title": "ALUPEC: Lint Active File" },
      { "command": "alupec.lintWorkspace", "title": "ALUPEC: Lint Workspace" },
      { "command": "alupec.fix", "title": "ALUPEC: Fix All in Active File" },
      { "command": "alupec.suggest", "title": "ALUPEC: Suggest Replacement" },
      { "command": "alupec.selectDialect", "title": "ALUPEC: Select Dialect" },
      {
        "command": "alupec.openConfig",
        "title": "ALUPEC: Open papia.config.json"
      }
    ],
    "configuration": {
      "title": "ALUPEC",
      "properties": {
        "alupec.configPath": {
          "type": "string",
          "description": "Custom path to papia.config.json (overrides workspace root auto-discover)"
        },
        "alupec.debounceMs": {
          "type": "number",
          "default": 300,
          "minimum": 100
        },
        "alupec.treatWarningsAsErrors": { "type": "boolean", "default": false },
        "alupec.enableLLMSuggest": { "type": "boolean", "default": true },
        "alupec.dialect": {
          "type": "string",
          "default": "general",
          "enum": ["general", "sotavento", "barlavento"],
          "description": "Fallback dialect (matches DialectPreference in @papia/text-core)"
        },
        "alupec.lintWorkspaceConcurrency": {
          "type": "number",
          "default": 4,
          "minimum": 1,
          "maximum": 16
        }
      }
    }
  },
  "dependencies": {
    "@papia/text-core": "workspace:*",
    "@papia/llm-core": "workspace:*",
    "micromark": "^4.0.0"
  },
  "devDependencies": {
    "@types/vscode": "^1.85.0",
    "@vscode/vsce": "^3.0.0",
    "esbuild": "^0.20.0",
    "typescript": "^5.7.2",
    "vitest": "^4.1.5"
  }
}
```

### GitHub Releases Workflow

```yaml
# .github/workflows/release-vscode-papia.yml
name: Release vscode-papia

on:
  push:
    tags: ["vscode-papia-v*"]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm -C packages/text-core build
      - run: pnpm -C packages/llm-core build
      - run: pnpm -C packages/vscode-papia build
      - run: pnpm -C packages/vscode-papia exec vsce package --out vscode-papia.vsix
      - uses: softprops/action-gh-release@v2
        with:
          files: packages/vscode-papia/vscode-papia.vsix
          draft: true
          generate_release_notes: true
```

---

## Testing Strategy

### Unit Tests (Vitest)

Each adapter and command module has a test file. VS Code API is mocked via a thin `vscode.mock.ts` (mock objects for `Diagnostic`, `Range`, `WorkspaceEdit`, `DiagnosticCollection`).

**Test coverage targets:**

- `diagnostic-adapter.ts`: 100% — pure transform
- `markdown-parser.ts`: ≥90% — region extraction across .md, .mdx, frontmatter, code blocks
- `lint-workspace.ts`: ≥80% — concurrency + cancellation paths
- `code-action-provider.ts`: ≥80% — engine vs LLM routing
- `config/loader.ts`: 100% — auto-discover, override, fallback

### Manual Smoke (Extension Development Host)

Process:

1. `pnpm -C packages/vscode-papia build`
2. `code --extensionDevelopmentPath=$PWD/packages/vscode-papia` (or F5 from VS Code)
3. Open `packages/vscode-papia/src/__tests__/fixtures/sample.md`
4. Verify squiggles appear within 300ms of typing
5. Hover squiggle; verify lightbulb; verify both engine fix + LLM suggest options
6. Run "ALUPEC: Lint Workspace" on a 10-file folder; verify Problems panel populates
7. Cancel mid-run; verify cleanup
8. Toggle `alupec.enableLLMSuggest = false`; verify suggest disappears

---

## Phased Delivery (Waves)

| Wave   | Focus                        | Deliverables                                                                          | Duration |
| ------ | ---------------------------- | ------------------------------------------------------------------------------------- | -------- |
| Wave 1 | Foundation                   | `@papia/llm-core` package extracted; skrebe-web migrated to consume it; tests passing | 6–8h     |
| Wave 2 | Extension scaffold + linting | `vscode-papia` package; activation; diagnostic-adapter; markdown-parser; lint-active  | 6–8h     |
| Wave 3 | Code actions + commands      | code-action-provider (engine + LLM); fix-all; suggest; select-dialect; open-config    | 5–7h     |
| Wave 4 | Workspace lint + UI          | lint-workspace (concurrency, progress, cancel); status-bar; commands wiring           | 4–6h     |
| Wave 5 | Distribution + smoke         | esbuild build; .vsix package; GitHub Release workflow; manual smoke; README           | 2–3h     |

**Wave checkpoints:** After each wave, run Vitest + manual smoke before merging the next wave's changes.

---

## Risks and Mitigations

| Risk                                                     | Impact | Mitigation                                                                                                                             |
| -------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `@papia/llm-core` extraction breaks skrebe-web tests     | High   | Keep prompt builders behavior-identical; add re-export shim in skrebe-web `lib/prompts/index.ts`; run `pnpm test:web` after extraction |
| micromark API changes between v3 and v4                  | Medium | Pin to `micromark@^4.0.0`; if v4 too new, fall back to `marked`                                                                        |
| Markdown position mapping bugs (line/col vs char offset) | Medium | Snapshot tests with realistic fixtures; explicit fixture coverage for: frontmatter, fenced code blocks, inline code, MDX components    |
| LLM API key resolution fails silently                    | Medium | Loud OutputChannel logging; status bar shows "(no API key)" indicator; first-suggest call shows error toast with config instructions   |
| VS Code API surface changes (1.85 → newer)               | Low    | Pin engines `>=1.85`; document tested versions in README                                                                               |
| Cursor compatibility issues                              | Low    | Cursor uses VS Code internals — should be transparent; manually verify in Cursor before release                                        |
| esbuild bundling pulls in too much weight                | Low    | `external: ["vscode"]`; tree-shake via ESM imports where possible                                                                      |
| Cancellation token leaks                                 | Medium | All async paths must check token; dispose pattern via context.subscriptions                                                            |

---

## References

- ADR-0012: `docs/adr/0012-ide-first-platform-architecture.md` — strategic context
- Reuse matrix: `arkhe/specs/031-adr0012-phase2-vscode/reuse-matrix.md` — what's REUSE/EXTRACT/CREATE
- Spec 029: `arkhe/specs/029-adr0012-target-optional/` — Phase 1 (P0.5) precedent
- VS Code Extension API: <https://code.visualstudio.com/api>
- Continue.dev (LLM extension reference): <https://docs.continue.dev/customize/deep-dives/vscode-actions>
- markdownlint-vscode (diagnostic pattern reference): <https://github.com/DavidAnson/vscode-markdownlint>

---

## Phase 2 Status

✅ **Phase 0 complete:** Reuse matrix saved  
✅ **Phase 1 complete:** Requirements (FR-1 through FR-7) finalized  
✅ **Phase 2 complete:** Architecture Option A approved 2026-05-02  
✅ **Phase 3 complete:** Task breakdown (`tasks.md`, 28 tasks across 5 waves)  
✅ **Plan review (2026-05-02):** Resolved dialect-enum mismatch (now `general/sotavento/barlavento` matching `DialectPreference` in text-core), `alupec-rules.ts` move target (now `llm-core/src/prompts/`), LLM SDK lock-in (`@google/generative-ai`), engine-frozen reconciliation (dropped `Annotation` ENHANCE), and esbuild target (`node18`).  
⏭️ **Next:** Phase 4 — Wave 1 (T-01..T-07: extract `@papia/llm-core`)
