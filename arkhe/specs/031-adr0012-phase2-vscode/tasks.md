# ADR-0012 Phase 2 (P0): vscode-papia — Task Breakdown

**Spec:** 031-adr0012-phase2-vscode
**Status:** Plan-only (all tasks `Status: SELECTED`; implementation not started)
**Created:** 2026-05-02
**Total Tasks:** 28
**Estimated Effort:** 23–32h

Five waves aligned to `plan.md` Architecture (Option A — Modular Adapters):
- Wave 1 — Foundation: `@papia/llm-core` extraction + skrebe-web migration
- Wave 2 — Extension scaffold + per-file diagnostics
- Wave 3 — Code actions + commands (engine + LLM suggest)
- Wave 4 — Workspace lint + status bar + commands wiring
- Wave 5 — Distribution + manual smoke

All tasks are `Status: SELECTED` by default; reorder via `--subagent` mode in Phase 4 if desired.

---

## Wave 1: Foundation — `@papia/llm-core` extraction (6–8h)

### T-01: Create `@papia/llm-core` package skeleton

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/llm-core/package.json`, `packages/llm-core/tsconfig.json`, `packages/llm-core/src/index.ts`

#### Description
Create new `packages/llm-core/` with `package.json` (name `@papia/llm-core`, `private: true`, `workspace:*` dep on `@papia/text-core`, dev deps for `vitest` + `tsup`/`tsc`), `tsconfig.json` matching `text-core` (strict, `noUncheckedIndexedAccess`, `target ES2022`, `module ESNext`, `outDir dist`), and an empty `src/index.ts`.

#### Acceptance Criteria
- [ ] `pnpm install` resolves the new package without errors
- [ ] `pnpm -C packages/llm-core build` produces `dist/index.js` + `.d.ts`
- [ ] Package exposed in `pnpm-workspace.yaml` (already covered if `packages/*` glob)

#### Technical Notes
- Mirror `packages/text-core/` build configuration as closely as possible
- No LLM SDK dependency in v0 (the Gemini provider goes in T-04)
- `exports` map: `"."` → `./dist/index.js` with types

#### Verification
```bash
pnpm -C packages/llm-core build && test -f packages/llm-core/dist/index.js
```
**Expected:** exit 0; `dist/index.js` exists.

---

### T-02: Move prompt builders from skrebe-web to llm-core

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 1
**Files**: `packages/llm-core/src/prompts/translate-prompt.ts`, `suggest-prompt.ts`, `glossary-formatter.ts`, `examples.ts`, `alupec-rules.ts`, `index.ts`, `packages/llm-core/src/types.ts`

#### Description
Move (don't copy) the following from `packages/skrebe-web/src/lib/prompts/` to `packages/llm-core/src/prompts/`:
- `translate-prompt.ts`, `suggest-prompt.ts`, `glossary-formatter.ts`, `examples.ts`, `alupec-rules.ts`, `types.ts`

Re-export all builders from `packages/llm-core/src/index.ts`: `buildTranslateSystemPrompt`, `buildTranslateUserPrompt`, `buildSuggestSystemPrompt`, `buildSuggestUserPrompt`, `formatGlossary`, `formatUserWords`. Re-export shared types: `GlossaryContext`, `UserWordContext`. (`alupec-rules.ts` lives in skrebe-web today — verified via `find packages -name alupec-rules.ts` — and moves with the prompt builders since it's prompt-construction context, not engine code.)

#### Acceptance Criteria
- [ ] All six files moved (deleted from skrebe-web, present in llm-core)
- [ ] `packages/llm-core/src/index.ts` re-exports all public builders + types
- [ ] `pnpm -C packages/llm-core build` clean
- [ ] No duplicate logic remains in skrebe-web

#### Technical Notes
- Use `git mv` so history is preserved
- Imports inside the moved files that referenced relative `../alupec-rules` continue to resolve as `./alupec-rules` (intra-package relative path inside `prompts/`)

#### Verification
```bash
test ! -f packages/skrebe-web/src/lib/prompts/translate-prompt.ts && \
test ! -f packages/skrebe-web/src/lib/prompts/alupec-rules.ts && \
test -f packages/llm-core/src/prompts/translate-prompt.ts && \
test -f packages/llm-core/src/prompts/alupec-rules.ts && \
pnpm -C packages/llm-core build
```
**Expected:** exit 0.

---

### T-03: Define LLM provider interface + Gemini adapter

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 1
**Files**: `packages/llm-core/src/providers/types.ts`, `packages/llm-core/src/providers/gemini.ts`

#### Description
Define `LLMProvider` interface in `providers/types.ts`:
```ts
export interface LLMProvider {
  generate(system: string, user: string, signal?: AbortSignal): Promise<string>;
}
```
Implement `createGeminiProvider(apiKey: string, model = "gemini-2.5-flash"): LLMProvider` in `providers/gemini.ts` using `@google/generative-ai` directly (not Vercel AI SDK — keeps llm-core lightweight for CLI/extension consumers). Skrebe-web continues to use Vercel AI SDK independently.

#### Acceptance Criteria
- [ ] `LLMProvider` interface exported from `packages/llm-core/src/index.ts`
- [ ] `createGeminiProvider` accepts `apiKey`, optional `model`, returns provider
- [ ] `provider.generate()` honors `AbortSignal` (rejects with `AbortError` on cancel)
- [ ] `@google/generative-ai` added as `dependencies` (not devDependencies)

#### Technical Notes
- Use `@google/generative-ai` SDK (≈40KB) instead of Vercel AI (≈300KB) — lighter for VS Code extension bundle
- Mirror existing skrebe-web Gemini config (temperature, safetySettings) where possible

#### Verification
```bash
pnpm -C packages/llm-core build && grep -q "createGeminiProvider" packages/llm-core/dist/index.d.ts
```
**Expected:** exit 0.

---

### T-04: Implement `suggest()` public API

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02, T-03]
**Wave**: 1
**Files**: `packages/llm-core/src/suggest.ts`, `packages/llm-core/src/types.ts`, `packages/llm-core/src/index.ts`

#### Description
Implement `suggest(opts: SuggestOptions): Promise<SuggestionResult[]>` per `plan.md`:

```ts
type SuggestOptions = {
  text: string;
  sourceLanguage: "en";
  targetLanguage: "kv";
  variant: DialectPreference; // "general" | "sotavento" | "barlavento" — re-exported from @papia/text-core
  glossary: GlossaryContext[];
  userWords?: string[];
  apiKey: string;
  model?: string;
  signal?: AbortSignal;
};
```

Internally: build provider via T-03, build prompts via T-02 builders, parse the model output into `SuggestionResult[]` (array of `{ text, rationale? }`). Export `suggest`, `SuggestOptions`, `SuggestionResult` from index.

#### Acceptance Criteria
- [ ] `suggest()` exported from package root
- [ ] Throws on missing `apiKey`
- [ ] Returns parsed `SuggestionResult[]` (≥1 item on success)
- [ ] Honors `AbortSignal` (propagates to provider)

#### Technical Notes
- Output parsing: prompt should produce JSON array; use `JSON.parse` with try/catch + textual fallback (split lines)
- Avoid logging API key in any error path

#### Verification
```bash
pnpm -C packages/llm-core build && \
  grep -q "export.*suggest" packages/llm-core/dist/index.d.ts
```
**Expected:** exit 0.

---

### T-05: llm-core unit tests

**Type**: test
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 1
**Files**: `packages/llm-core/src/__tests__/prompts.test.ts`, `suggest.test.ts`, `vitest.config.ts`

#### Description
Vitest tests:
- `prompts.test.ts`: snapshot tests for `buildTranslateSystemPrompt`, `buildSuggestSystemPrompt`, `formatGlossary` (no regression vs current skrebe-web behavior)
- `suggest.test.ts`: mocked `LLMProvider` (returns canned JSON array); assert `suggest()` parses correctly; assert it throws on missing apiKey; assert AbortSignal propagation

Add `vitest.config.ts` mirroring text-core pattern.

#### Acceptance Criteria
- [ ] `pnpm -C packages/llm-core test` green
- [ ] Snapshot files committed for prompt builders
- [ ] Mocked-provider tests don't hit network

#### Verification
```bash
pnpm -C packages/llm-core test
```
**Expected:** all tests pass.

---

### T-06: Migrate skrebe-web to consume `@papia/llm-core`

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02, T-04]
**Wave**: 1
**Files**: `packages/skrebe-web/package.json`, `packages/skrebe-web/src/lib/prompts/index.ts`, `packages/skrebe-web/src/app/api/translate/route.ts`, `packages/skrebe-web/src/app/api/suggest/route.ts`

#### Description
Add `@papia/llm-core: workspace:*` to skrebe-web's `dependencies`. Replace `packages/skrebe-web/src/lib/prompts/index.ts` with a re-export shim:

```ts
export {
  buildTranslateSystemPrompt,
  buildTranslateUserPrompt,
  buildSuggestSystemPrompt,
  buildSuggestUserPrompt,
  formatGlossary,
  formatUserWords,
  type GlossaryContext,
  type UserWordContext,
} from "@papia/llm-core";
```

Ensure `api/translate/route.ts` and `api/suggest/route.ts` still import from `@/lib/prompts` (no churn) — they pick up llm-core via the shim. Skrebe-web continues to use Vercel AI SDK for `generateText()` streaming.

#### Acceptance Criteria
- [ ] `@papia/llm-core` listed in skrebe-web `dependencies`
- [ ] `packages/skrebe-web/src/lib/prompts/index.ts` re-exports only (no inline definitions)
- [ ] No imports of removed `translate-prompt.ts` etc. survive in skrebe-web
- [ ] `pnpm -C packages/skrebe-web build` clean

#### Verification
```bash
grep -r "from \"@/lib/prompts/translate-prompt\"" packages/skrebe-web/src && exit 1 || \
  pnpm -C packages/skrebe-web build
```
**Expected:** exit 0 (no stale relative imports; build clean).

---

### T-07: Verify skrebe-web tests + eval still pass

**Type**: test
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-06]
**Wave**: 1
**Files**: (verification only — no source edits)

#### Description
Run full skrebe-web test + eval suite; confirm extraction is behavior-identical.

#### Acceptance Criteria
- [ ] `pnpm test:web` green
- [ ] `pnpm -C packages/skrebe-web test:eval` green (deterministic eval-scoring tests)
- [ ] No new lint errors introduced

#### Technical Notes
- LLM regression harness (`pnpm -C packages/skrebe-web eval`) is OPTIONAL here — only run if a provider key is wired in CI; otherwise rely on `test:eval` (offline) for determinism

#### Verification
```bash
pnpm test:web && pnpm -C packages/skrebe-web test:eval
```
**Expected:** all tests pass.

---

## Wave 2: Extension scaffold + per-file diagnostics (6–8h)

### T-08: Create `vscode-papia` package skeleton

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `packages/vscode-papia/package.json`, `tsconfig.json`, `.vscodeignore`, `README.md` (stub), `src/extension.ts`

#### Description
Create `packages/vscode-papia/` with the manifest from `plan.md` (commands, configuration, activationEvents `onLanguage:markdown,mdx`, engines `^1.85.0`). Skeleton `src/extension.ts` exporting `activate(context)` + `deactivate()`. tsconfig: `target ES2022`, `module CommonJS` (extension host requirement), `strict`, `noUncheckedIndexedAccess`, `outDir dist`.

#### Acceptance Criteria
- [ ] `pnpm install` resolves the new package
- [ ] `package.json` declares `@papia/text-core` + `@papia/llm-core` as `workspace:*` deps
- [ ] `engines.vscode: "^1.85.0"`
- [ ] `activate()` logs once via OutputChannel; `deactivate()` is idempotent

#### Technical Notes
- Set `"main": "./dist/extension.js"` (esbuild output configured in T-24)
- Add `@types/vscode ^1.85.0`, `@vscode/vsce ^3.0.0`, `esbuild ^0.20.0` as devDeps

#### Verification
```bash
test -f packages/vscode-papia/package.json && \
  jq -e '.engines.vscode' packages/vscode-papia/package.json
```
**Expected:** exit 0.

---

### T-09: ESLint + .vscodeignore + scripts

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-08]
**Wave**: 2
**Files**: `packages/vscode-papia/eslint.config.mjs`, `.vscodeignore`, scripts entries in `package.json`

#### Description
- ESLint: flat config mirroring `packages/text-core/eslint.config.js`
- `.vscodeignore`: exclude `src/`, `**/__tests__/`, `**/*.test.ts`, `tsconfig.json`, `esbuild.config.mjs`, `vitest.config.ts`, all `*.md` except `README.md`/`CHANGELOG.md`
- Scripts: `build`, `watch`, `lint`, `test`, `package`, `dev:host`

#### Acceptance Criteria
- [ ] `pnpm -C packages/vscode-papia lint` clean (no rules trip on placeholder code)
- [ ] `.vscodeignore` covers all non-runtime files

#### Verification
```bash
pnpm -C packages/vscode-papia lint
```
**Expected:** exit 0.

---

### T-10: Markdown parser (region extraction)

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-08]
**Wave**: 2
**Files**: `packages/vscode-papia/src/adapters/markdown-parser.ts`, `__tests__/markdown-parser.test.ts`, `__tests__/fixtures/sample.md`, `sample.mdx`

#### Description
Implement `extractLintableRegions(text: string): Region[]` returning text segments with `{ text, startOffset, endOffset }`, **excluding** code fences, inline code, frontmatter, and (for `.mdx`) JSX expression containers. Provide `mapCharOffsetToLineCol(text, offset)` for downstream `vscode.Range` construction.

Use `micromark` (already in plan.md deps). Snapshot tests with realistic fixtures: frontmatter, fenced code, inline code, headings, MDX components.

#### Acceptance Criteria
- [ ] Code fences and inline code are excluded from output regions
- [ ] Frontmatter (`---...---`) is excluded
- [ ] MDX `{expression}` containers excluded
- [ ] Offset map round-trip test: `(line, col) → offset → (line, col)` is identity
- [ ] Test coverage ≥90%

#### Technical Notes
- `micromark` returns events; walk events tracking offset; emit regions for `data` chunks outside `codeFenced`/`codeText`/`yaml`
- For MDX, may need to gate via `micromark-extension-mdx` if `.mdx` parsing fails on plain micromark

#### Verification
```bash
pnpm -C packages/vscode-papia test -- markdown-parser
```
**Expected:** all tests pass; coverage ≥90% for the file.

---

### T-11: Diagnostic adapter

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-10]
**Wave**: 2
**Files**: `packages/vscode-papia/src/adapters/diagnostic-adapter.ts`, `__tests__/diagnostic-adapter.test.ts`

#### Description
`toLinterDiagnostics(annotations: Annotation[], offsetMap: OffsetMap, regions: Region[]): vscode.Diagnostic[]`:
- Map annotation char range (within region) → absolute char range → `vscode.Range`
- `severity`: `Error` for `severity: "error"`, `Warning` otherwise
- `code: rule_id`, `source: "alupec"`
- Stash original `Annotation` on `Diagnostic` (custom property) so code-action provider can retrieve it

#### Acceptance Criteria
- [ ] Pure function (no VS Code API dependency beyond constructors mocked in tests)
- [ ] 100% test coverage
- [ ] Annotation stash readable by `code-action-provider` (T-15)

#### Technical Notes
- Use a `vscode.mock.ts` thin mock for tests (Diagnostic, Range, Position, DiagnosticSeverity)

#### Verification
```bash
pnpm -C packages/vscode-papia test -- diagnostic-adapter
```
**Expected:** all tests pass.

---

### T-12: Debounce utility

**Type**: feature
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-08]
**Wave**: 2
**Files**: `packages/vscode-papia/src/utils/debounce.ts`, `__tests__/debounce.test.ts`

#### Description
`debounce<T extends unknown[]>(fn: (...args: T) => void | Promise<void>, ms: number): (...args: T) => void` with `cancel()` method. Used by `lint-active` for 300ms typing debounce.

#### Acceptance Criteria
- [ ] Trailing-edge debounce (last call wins)
- [ ] `.cancel()` clears pending timer
- [ ] Vitest with fake timers covers debounce + cancel

#### Verification
```bash
pnpm -C packages/vscode-papia test -- debounce
```
**Expected:** all tests pass.

---

### T-13: Config loader

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-08]
**Wave**: 2
**Files**: `packages/vscode-papia/src/config/loader.ts`, `__tests__/config-loader.test.ts`

#### Description
`loadConfig(workspaceFolder?: vscode.WorkspaceFolder): Promise<ResolvedConfig>`:
1. Read `alupec.configPath` setting → if set, load that file
2. Else search workspace root for `papia.config.json`
3. Validate via `papiaConfigSchema` from `@papia/text-core`
4. On error/missing: return defaults (dialect from `alupec.dialect` setting)

Resolves API key via `resolveApiKey(config)` from text-core (env > file > keychain).

#### Acceptance Criteria
- [ ] 100% test coverage (auto-discover, override, fallback paths)
- [ ] Logs warning to OutputChannel on parse failure (does not throw)
- [ ] Returns `{ config, source: "config-file" | "settings-default" | "override-path" }`

#### Verification
```bash
pnpm -C packages/vscode-papia test -- config-loader
```
**Expected:** all tests pass.

---

### T-14: `lint-active` command + extension wiring

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-10, T-11, T-12, T-13]
**Wave**: 2
**Files**: `packages/vscode-papia/src/commands/lint-active.ts`, `extension.ts`, `__tests__/lint-active.test.ts`

#### Description
- `DiagnosticCollection('alupec')` registered in `activate()`
- Subscribe to `onDidOpenTextDocument`, `onDidChangeTextDocument` (debounced 300ms via T-12), `onDidSaveTextDocument`, `onDidCloseTextDocument` (clears collection for uri)
- Filter by `markdown`/`mdx` languageIds
- Pipeline: `extractLintableRegions` → `ALUPECLinter.lint` per region → `toLinterDiagnostics` → `collection.set(uri, diagnostics)`
- Doc.version snapshot check before set (skip stale results)
- All disposables pushed to `context.subscriptions`

#### Acceptance Criteria
- [ ] Manual smoke (in dev host): typing `mas que` in `.md` produces a squiggle within 500ms
- [ ] Closing the document clears its diagnostics
- [ ] `pnpm -C packages/vscode-papia test -- lint-active` green (mocked TextDocument)
- [ ] No memory leak: 100 open/close cycles don't grow listener count

#### Technical Notes
- Stale-detection: capture `doc.version` before async lint; skip `collection.set` if `doc.version !== captured`
- Extension activation budget: <100ms cold start (no LLM init in `activate`)

#### Verification
```bash
pnpm -C packages/vscode-papia test -- lint-active && \
  pnpm -C packages/vscode-papia build
```
**Expected:** tests pass; bundle builds.

---

## Wave 3: Code actions + commands (5–7h)

### T-15: Code action provider (engine fixes + LLM suggest routing)

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-11, T-14]
**Wave**: 3
**Files**: `packages/vscode-papia/src/adapters/code-action-provider.ts`, `__tests__/code-action-provider.test.ts`

#### Description
Implement `vscode.CodeActionProvider`:
- For each diagnostic in context with `source === "alupec"`:
  - If diagnostic carries an engine-fixable annotation (per `applyFix` capability): emit `CodeAction(title: "Fix: …", kind: QuickFix)` with `WorkspaceEdit.replace(uri, range, fix.text)`
  - If `alupec.enableLLMSuggest` setting is true: emit `CodeAction(title: "Suggest replacement…", kind: QuickFix, command: { command: "alupec.suggest", arguments: [{ uri, range, word }] })`
- Both kinds preferred (mark as `isPreferred` for engine fix when unambiguous)

#### Acceptance Criteria
- [ ] Engine fix produces `WorkspaceEdit` (no LLM call)
- [ ] Suggest action defers to `alupec.suggest` command
- [ ] Hidden when `alupec.enableLLMSuggest: false` (suggest action only; engine fix still shown)
- [ ] Test coverage ≥80% (engine vs LLM routing branches)

#### Verification
```bash
pnpm -C packages/vscode-papia test -- code-action-provider
```
**Expected:** all tests pass.

---

### T-16: `fix-all` command

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-15]
**Wave**: 3
**Files**: `packages/vscode-papia/src/commands/fix-all.ts`, `extension.ts` (registration)

#### Description
`alupec.fix`: iterate the active editor's `DiagnosticCollection('alupec')` entries, collect engine-fixable edits, apply as a single `WorkspaceEdit` (atomic undo). Skip non-engine-fixable diagnostics (they remain).

#### Acceptance Criteria
- [ ] Single undo step reverts all engine fixes
- [ ] Diagnostics that are not engine-fixable are not touched
- [ ] No-op if no fixable diagnostics exist (silent or non-fatal info message)

#### Verification
```bash
pnpm -C packages/vscode-papia test -- fix-all 2>/dev/null || true
# Manual smoke covers this in Wave 5
```
**Expected:** unit test (if added) passes; otherwise covered by Wave 5 smoke.

---

### T-17: `suggest` command (calls llm-core)

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-04, T-13, T-15]
**Wave**: 3
**Files**: `packages/vscode-papia/src/commands/suggest.ts`, `__tests__/suggest.test.ts`

#### Description
`alupec.suggest`:
1. Resolve config via `loader.loadConfig()` (T-13) → get `apiKey`, `variant`, `glossary`, `userWords`
2. If no apiKey: show error toast "Set GOOGLE_GENERATIVE_AI_API_KEY env var or papia.config.json"; return
3. Call `llm-core.suggest({ text: word, sourceLanguage: "en", targetLanguage: "kv", variant, glossary, userWords, apiKey, signal: tokenSource.token })`
4. Show `vscode.window.showQuickPick(suggestions)` with rationale as `description`
5. On pick: apply `WorkspaceEdit.replace(uri, range, picked.text)`
6. `vscode.window.withProgress({ location: Notification, cancellable: true })` wraps the call

#### Acceptance Criteria
- [ ] User cancellation aborts the LLM call cleanly (AbortSignal)
- [ ] Empty/invalid suggestions show "No suggestions" toast
- [ ] Mocked `llm-core.suggest` test covers happy path + cancel + no-key
- [ ] No API key value ever appears in logs/error messages

#### Verification
```bash
pnpm -C packages/vscode-papia test -- suggest
```
**Expected:** all tests pass.

---

### T-18: `select-dialect` command

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-13]
**Wave**: 3
**Files**: `packages/vscode-papia/src/commands/select-dialect.ts`

#### Description
`alupec.selectDialect`: `showQuickPick(["general", "sotavento", "barlavento"])` (matches `DialectPreference` enum from `@papia/text-core`); ask scope (`User` / `Workspace`); persist via `workspace.getConfiguration("alupec").update("dialect", value, target)`. Trigger relint of all open `markdown`/`mdx` editors.

#### Acceptance Criteria
- [ ] Dialect persists across reload
- [ ] All open `.md`/`.mdx` editors re-lint on change
- [ ] Workspace scope skipped if no workspace folder is open

#### Verification
Covered by Wave 5 manual smoke.
**Expected:** changing dialect updates squiggles within 500ms.

---

### T-19: `open-config` command

**Type**: feature
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-13]
**Wave**: 3
**Files**: `packages/vscode-papia/src/commands/open-config.ts`

#### Description
`alupec.openConfig`: open `papia.config.json` if found in workspace root; otherwise scaffold a default file using a JSON template:
```json
{
  "version": 1,
  "aiProvider": "google",
  "aiModel": "gemini-2.5-flash",
  "apiKey": { "envVar": "GOOGLE_GENERATIVE_AI_API_KEY" },
  "dialect": "general"
}
```

#### Acceptance Criteria
- [ ] Existing file opens (no overwrite)
- [ ] Missing file: prompted "Create papia.config.json?" → on yes, scaffold + open
- [ ] No workspace folder: show error toast

#### Verification
Covered by Wave 5 manual smoke.

---

## Wave 4: Workspace lint + UI (4–6h)

### T-20: Concurrency utility (p-limit-style)

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: DEFERRED
**Dependencies**: [T-08]
**Wave**: 4
**Files**: `packages/vscode-papia/src/utils/concurrency.ts`, `__tests__/concurrency.test.ts`

#### Description
`runQueue<T, R>(items: T[], concurrency: number, worker: (item: T, signal: AbortSignal) => Promise<R>, signal?: AbortSignal): Promise<R[]>` with backpressure. Token check between tasks.

#### Acceptance Criteria
- [ ] Never exceeds N in-flight workers
- [ ] AbortSignal causes pending workers to short-circuit (resolve with sentinel or skip)
- [ ] Vitest covers: 1-worker, N-worker, cancellation mid-queue, error in worker (queue continues with `Promise.allSettled` semantics)

#### Verification
```bash
pnpm -C packages/vscode-papia test -- concurrency
```
**Expected:** all tests pass.

---

### T-21: `lint-workspace` command (FR-7)

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: DEFERRED
**Dependencies**: [T-10, T-11, T-13, T-20]
**Wave**: 4
**Files**: `packages/vscode-papia/src/commands/lint-workspace.ts`, `__tests__/lint-workspace.test.ts`

#### Description
`alupec.lintWorkspace`:
1. `vscode.workspace.findFiles("**/*.{md,mdx}", "**/{node_modules,.git,dist,build,.next}/**")`
2. `withProgress({ location: Notification, cancellable: true, title: "Linting workspace…" })` wraps:
3. `runQueue(uris, concurrency=alupec.lintWorkspaceConcurrency, async (uri, signal) => { … readFile, lint, collection.set, progress.report })`
4. Per-file diagnostics persist in the collection after completion (no auto-clear)

#### Acceptance Criteria
- [ ] 50-file workspace lints in <10s (default concurrency=4)
- [ ] Cancellation stops mid-run; in-flight files allowed to finish, no orphan listeners
- [ ] Excluded paths (`node_modules/`, `.git/`, `dist/`, `build/`, `.next/`) skipped
- [ ] Diagnostics aggregate in Problems panel; navigable via "Go to Next Problem"
- [ ] Per-file diagnostics persist after command completes

#### Technical Notes
- Use `vscode.workspace.fs.readFile` (not Node `fs`) for web-extension compatibility
- Progress increments: `100 / total` per file

#### Verification
```bash
pnpm -C packages/vscode-papia test -- lint-workspace
```
**Expected:** unit tests for queue + cancellation pass; full timing covered by Wave 5 manual smoke.

---

### T-22: Status bar UI

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: DEFERRED
**Dependencies**: [T-13, T-14]
**Wave**: 4
**Files**: `packages/vscode-papia/src/ui/status-bar.ts`

#### Description
Single right-aligned `StatusBarItem` (priority 100):
- Subscribe to `onDidChangeActiveTextEditor` + `onDidChangeDiagnostics` (filtered to `alupec` source)
- Format: `$(alert) ALUPEC: {N errors, M warnings} · {dialect} · {config-source}`
- Hidden when no `markdown`/`mdx` editor active
- Click → opens `workbench.actions.view.problems`

#### Acceptance Criteria
- [ ] Updates within one frame on diagnostic change
- [ ] Hidden for non-md/mdx editors
- [ ] Click opens Problems panel
- [ ] No update fires on docs from other extensions

#### Verification
Covered by Wave 5 manual smoke.

---

### T-23: Wire all commands + manifest contributes

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: DEFERRED
**Dependencies**: [T-14, T-15, T-16, T-17, T-18, T-19, T-21, T-22]
**Wave**: 4
**Files**: `packages/vscode-papia/src/extension.ts`, `package.json` (manifest update)

#### Description
In `activate()`, register all commands + providers + status bar; push every disposable to `context.subscriptions`. Update manifest `contributes.commands` per `plan.md` (already drafted there). Verify `alupec.enableLLMSuggest` setting hides the suggest pathway end-to-end.

#### Acceptance Criteria
- [ ] All six commands appear in command palette (verified manually)
- [ ] All settings appear in VS Code Settings UI under "ALUPEC"
- [ ] `pnpm -C packages/vscode-papia build` produces a single `dist/extension.js`
- [ ] No registered listeners survive after `deactivate()` (memory smoke)

#### Verification
```bash
pnpm -C packages/vscode-papia build && \
  jq -e '.contributes.commands | length == 6' packages/vscode-papia/package.json
```
**Expected:** exit 0.

---

## Wave 5: Distribution + manual smoke (2–3h)

### T-24: esbuild bundler config

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: DEFERRED
**Dependencies**: [T-23]
**Wave**: 5
**Files**: `packages/vscode-papia/esbuild.config.mjs`

#### Description
Per `plan.md`:
```js
await esbuild.build({
  entryPoints: ["src/extension.ts"],
  outfile: "dist/extension.js",
  bundle: true,
  platform: "node",
  target: "node18",         // matches Node 18.15 shipped with VS Code 1.85; bump to node20 only when engines.vscode is bumped to ^1.89.0
  format: "cjs",
  external: ["vscode"],
  minify: process.env.NODE_ENV === "production",
  sourcemap: process.env.NODE_ENV !== "production",
});
```
Add `--watch` mode toggle.

#### Acceptance Criteria
- [ ] `pnpm -C packages/vscode-papia build` produces `dist/extension.js`
- [ ] Bundle size <500KB (uncompressed) — log size on build
- [ ] `external: ["vscode"]` prevents bundling VS Code API
- [ ] Watch mode rebuilds within <2s on src change

#### Verification
```bash
NODE_ENV=production pnpm -C packages/vscode-papia build && \
  test -f packages/vscode-papia/dist/extension.js
```
**Expected:** exit 0.

---

### T-25: `.vsix` package script

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: DEFERRED
**Dependencies**: [T-24]
**Wave**: 5
**Files**: `packages/vscode-papia/package.json` (scripts)

#### Description
Add `"package": "vsce package --no-dependencies --out vscode-papia-${npm_package_version}.vsix"`. Verify `.vscodeignore` excludes everything except `dist/`, `package.json`, `README.md`, `CHANGELOG.md`, `LICENSE` (if added).

#### Acceptance Criteria
- [ ] `pnpm -C packages/vscode-papia package` produces a `.vsix`
- [ ] VSIX size <2MB
- [ ] Inspecting the VSIX (`unzip -l`) shows only intended files

#### Verification
```bash
pnpm -C packages/vscode-papia package && \
  ls packages/vscode-papia/*.vsix
```
**Expected:** exit 0; `.vsix` file present.

---

### T-26: GitHub Releases workflow

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: DEFERRED
**Dependencies**: [T-25]
**Wave**: 5
**Files**: `.github/workflows/release-vscode-papia.yml`

#### Description
Author the workflow per `plan.md`: tag-triggered (`vscode-papia-v*`), builds text-core + llm-core + vscode-papia, packages VSIX, attaches to GitHub Release as draft.

#### Acceptance Criteria
- [ ] Workflow YAML lints clean (`actionlint` if available, else manual review)
- [ ] Job uses `pnpm/action-setup@v4` and `actions/setup-node@v4`
- [ ] `softprops/action-gh-release@v2` attaches the VSIX as draft

#### Technical Notes
- Don't run on PRs (release-only)
- Pin action versions explicitly

#### Verification
```bash
test -f .github/workflows/release-vscode-papia.yml && \
  yq e '.on.push.tags[0]' .github/workflows/release-vscode-papia.yml
```
**Expected:** prints `vscode-papia-v*`.

---

### T-27: README with sideload instructions

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: DEFERRED
**Dependencies**: [T-25]
**Wave**: 5
**Files**: `packages/vscode-papia/README.md`

#### Description
README sections:
1. Overview (1 paragraph)
2. Install (sideload): download `.vsix` from Releases → `code --install-extension <path>` → reload
3. Settings reference (mirror `contributes.configuration`)
4. Commands reference (six commands)
5. Configuration: `papia.config.json` example + env-var fallback
6. Known limitations (no LSP, no `.papia.json` sidecar in v0, no Marketplace)
7. Development: F5 dev host, `pnpm build`, `pnpm test`

No screenshots in v0 (text-only).

#### Acceptance Criteria
- [ ] All settings/commands documented
- [ ] At least one runnable example block per command
- [ ] Markdown lints clean

#### Verification
```bash
test -f packages/vscode-papia/README.md && \
  wc -l packages/vscode-papia/README.md  # sanity check non-empty
```
**Expected:** ≥80 lines.

---

### T-28: Manual smoke in Extension Development Host

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: DEFERRED
**Dependencies**: [T-23, T-24, T-25]
**Wave**: 5
**Files**: `packages/vscode-papia/src/__tests__/fixtures/sample.md`, `sample.papia.config.json`

#### Description
Create fixtures (one violation per major rule category) and run the smoke checklist:

1. `pnpm -C packages/vscode-papia build`
2. F5 → Extension Development Host opens
3. Open `sample.md` → squiggles appear within 500ms
4. Hover squiggle → tooltip shows rule message + code
5. Lightbulb (Ctrl+.) → engine fix + LLM suggest both offered (when key set)
6. Apply engine fix → text updates, squiggle clears
7. "ALUPEC: Suggest" → QuickPick of LLM suggestions
8. "ALUPEC: Lint Workspace" on a 10-file folder → Problems panel populates
9. Cancel mid-run → no crash, no orphan diagnostics
10. Toggle `alupec.enableLLMSuggest = false` → suggest action disappears
11. "ALUPEC: Select Dialect" → dialect changes, relint fires
12. Status bar shows `ALUPEC: N errors · {dialect} · {source}`

Also run a clean install: `code --install-extension vscode-papia-0.1.0.vsix` in a fresh profile and repeat steps 3–12.

#### Acceptance Criteria
- [ ] All 12 smoke steps pass in dev host
- [ ] Clean install of `.vsix` passes the same checklist
- [ ] No errors in VS Code Developer Tools console during normal use
- [ ] Cursor.app: open `.vsix`, verify same behavior (compatibility check)

#### Technical Notes
- Capture screenshots/recording for the PR description (optional)
- Document any Cursor-specific divergences

#### Verification
Manual; record outcomes in `wave-5-context.md`.
**Expected:** all 12 steps green; clean-install run also green.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1: Foundation - llm-core]
        T01[T-01: pkg skeleton]
        T02[T-02: move prompts]
        T03[T-03: provider iface + Gemini]
        T04[T-04: suggest API]
        T05[T-05: llm-core tests]
        T06[T-06: skrebe-web migrate]
        T07[T-07: skrebe-web tests pass]
    end

    subgraph Wave2[Wave 2: Extension scaffold + diagnostics]
        T08[T-08: vscode-papia skeleton]
        T09[T-09: lint + ignore + scripts]
        T10[T-10: markdown-parser]
        T11[T-11: diagnostic-adapter]
        T12[T-12: debounce]
        T13[T-13: config loader]
        T14[T-14: lint-active]
    end

    subgraph Wave3[Wave 3: Code actions + commands]
        T15[T-15: code-action-provider]
        T16[T-16: fix-all]
        T17[T-17: suggest cmd]
        T18[T-18: select-dialect]
        T19[T-19: open-config]
    end

    subgraph Wave4[Wave 4: Workspace lint + UI]
        T20[T-20: concurrency util]
        T21[T-21: lint-workspace]
        T22[T-22: status bar]
        T23[T-23: wire commands]
    end

    subgraph Wave5[Wave 5: Distribution + smoke]
        T24[T-24: esbuild]
        T25[T-25: vsix package]
        T26[T-26: gh release wf]
        T27[T-27: README]
        T28[T-28: manual smoke]
    end

    T01 --> T02
    T01 --> T03
    T02 --> T04
    T03 --> T04
    T04 --> T05
    T02 --> T06
    T04 --> T06
    T06 --> T07

    T01 --> T08
    T08 --> T09
    T08 --> T10
    T08 --> T12
    T08 --> T13
    T10 --> T11
    T10 --> T14
    T11 --> T14
    T12 --> T14
    T13 --> T14

    T11 --> T15
    T14 --> T15
    T15 --> T16
    T04 --> T17
    T13 --> T17
    T15 --> T17
    T13 --> T18
    T13 --> T19

    T08 --> T20
    T10 --> T21
    T11 --> T21
    T13 --> T21
    T20 --> T21
    T13 --> T22
    T14 --> T22

    T14 --> T23
    T15 --> T23
    T16 --> T23
    T17 --> T23
    T18 --> T23
    T19 --> T23
    T21 --> T23
    T22 --> T23

    T23 --> T24
    T24 --> T25
    T25 --> T26
    T25 --> T27
    T23 --> T28
    T24 --> T28
    T25 --> T28
```

**Legend:**
- Tasks in same subgraph belong to the same wave; some can run in parallel within the wave (no intra-wave edge between them)
- Arrows show blocking dependencies
- Critical path: T-01 → T-02 → T-04 → T-06 → T-07 → (Wave 2 entry) → T-14 → T-15 → T-17 → T-23 → T-28

---

## Summary

| Wave | Tasks | Effort (h) | Critical-Path Dependencies |
|------|-------|------------|----------------------------|
| 1 — Foundation (llm-core) | T-01..T-07 | 6–8 | none (start here) |
| 2 — Extension scaffold + diagnostics | T-08..T-14 | 6–8 | T-01 (pkg pattern) |
| 3 — Code actions + commands | T-15..T-19 | 5–7 | T-04 (suggest), T-14 (lint-active) |
| 4 — Workspace lint + UI | T-20..T-23 | 4–6 | T-14, T-15..T-19 |
| 5 — Distribution + smoke | T-24..T-28 | 2–3 | T-23 |
| **Total** | 28 | **23–32** | |

Lands inside the realistic 23–32h envelope (vs the headline ADR figure of 10–15h, which excluded LLM-suggest + workspace lint + llm-core extraction).

---

## Wave Acceptance Gates (overall)

Run after each wave completes:

- [ ] `pnpm lint` clean (Ruff + ESLint)
- [ ] `pnpm test:core` green (text-core unchanged)
- [ ] `pnpm -C packages/llm-core test` green (Wave 1+)
- [ ] `pnpm test:web` green (skrebe-web unaffected — Wave 1+)
- [ ] `pnpm -C packages/vscode-papia test` green (Wave 2+)
- [ ] `pnpm -C packages/vscode-papia build` produces `dist/extension.js` (Wave 2+)
- [ ] `pnpm -C packages/vscode-papia package` produces VSIX (Wave 5)
- [ ] No changes to `@papia/text-core` source (only re-export usage)
- [ ] All confessions captured in `wave-{N}-context.md`

---

## Resume

To begin (or continue) implementation, run from this worktree:

```
/core:develop @arkhe/specs/031-adr0012-phase2-vscode/
```

That re-enters the SDLC pipeline at Phase 4 (Implementation). With no `wave-*-context.md` present, the resume gate offers "All remaining tasks" by default. The worktree branch is `feat/031-adr0012-phase2-vscode` at `.worktrees/031-vscode-papia/`.
