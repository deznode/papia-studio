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

- Next.js 15.1 (App Router)
- React 19
- TypeScript 5.7
- Tailwind CSS 4
- @papia-asr/text-core (workspace dependency)

## Scripts

| Command | Description |
|---------|-------------|
| `dev` | Start dev server (port 3001) |
| `build` | Production build |
| `start` | Start production server |
| `lint` | ESLint |

## Related Docs

- Product overview: [/README-SKREBE.md](../../README-SKREBE.md)
- Full documentation: [/docs/skrebe/](../../docs/skrebe/)
- Shared text utilities: [/packages/text-core/](../text-core/)
