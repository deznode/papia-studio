# Constitution — Papia Studio

The governing principles for all design and development work across the Papia Studio suite.

---

## Preamble

Papia Studio is a suite of tools for Cape Verdean Kriolu language preservation:

- **Papia ASR** — Offline speech recognition for Kriolu (Brava dialect)
- **Skrebe** — Markdown translation editor for English → Kriolu (ALUPEC)

Every decision — code, design, copy — serves a single mission: **help people speak, write, fix, and share Kriolu text.**

---

## Article I — Simplicity

1. **Content-first.** The UI fades into the background; text is the hero.
2. **Keyboard-native.** Every action must be accessible via keyboard.
3. **Minimal chrome.** Reduce visual noise — fewer borders, subtle shadows, generous whitespace.
4. **Language preservation lens.** Before adding any UI element, ask: _"Does this help someone write, fix, or share Kriolu text?"_ If not, don't build it.
5. **No over-engineering.** Three similar lines of code are better than a premature abstraction. Build for the current task, not hypothetical futures.

---

## Article II — Framework Standards

| Layer | Technology | Notes |
|-------|-----------|-------|
| Frontend | Next.js 15 (App Router) | `packages/skrebe-web` |
| UI | React 19 (strict mode) | TypeScript strict, `@/*` path alias |
| Styling | Tailwind CSS v4 | `oklch()` tokens, `@theme inline`, `@custom-variant dark` |
| Editor | CodeMirror 6 | Extensions, decorations, tooltips |
| Shared | `@papia/text-core` | Build first: `pnpm build:core` |
| Storage | Dexie (IndexedDB) | Local-first, `.papia.json` bundles |
| Desktop | Electron + electron-vite | Papia ASR only |
| Backend | Python 3.11+ (uv) | ZeroMQ inference server |

---

## Article III — Design System

> Full specification: [`docs/skrebe/10-product/design-system.md`](../../docs/skrebe/10-product/design-system.md)

**Philosophy:** Obsidian Light + Linear — minimal, distraction-free, content-first.

**Color system:** `oklch()` for perceptual uniformity. Semantic tokens (`--primary`, `--success`, `--warning`, `--destructive`) with paired foreground values. Light/dark mode via `.dark` class.

**Typography:** Inter (sans), JetBrains Mono (mono). 4px spacing scale.

### Existing UI Components

| Component | Variants | Location |
|-----------|----------|----------|
| `Button` | Primary, Secondary, Ghost | `packages/skrebe-web` |
| `Card` | Default | `packages/skrebe-web` |
| `Input` | Default | `packages/skrebe-web` |
| `Badge` | Default (pill) | `packages/skrebe-web` |
| `Spinner` | Default (animate-spin) | `packages/skrebe-web` |
| `SearchInput` | Default | `packages/skrebe-web` |

All new UI must use existing tokens. Never introduce raw color values — always reference `var(--token)` or Tailwind utility classes mapped via `@theme inline`.

---

## Article IV — Code Quality

| Domain | Tool | Config |
|--------|------|--------|
| TypeScript | ESLint | Strict mode, React 19 rules |
| Python | Ruff | Rules: E, F, I, UP, B, SIM. Line length 100 |
| Python types | mypy | Strict |
| Components | PascalCase | File and export names |
| Hooks | camelCase | `use` prefix |

---

## Article V — Monorepo Workflow

**Package managers:** pnpm (JS/TS) + uv (Python)

**Build order:** Always build shared packages first:
```bash
pnpm build:core    # text-core — required before skrebe-web
```

**Key commands:**
```bash
pnpm dev           # Electron app (Papia ASR)
pnpm dev:web       # Next.js app (Skrebe) — port 3001
pnpm lint          # ESLint + Ruff
pnpm test          # pytest
```

---

## Article VI — UI Quality

1. **Obsidian Light + Linear aesthetic.** Clean, professional, markdown-native feel.
2. **oklch() required.** All colors use `oklch()` for perceptual uniformity.
3. **Dark mode via `.dark` class.** Every component must work in both modes.
4. **Keyboard navigation.** Tab order follows visual flow. All actions keyboard-accessible.
5. **Accessibility.** WCAG 2.1 AA minimum. 4.5:1 contrast for text, 3:1 for UI components.
6. **Motion.** Purposeful transitions (150ms colors, 200ms transforms). No gratuitous animation.

---

## Article VII — Security

1. **No secrets in commits.** Never commit `.env`, API keys, or credentials.
2. **Sanitize IPC paths.** All Electron IPC file paths must be validated and sandboxed.
3. **Local-first by default.** User data stays on the device unless explicitly exported.
4. **Validate at boundaries.** Trust internal code; validate user input, external APIs, and file imports.

---

## Article VIII — Skrebe Priorities

| Priority | Focus |
|----------|-------|
| **P0** | Editor works — paste English, translate, edit Kriolu, export |
| **P1** | ALUPEC linting + glossary enforcement (Trust Guards) |
| **P2** | Suggestions engine + version snapshots |
| **P3** | Segment approvals + translation memory |
| **P4** | Community features, collaboration, accounts |

**Copy guidelines:** Community-friendly tone per [`docs/skrebe/10-product/branding.md`](../../docs/skrebe/10-product/branding.md).
- Short verbs: Talk, Write, Fix, Share
- Avoid enterprise words: compliance, workflow, governance
- Reassure: "Your text stays yours"
- ALUPEC is stewardship, not enforcement — frame as "Check my Kriolu" not "Run compliance"

---

## Article IX — Papia ASR Priorities

| Priority | Focus |
|----------|-------|
| **P0** | Record audio → transcribe to text |
| **P1** | Offline-first (mlx-whisper on Apple Silicon) |
| **P2** | Edit/correct transcription output |
| **P3** | Platform optimization (faster-whisper fallback, model selection) |

---

## Amendments

| # | Date | Change | Rationale |
|---|------|--------|-----------|
| — | — | — | — |

_To propose an amendment, add a row with the date, change description, and rationale._

---

**Cross-references:**
- Design system: [`docs/skrebe/10-product/design-system.md`](../../docs/skrebe/10-product/design-system.md)
- Branding: [`docs/skrebe/10-product/branding.md`](../../docs/skrebe/10-product/branding.md)
- Glossary: [`docs/glossary.md`](../../docs/glossary.md)
- Dev guide: [`CLAUDE.md`](../../CLAUDE.md)
