# Skrebe — UI Kit

Recreation of the Skrebe markdown translation editor (English → Kriolu, ALUPEC orthography).

## Components

- `Header.jsx` — sticky header with brand mark, nav (My drafts / Word list / Papia), `⌘K` hint, avatar.
- `DraftsList.jsx` — `My drafts` index. `<DraftCard>` is the hairline-border, hover-lift card pattern used throughout the app.
- `Editor.jsx` — three-tab editor (English / Kriolu / Preview) with right-side lint + glossary panel. Demonstrates lint-policy chips (Must/Should/Avoid) and the "Saved locally" pattern.
- `App.jsx` — wires Header → DraftsList ↔ Editor as a click-thru.

## How to run

Open `index.html` directly. Components communicate via `window` globals (Babel scope per-file).

## Source

Derived from `packages/skrebe-web/src/components/` and `packages/skrebe-web/src/app/page.tsx`.
