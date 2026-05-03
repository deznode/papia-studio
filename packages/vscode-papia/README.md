# vscode-papia

Inline ALUPEC orthography linting for Cape Verdean Kriolu inside VS Code and Cursor.

> **Status:** scaffold. Full feature set lands across Waves 2-5 of spec
> [`031-adr0012-phase2-vscode`](../../arkhe/specs/031-adr0012-phase2-vscode/).

## What it does

Lints `.md` and `.mdx` files for ALUPEC orthography violations using
`@papia/text-core` and surfaces results as VS Code diagnostics.
Quick-fix code actions and an LLM-backed `suggest` command land in Wave 3.

## Install (sideload)

Once a `.vsix` artifact is published (Wave 5), install it via:

```sh
code --install-extension vscode-papia-<version>.vsix
```

## Development

```sh
pnpm install
pnpm -C packages/vscode-papia build
pnpm -C packages/vscode-papia test
```

Press `F5` from VS Code at the package root to launch an Extension Development Host
once the esbuild config (T-24) is in place.
