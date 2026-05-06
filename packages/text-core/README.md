# @papia/text-core

Shared TypeScript utilities for ALUPEC orthography and Cape Verdean Kriolu (Kabuverdianu, ISO 639-3 `kea`) text processing. Provides the core engine consumed by Skrebe, the `papia` CLI, the VS Code extension, and the CSpell dictionary generator.

> **Workspace package.** Consumed inside the `papia-studio` monorepo. Not on npm yet.

## What it does

- **ALUPEC linting** — flag orthography violations via rule categories: forbidden characters, digraphs, calques, function-word phonology, TMA consistency, negation, and general phonology.
- **Wordlist queries** — look up entries, retrieve orthographic and dialect variants, filter by Sotaventu/Barlaventu preference. v2 schema with typed dialect buckets per [ADR-0011](../../docs/adr/0011-typed-variant-fields.md).
- **Dictionary lookup** — pluggable provider registry over the bundled Peace Corps dictionary.
- **Quality checks** — pipeline-based validation (glossary enforcement, content preservation, metadata).
- **Translation memory** — exact and fuzzy lookup over previous translations.
- **Bundle + sidecar schemas** — `.papia.json` document bundle and the companion sidecar (per [ADR-0012](../../docs/adr/0012-ide-first-platform-architecture.md) and spec 035).
- **Config parsing** — `papia.config.json` schema and API-key resolution helpers.

## Install

Inside this monorepo:

```bash
pnpm install
pnpm build:core   # produces dist/index.js + dist/index.d.ts
```

`text-core` must build before any consumer (`skrebe-web`, `text-cli`, `vscode-papia`, `cspell-kea`).

## Build & test

```bash
pnpm build:core         # tsc → dist/
pnpm test:core          # Vitest
pnpm --filter @papia/text-core typecheck
pnpm --filter @papia/text-core lint
```

## Public API surface

Imports below are illustrative. See `src/index.ts` for the canonical export list.

### ALUPEC linting

```ts
import { ALUPECLinter, ALL_ALUPEC_RULES } from '@papia/text-core';

const linter = new ALUPECLinter();
const annotations = linter.lint('Esta é kriolu válidu.');
// → Annotation[] with rule, range, severity, optional fix
```

### Wordlist & dialect

```ts
import {
  hasWord,
  getEntry,
  getOrthographicVariants,
  getDialectVariants,
  getOrthographicCorrection,
  filterWordEntriesByDialect,
} from '@papia/text-core';

getEntry('trabadja');                        // WordEntry | undefined
getDialectVariants('trabadja', 'sanpajudu'); // ['trabaja']
filterWordEntriesByDialect(entries, 'sotavento');
```

Two dialect type layers:

- **`Dialect`** (wordlist layer) — `'badiu' | 'sanpajudu' | 'common'`. Used by `getDialectVariants(word, dialect?)`.
- **`DialectPreference`** (linter / preference layer) — `'sotavento' | 'barlavento' | 'general'`. Used by `filterWordEntriesByDialect` and the linter.

Mapping: Sotaventu ↔ Badiu, Barlaventu ↔ Sanpajudu (the linter type uses the Portuguese spelling).

### Dictionary

```ts
import { createDefaultRegistry } from '@papia/text-core';
const registry = createDefaultRegistry();
registry.lookup('kriolu');
```

### Bundle + sidecar

```ts
import { validateBundle, splitBundleSidecar, sidecarSchema } from '@papia/text-core';
```

### Quality checks

```ts
import { createPipeline, GlossaryCheck, PreservationCheck } from '@papia/text-core';
```

## Consumers

- [`@papia/skrebe-web`](../skrebe-web/README.md) — linter, wordlist, QC checks, bundle schema in the editor.
- [`@papia/text-cli`](../text-cli/README.md) — `papia lint` / `papia fix` wrap the linter; `papia suggest` enriches diagnostics.
- [`vscode-papia`](../vscode-papia/README.md) — same linter engine drives inline squiggles and quick-fixes.
- [`@papia/cspell-kea`](../cspell-kea/README.md) — generated from this package's wordlist.

## Module posture

This package is **NodeNext + strict ESM** (`"type": "module"`, explicit `.js` extensions in import paths). Required for compatibility with Node's ESM resolver in non-bundler consumers (e.g. the VS Code extension and the bundled `text-cli`). When you see `import x from './foo.js'` against a `.ts` source, that's intentional.

## Dialect typing (v2 wordlist)

The wordlist uses typed variant buckets — see [ADR-0011](../../docs/adr/0011-typed-variant-fields.md):

```ts
interface WordEntry {
  word: string;
  english: string;
  dialect: 'badiu' | 'sanpajudu' | 'common';
  dialect_variants: { badiu: string[]; sanpajudu: string[] };
  orthographic_variants: string[];
  synonyms: string[];
  // ...
}
```

- **dialect_variants** — the same word's spelling in the other dialect.
- **orthographic_variants** — accent/spelling variations within the same dialect.
- **synonyms** — related words; not surfaced through the linter.
