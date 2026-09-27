# @papia/llm-core

LLM client abstraction for Papia Studio. Wraps Google Gemini via the native `@google/generative-ai` SDK and supplies prompt builders for Kriolu translation and ALUPEC-aware suggestions. Keeps consumer bundles small (no Vercel AI SDK overhead) and centralises Kriolu-specific prompting.

> **Workspace package.** Consumed inside the `papia-studio` monorepo. Not on npm yet.

Rolled out per [ADR-0012](../../docs/adr/0012-ide-first-platform-architecture.md) phase 1.5 — `@papia/text-cli`'s `papia suggest` is the first consumer; `skrebe-web` API routes will migrate next.

## Install

Inside this monorepo:

```bash
pnpm install
pnpm build:llm-core   # tsc → dist/
```

The root `postinstall` builds `text-core` and `llm-core` automatically.

## Public API

```ts
// Provider primitives
export { createGeminiProvider, DEFAULT_GEMINI_MODEL } from "@papia/llm-core";
export type { LLMProvider, GeminiProviderOptions } from "@papia/llm-core";

// Prompt builders
export {
  buildTranslateSystemPrompt,
  buildTranslateUserPrompt,
  buildSuggestSystemPrompt,
  buildSuggestUserPrompt,
  formatGlossary,
  formatUserWords,
  toGlossaryContext,
  toUserWordContext,
} from "@papia/llm-core";
export type {
  TranslatePromptOptions,
  SuggestPromptOptions,
  GlossaryContext,
  UserWordContext,
} from "@papia/llm-core";

// High-level suggest flow
export { suggest, parseSuggestions } from "@papia/llm-core";
export type { SuggestOptions, SuggestionResult } from "@papia/llm-core";
```

`DEFAULT_GEMINI_MODEL` is `gemini-3.1-flash-lite`, the same model as the Skrebe web default. The provider is constructed on demand from `opts.apiKey`; pass a `providerOverride` to inject a fake for tests.

## Environment variables

Callers resolve API keys themselves and pass them into `suggest()` (or `createGeminiProvider`). The convention used by `@papia/text-cli` and `papia.config.json`:

| Provider      | Env var                        |
| ------------- | ------------------------------ |
| Google Gemini | `GOOGLE_GENERATIVE_AI_API_KEY` |

`@papia/text-cli` exposes a config-aware resolver — see `packages/text-cli/src/config/load.ts`.

## Usage

```ts
import { suggest } from "@papia/llm-core";

const candidates = await suggest({
  text: "kriolu werd",
  sourceLanguage: "en",
  targetLanguage: "kv",
  variant: "general",
  glossary: [],
  sourceText: "kriolu werd",
  message: "Non-standard orthography",
  ruleId: "non-standard",
  apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY!,
});

console.log(candidates[0]?.text);
```

For lower-level control:

```ts
import {
  createGeminiProvider,
  buildSuggestSystemPrompt,
  buildSuggestUserPrompt,
} from "@papia/llm-core";

const provider = createGeminiProvider(apiKey);
const completion = await provider.generate(
  buildSuggestSystemPrompt("general"),
  buildSuggestUserPrompt(opts),
  abortController.signal
);
```

`LLMProvider` exposes a single positional method:

```ts
interface LLMProvider {
  generate(system: string, user: string, signal?: AbortSignal): Promise<string>;
}
```

## Consumers

- [`@papia/text-cli`](../text-cli/README.md) — `papia suggest` calls `suggest()` per ALUPEC violation.
- `@papia/skrebe-web` API routes — planned migration from inline Vercel AI SDK calls (per ADR-0012 phase 1.5).

## Module posture

NodeNext + strict ESM (`.js` extensions in import paths against `.ts` sources). Bundles cleanly inside `tsup` output for the CLI, and is consumable directly by Next.js on the server. See the analogous note in [`@papia/text-core`](../text-core/README.md).

## Development

```bash
pnpm --filter @papia/llm-core build
pnpm --filter @papia/llm-core test
pnpm --filter @papia/llm-core typecheck
pnpm --filter @papia/llm-core lint
```
