# @papia/skrebe-editor — developer guide & playground

A Vite app that consumes the **built** `@papia/skrebe-editor` package exactly
like an external embedder (its `exports` map → `dist/`, `styles.css`, and
react/CodeMirror as peer deps). It serves two purposes:

1. **Developer guide** — a live `<SkrebeEditor>` playground (controls drive the
   real component; a copy-paste snippet stays in lockstep) plus install, props
   reference, integration recipes, and theming sections.
2. **Embeddable-contract gate** — the Playwright suite asserts the component
   behaves correctly in a real browser (skrebe-web consumes the
   `useSkrebeController` hook, not `<SkrebeEditor>`, so this is the component's
   only end-to-end coverage).

## Run it

```bash
# from the repo root
pnpm install

# live guide in a browser (rebuilds the package, serves :5180)
pnpm dev:editor-harness

# the gate (builds the package, starts Vite, runs Playwright)
pnpm test:editor-harness

# the pure-builder unit tests
pnpm --filter @papia/skrebe-editor-harness test
```

## What the gate asserts

| Test                                   | Requirement |
| -------------------------------------- | ----------- |
| styled from styles.css alone           | FR-009      |
| typing flows through onBundleChange    | FR-002      |
| unchecking flags narrows the surface   | FR-004      |
| all flags off → no sidebar             | layout      |
| AI affordance presence-driven          | FR-006      |
| monolingual → single pane, no divider  | layout      |
| dark theme wraps in .dark              | theming     |
| ref captures/restores view state       | FR-003      |
| live snippet tracks the controls       | lockstep    |
| real linter flags forbidden diacritics | lint path   |
