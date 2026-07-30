# Reuse Matrix: VS Code Extension (vscode-papia)

**Spec:** 031-adr0012-phase2-vscode  
**Created:** 2026-05-02  
**Analysis:** Phase 0 code exploration

---

## Summary

All foundational abstractions already exist and are reusable. No architectural blockers. Primary work is:

1. Extracting prompt builders from skrebe-web → new `@papia/llm-core` package
2. Building Markdown parser (new; no existing code)
3. VS Code extension scaffolding (new; standard patterns)

---

## Reuse Classification Matrix

### REUSE: As-Is (No Changes)

| Component            | Location                                    | Classification | Integration Point                                      | Notes                                                                  |
| -------------------- | ------------------------------------------- | -------------- | ------------------------------------------------------ | ---------------------------------------------------------------------- |
| **ALUPECLinter**     | `packages/text-core/src/alupec/linter.ts`   | REUSE          | Import directly; call `lint(text)` and `applyFix()`    | Pure TS, sync API, stable; works identically in extension, CLI, or LSP |
| **Annotation types** | `packages/text-core/src/annotations.ts`     | REUSE          | Convert to VS Code `Diagnostic[]`                      | Fields map directly: `severity`, `message`, `rule_id` to VS Code       |
| **Config schema**    | `packages/text-core/src/config/schema.ts`   | REUSE          | Load from workspace root `papia.config.json`           | Zod-validated; supports env var + keychain fallback                    |
| **API key resolver** | `packages/text-core/src/config/resolve.ts`  | REUSE          | Call `resolveApiKey(config)` for Gemini/Anthropic keys | Dependency-injected; works offline                                     |
| **Local mode flag**  | `packages/skrebe-web/src/lib/local-mode.ts` | REUSE          | Reference for future CLI/local-server patterns         | Extension has no auth; flag useful for local sidecar spawning          |

### EXTRACT: Move to Shared Package

| Component              | Source                                                      | Destination                                           | Classification | Rationale                                                               |
| ---------------------- | ----------------------------------------------------------- | ----------------------------------------------------- | -------------- | ----------------------------------------------------------------------- |
| **Prompt builders**    | `packages/skrebe-web/src/lib/prompts/`                      | `packages/llm-core/src/prompts/`                      | EXTRACT        | Needed by VS Code, CLI, LSP; extraction unblocks reuse across all three |
| **Glossary formatter** | `packages/skrebe-web/src/lib/prompts/glossary-formatter.ts` | `packages/llm-core/src/prompts/glossary-formatter.ts` | EXTRACT        | Critical for suggest action; used by all consumers                      |
| **ALUPEC examples**    | `packages/skrebe-web/src/lib/prompts/examples.ts`           | `packages/llm-core/src/prompts/examples.ts`           | EXTRACT        | Few-shot examples for translate/suggest prompts                         |
| **Prompt types**       | `packages/skrebe-web/src/lib/prompts/types.ts`              | `packages/llm-core/src/types.ts`                      | EXTRACT        | Shared `GlossaryContext`, `UserWordContext` types                       |

### ENHANCE: Extend in Place

_None._ Engine API is frozen for v0 (per Wave Acceptance Gate in `tasks.md`). Line/col positioning is built in the extension via `markdown-parser.mapCharOffsetToLineCol` (T-10) and consumed by `diagnostic-adapter` (T-11) — no `Annotation` field changes required. Provider metadata stays inline in `@papia/llm-core` for v0 (no text-core extraction).

### REFERENCE: Architecture Pattern Only

| Component               | Location                                          | Classification | Usage                                           | Notes                                                                                        |
| ----------------------- | ------------------------------------------------- | -------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------- |
| **useAnnotations hook** | `packages/skrebe-web/src/hooks/useAnnotations.ts` | REFERENCE      | Port orchestration pattern to extension context | React-specific; useful reference for linting pipeline (combine CheckPipeline + ALUPECLinter) |
| **API routes**          | `packages/skrebe-web/src/app/api/`                | REFERENCE      | Understand provider integration patterns        | Routes are Next.js-specific; prompts extracted instead                                       |
| **Model factory**       | `packages/skrebe-web/src/lib/model-factory.ts`    | REFERENCE      | Understand provider instantiation               | Vercel AI SDK specific; llm-core will have own abstraction or SDK-agnostic interface         |

