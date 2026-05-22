# @papia/cspell-kea (archived — internal build artifact)

> **No longer published to npm.** The last published version is `2.0.2` (2026-05-15). It remains installable from the npm registry but no future versions will be cut. See [ADR-0018](https://github.com/deznode/papia-studio/blob/main/docs/adr/0018-sunset-cspell-kea-npm-publication.md) for the full reasoning.

CSpell-compatible **Cape Verdean Kriolu** (Kabuverdianu, ISO 639-3 `kea`) dictionary, generated from the `@papia/text-core` ALUPEC wordlist (3267 entries). Inside the Papia Studio monorepo, `packages/cspell-kea/kea.txt` is consumed at build time by `packages/vscode-papia/scripts/bundle-cspell-kea.mjs` and shipped inside the `vscode-papia` `.vsix`.

## Looking for…

- **Kriolu spell-check in VS Code / Cursor?** Install [`vscode-papia`](https://github.com/deznode/papia-studio/tree/main/packages/vscode-papia) (sideload `.vsix` from [GitHub Releases](https://github.com/deznode/papia-studio/releases)). It bundles this dictionary internally and registers it with the `streetsidesoftware.code-spell-checker` extension automatically — no `.cspell.json` setup needed.
- **Kriolu validation in CI or terminal?** Install [`@papia/text-cli`](https://www.npmjs.com/package/@papia/text-cli) and run `papia lint`. It enforces the full ALUPEC orthography rule set (digraphs, forbidden diacritics, conjunction rules, false friends like `mas`/`ma`, `nau` crossover detection), not just wordlist membership.

## Why was it sunset?

The package was created under the mistaken belief that npm publication was the only way to integrate a Kriolu dictionary with the cSpell VS Code extension. The extension actually exposes a public `registerConfig()` API used by ~50 official companion language extensions; `vscode-papia@0.3.2` now uses that API, removing the need for npm-based distribution. With no observed external consumers and `@papia/text-cli` serving the CI use case more completely, the npm channel has no remaining purpose. Full reasoning in [ADR-0018](https://github.com/deznode/papia-studio/blob/main/docs/adr/0018-sunset-cspell-kea-npm-publication.md).

## Regeneration (internal)

The dictionary file lives in this directory as a build artifact for `vscode-papia`. To refresh it after a wordlist update:

```sh
pnpm -C packages/text-core build:cspell-dict
```

This reads `packages/text-core/src/alupec/alupec-wordlist.json` and rewrites `kea.txt`. The next `vscode-papia` build picks up the updated bytes automatically via its `prebuild` step.
