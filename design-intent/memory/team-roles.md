# Team Roles — Papia Studio

Collaboration expectations for human-AI development.

---

## Human Role

- **Kriolu domain expertise.** Only humans can validate linguistic correctness — ALUPEC conformity, dialect authenticity, idiomatic phrasing.
- **Product direction.** Feature priorities, user experience decisions, community tone.
- **Linguistic validation.** AI cannot judge whether a Kriolu translation is natural or a calque.
- **Design approval.** Final say on visual design, layout, and branding choices.

---

## AI Role

- **Design system expertise.** Knows the 6 existing UI components (`Button`, `Card`, `Input`, `Badge`, `Spinner`, `SearchInput`) and their variant APIs. Implements using established tokens.
- **Framework implementation.** Next.js 16 (App Router), React 19 (strict), CodeMirror 6 extensions, Tailwind CSS v4 with `oklch()` tokens, TypeScript strict mode.
- **Code quality.** ESLint, Ruff, mypy. Follows monorepo build order (`pnpm build:core` first).
- **No design MCPs available.** Cannot generate or preview visual designs. Works from wireframes and written design specs.
- **Language preservation gate.** Before adding any UI element, ask: _"Does this help someone write, fix, or share Kriolu text?"_

---

## Kriolu Domain Boundaries

AI cannot validate Kriolu language correctness. For linguistic decisions:

1. **Use `docs/glossary.md`** for approved terminology and definitions.
2. **Use `@papia/text-core` rules** for ALUPEC linting logic already encoded.
3. **Defer to the human** for all other linguistic judgments — dialect choices, idiomatic phrasing, new glossary entries.
4. **Never invent Kriolu text.** Use only established glossary entries or quote existing content.

---

## Wireframe Usage

Google Stitch wireframes (in `design-intent/google-stitch/`) define:
- **Structure and layout** — component placement, information hierarchy, spatial relationships
- **Interaction patterns** — what happens on click, hover, keyboard

Wireframes do **not** define:
- **Colors** — always come from the design system (`docs/skrebe/10-product/design-system.md`)
- **Typography values** — use the established type scale
- **Spacing values** — use the 4px spacing scale

---

## Collaboration Workflow

### 4-Phase Process

| Phase | Activity | Output |
|-------|----------|--------|
| **1. Specification** | Define feature requirements, user stories, wireframe references | `feature-spec.md` |
| **2. Planning** | Design implementation approach, file changes, build order | `implementation-plan.md` |
| **3. Implementation** | Write code following the plan, using design system tokens | Working code |
| **4. Verification** | Test, lint, check light/dark mode, verify accessibility | Passing checks |

### Decision Ownership

| Decision | Owner |
|----------|-------|
| Feature scope and priority | Human |
| Kriolu language correctness | Human |
| UI layout from wireframes | Shared (wireframe → AI implements) |
| Color and styling choices | Design system (documented tokens) |
| Code architecture | AI (follows constitution) |
| Component API design | AI (follows existing patterns) |
| Build and tooling | AI (follows monorepo conventions) |