### CREATE: New (No Existing Code)

| Component                        | Classification | Effort          | Notes                                                                  |
| -------------------------------- | -------------- | --------------- | ---------------------------------------------------------------------- |
| **VS Code extension**            | CREATE         | 2–3h (scaffold) | Standard extension patterns; esbuild build, manifest, activation       |
| **Markdown parser adapter**      | CREATE         | 2–3h            | Use `marked` or `remark` to extract text, map char offsets to line/col |
| **DiagnosticCollection adapter** | CREATE         | 2–3h            | Convert `Annotation[]` to VS Code `Diagnostic[]`                       |
| **Code action provider**         | CREATE         | 4–6h            | Implement engine fixes + LLM suggest actions                           |
| **Status bar + commands**        | CREATE         | 2–3h            | Status bar widget, command palette wiring                              |

---

## Extraction Scope: @papia/llm-core

**New Package:** `packages/llm-core/`

### Files to Move from skrebe-web

```
packages/skrebe-web/src/lib/prompts/
├── translate-prompt.ts         → packages/llm-core/src/prompts/translate-prompt.ts
├── suggest-prompt.ts           → packages/llm-core/src/prompts/suggest-prompt.ts
├── glossary-formatter.ts       → packages/llm-core/src/prompts/glossary-formatter.ts
├── alupec-rules.ts            → packages/llm-core/src/prompts/alupec-rules.ts
├── examples.ts                → packages/llm-core/src/prompts/examples.ts
└── types.ts                   → packages/llm-core/src/types.ts
```

### Files to Create in llm-core

```
packages/llm-core/src/
├── index.ts                   — Public API exports
├── types.ts                   — LLMRequest, LLMResponse, SuggestOptions, etc.
├── prompts/
│   ├── index.ts              — Re-export all builders
│   ├── translate-prompt.ts   — buildTranslateSystemPrompt, buildTranslateUserPrompt
│   ├── suggest-prompt.ts     — buildSuggestSystemPrompt, buildSuggestUserPrompt
│   ├── glossary-formatter.ts — formatGlossary, formatUserWords
│   └── examples.ts           — ALUPEC + translation examples
└── package.json              — Dependencies: @papia/text-core, zod
```

### Dependencies

**llm-core will have:**

- `@papia/text-core` (for linter, annotations, rules)
- `zod` (validation)
- `@google/generative-ai` (~40KB — Gemini provider; locked v0 choice). Vercel AI SDK is **not** depended on by llm-core; skrebe-web continues to use Vercel AI SDK independently in its API routes.

**Skrebe-web will continue using:**

- `ai/` (Vercel AI SDK) for `generateText()` integration
- `@papia/llm-core` for prompts
- Imports from llm-core: `buildTranslateSystemPrompt`, `buildSuggestSystemPrompt`, etc.

---

## Integration Points

### VS Code Extension → text-core

```typescript
import {
  ALUPECLinter,
  papiaConfigSchema,
  resolveApiKey,
  type Annotation,
} from "@papia/text-core";
```

### VS Code Extension → llm-core

```typescript
import {
  buildSuggestSystemPrompt,
  buildSuggestUserPrompt,
  type SuggestOptions,
} from "@papia/llm-core";
```

### Config File (papia.config.json)

```json
{
  "version": 1,
  "aiProvider": "google",
  "aiModel": "gemini-2.5-flash",
  "apiKey": { "envVar": "GOOGLE_GENERATIVE_AI_API_KEY" }
}
```

Resolved via: `env > config-file > OS-keychain` per text-core resolver.

---

## No Blockers Identified

✅ All needed abstractions exist or are straightforward to extract.  
✅ No breaking changes to existing packages required.  
✅ Markdown parsing is new but uses well-established libraries (`marked`, `remark`).  
✅ Extension scaffolding follows standard VS Code patterns.

**Ready to proceed to Phase 1 (Requirements gathering).**
