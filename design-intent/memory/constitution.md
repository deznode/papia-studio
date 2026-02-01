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
| Frontend | Next.js 15.1 (App Router) | `packages/skrebe-web` |
| UI | React 19 (strict mode) | TypeScript 5.7, `@/*` path alias |
| Styling | Tailwind CSS v4.0 | `oklch()` tokens, `@theme inline`, `@custom-variant dark` |
| Editor | CodeMirror 6 | Extensions, decorations, tooltips, lint marks |
| Icons | Lucide React | SVG icon library |
| Shared | `@papia/text-core` | Build first: `pnpm build:core` |
| Storage | Dexie 4.2 (IndexedDB) | Local-first, `.papia.json` bundles |
| AI | Gemini API | `@google/genai`, translation service |
| Desktop | Electron + electron-vite | Deprioritized per ADR-0007 |
| Backend | Python 3.11+ (uv) | FastAPI (planned), mlx-whisper |

---

## Article III — Design System

> Full specification: [`docs/skrebe/10-product/design-system.md`](../../docs/skrebe/10-product/design-system.md)

**Philosophy:** Obsidian Light + Linear — minimal, distraction-free, content-first.

**Color system:** `oklch()` for perceptual uniformity. Semantic tokens (`--primary`, `--success`, `--warning`, `--destructive`) with paired foreground values. Light/dark mode via `.dark` class.

**Typography:** Inter (sans), JetBrains Mono (mono). 4px spacing scale.

### Existing UI Components

| Component | Variants | Location |
|-----------|----------|----------|
| `Button` | Primary, Secondary, Ghost, Destructive | `components/ui/` |
| `Card` | Default | `components/ui/` |
| `Input` | Default | `components/ui/` |
| `Badge` | Default, Secondary, Outline, Destructive, Success, Warning | `components/ui/` |
| `Spinner` | Default | `components/ui/` |
| `SearchInput` | Default | `components/ui/` |
| `Header` | — | `components/` |
| `Sidebar` | — | `components/` |
| `SplitView` | — | `components/` |
| `EditorView` | — | `components/` |
| `IssuesPanel` | — | `components/` |
| `IssueRow` | — | `components/` |
| `IssuesBadge` | Error, Warning, Info, Success | `components/` |
| `VersionHistoryPanel` | — | `components/` |
| `VersionRow` | — | `components/` |
| `InlineDiff` | — | `components/` |
| `RestoreDialog` | — | `components/` |
| `SaveIndicator` | Saving, Saved, Error | `components/` |
| `AnnotationTooltip` | — | `components/` |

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

| Priority | Focus | Status |
|----------|-------|--------|
| **P0** | Editor works — paste English, translate, edit Kriolu, export | ✅ Complete |
| **P1** | ALUPEC linting + glossary enforcement (Trust Guards) | ✅ Complete |
| **P1** | Version history with snapshots and restore | ✅ Complete |
| **P2** | Translation UI integration (Gemini) | 🔄 In Progress |
| **P2** | Suggestions engine (2-3 alternatives per span) | ⏳ Planned |
| **P3** | Review log + edit tracking | ⏳ Planned |
| **P3** | Segment approvals + translation memory | ⏳ Planned |
| **P4** | Community features, collaboration, accounts | ⏳ Future |

**Copy guidelines:** Community-friendly tone per [`docs/skrebe/10-product/branding.md`](../../docs/skrebe/10-product/branding.md).
- Short verbs: Talk, Write, Fix, Share
- Avoid enterprise words: compliance, workflow, governance
- Reassure: "Your text stays yours"
- ALUPEC is stewardship, not enforcement — frame as "Check my Kriolu" not "Run compliance"

---

## Article IX — Papia ASR Priorities

> **Architecture Note:** Per [ADR-0007](../../docs/adr/0007-asr-web-first-hybrid.md), Papia ASR is now a route within Skrebe (`/papia`), not a separate Electron app. The desktop package is scaffolding-only.

| Priority | Focus | Status |
|----------|-------|--------|
| **P0** | FastAPI HTTP server for transcription | ⏳ Planned |
| **P0** | `/papia` route in Skrebe web app | ⏳ Planned |
| **P1** | Audio recording UI (MediaRecorder API) | ⏳ Planned |
| **P1** | Local backend (mlx-whisper on Apple Silicon) | ⏳ Planned |
| **P2** | Cloud backend (Modal GPU) | ⏳ Planned |
| **P3** | Transcript → Skrebe handoff | ⏳ Future |

---

## Amendments

| # | Date | Change | Rationale |
|---|------|--------|-----------|
| 1 | 2026-01-31 | Updated framework versions (Next.js 15.1, TS 5.7, Dexie 4.2), added Gemini/Lucide, expanded component list to 18, added status tracking to priorities, updated ASR to reflect ADR-0007 web-first pivot | Align constitution with actual implementation after Phase 1 completion |

_To propose an amendment, add a row with the date, change description, and rationale._

---

**Cross-references:**
- Design system: [`docs/skrebe/10-product/design-system.md`](../../docs/skrebe/10-product/design-system.md)
- Branding: [`docs/skrebe/10-product/branding.md`](../../docs/skrebe/10-product/branding.md)
- Glossary: [`docs/glossary.md`](../../docs/glossary.md)
- Dev guide: [`CLAUDE.md`](../../CLAUDE.md)
