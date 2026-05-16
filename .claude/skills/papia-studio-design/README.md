# Papia Studio Design System

> **Bu ta papia. Nu ta skrebe.** — _You speak. We write._

Tools for **Cape Verdean Kriolu (Kabuverdianu)** language preservation. This design system documents the visual language, components, and brand voice across the **Papia Studio** suite.

---

## Products at a glance

| Product          | Tagline                         | What it does                                                                                                                                                                                       |
| ---------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Papia ASR**    | _"Bu ta papia. Nu ta skrebe."_  | Offline speech recognition for Kriolu. Record voice → get text.                                                                                                                                    |
| **Skrebe**       | _"Skrebe Kriolu."_              | Markdown translation editor: English → Kriolu (ALUPEC), with linting & glossary.                                                                                                                   |
| **Papia Studio** | umbrella platform · _Sonu_ mark | Both products together; future home for Glossary, Projects, etc. The studio has its own mark — **Sonu** (speech bubble with waveform + cursor) — that signals the speech-to-text mission directly. |

Both products live in a single Next.js web app (`/skrebe`, `/papia`). The Skrebe editor is the most developed surface; Papia ASR ships as a recording UI that hits a FastAPI/Modal backend.

---

## Source material

This design system is derived from the **`deznode/papia-studio`** monorepo (private). Specifically:

- `packages/skrebe-web/src/app/globals.css` — full token system (oklch, brand themes)
- `docs/skrebe/10-product/design-system.md` — Obsidian + Linear philosophy, type scale, components
- `docs/skrebe/10-product/branding.md` — naming, taglines, voice & tone
- `packages/skrebe-web/src/components/` — React/Tailwind component primitives (Header, Home, FlagBar, PanuDiTerra, RecordingInterface, etc.)
- `packages/skrebe-web/src/app/icon.svg` — Skrebe logo
- `packages/skrebe-web/src/components/icons/PapiaIcon.tsx` — Papia ASR mark

---

## Index

| File                  | What's inside                                                                |
| --------------------- | ---------------------------------------------------------------------------- |
| `README.md`           | this file — context, voice, visual foundations, iconography                  |
| `colors_and_type.css` | drop-in CSS variables (light/dark + 3 brand themes) and semantic type styles |
| `SKILL.md`            | machine-readable entry point for design agents                               |
| `assets/`             | logos, icon SVGs, pattern art (Panu di Terra)                                |
| `fonts/`              | webfont files (Inter, JetBrains Mono)                                        |
| `preview/`            | small HTML cards rendered in the Design System tab                           |
| `ui_kits/skrebe/`     | Skrebe editor recreation — components + index.html                           |
| `ui_kits/papia/`      | Papia ASR recording UI recreation                                            |
| `ui_kits/marketing/`  | papia.studio landing page recreation                                         |

---

## Content fundamentals

### Voice — community-friendly, bilingual, low-pressure

Papia Studio is a **community language tool**, not enterprise software. Copy is short, warm, and respectful of the language being preserved. The brand explicitly avoids "compliance / governance / workflow" register.

**Key moves:**

- **Bilingual title pairs.** The marquee tagline is _"Bu ta papia. Nu ta skrebe."_ (Kriolu) followed by the English explainer _"Tools for Cape Verdean Kriolu — speech, writing, and code."_ This pattern repeats throughout: Kriolu phrase → English clarification.
- **Short verbs over nouns.** "Talk", "Write", "Fix", "Share" — not "Initiate transcription session".
- **"You stay in control."** A repeated promise. Local-first, AI-drafted, human-approved.
- **Encouraging, never demanding.** "Help us improve, word by word." "Suggest a fix." "Try another version."
- **"We" sparingly.** Used to invite participation ("Help us improve") rather than to assert authority.

### Casing & punctuation

- **Sentence case** for buttons, headings, menus. Never `ALL CAPS` except for tiny "section eyebrows" with `tracking-[0.2em]` (e.g. `MY DRAFTS`).
- **Periods in taglines, never in buttons.** _"Bu ta papia. Nu ta skrebe."_ keeps its period — it's a sentence pair. Buttons stay clean: `Make a draft`, `Check my Kriolu`.
- **Em dashes** are the favorite punctuation: `Skrebe — Write Kriolu in ALUPEC`.
- **Smart quotes** (`"…"` and `'`).

### Pronouns — "you" not "user"

Direct address in English (`Your text stays yours`). In Kriolu, prefer the warm _bu/nu_ (you/we) over formal _abo_. The phrase _"Kriolu é nos. Nu skrebe."_ ("Kriolu is ours. We write.") captures the tone exactly.

### Button labels — community translation

The codebase explicitly substitutes warmer phrases:

| ❌ Tool-y         | ✅ Skrebe                    |
| ----------------- | ---------------------------- |
| Translate         | **Make a draft**             |
| Regenerate        | **Try another version**      |
| Run checks        | **Check my Kriolu**          |
| Export            | **Save & share**             |
| Glossary          | **Word list** / **My words** |
| Start recording   | **Start talking**            |
| Submit correction | **Suggest a fix**            |

### Emoji & ornamentation

**Emoji are not part of the brand voice.** The codebase uses lucide-react icons exclusively in UI; emoji appear only in informal docs (CHANGELOG, internal notes) and never in the product surface. Don't add them.

### Examples to imitate

> _Bu ta papia. Nu ta skrebe._ — Tools for Cape Verdean Kriolu — speech, writing, and code.

> _Skrebe — Kriolu é nos. Nu skrebe._

> Speak Kriolu. Papia turns it into text.

> Press Space or Enter to start recording • Esc to cancel

> Translate from English, then polish the Kriolu in a friendly editor.

---

## Visual foundations

### Brand hierarchy

```
Papia Studio · Sonu               (umbrella)
   ├── Skrebe · pencil-tip K      (product)
   ├── Papia ASR · Sonu reused    (product — same mark as umbrella)
   └── Dictionary · book chip     (product)
```

The umbrella mark (Sonu) sits above. **Skrebe carries its own product mark; Papia ASR adopts Sonu** because the waveform-in-bubble already says what ASR does — using a different mark would split the signal. The Dictionary and developer tools (papia CLI, VS Code ext, cspell-kea) keep their existing chips.

This is a **minimal, additive** hierarchy: one umbrella mark, two distinct product marks, several utility chips. No re-skinning of existing components, no new color tokens.

### Philosophy: Obsidian Light + Linear

Content-first, keyboard-native, minimal chrome. Hierarchy is built from spacing and weight, not borders and color blocks. Most surfaces are pure white (or pure dark) with hairline borders and barely-there shadows.

### Color

- **Token system:** every color is `oklch()` — perceptually uniform, easy to manipulate (the codebase uses `oklch(from var(--primary) l c h / 0.04)` for subtle tints).
- **Three foreground steps** (`foreground` → `foreground-muted` → `foreground-faint`) and **three background steps** (`background` → `background-secondary` → `background-tertiary`). Hierarchy comes from this 3-step ladder, not from invented mid-tones.
- **Primary is blue** at hue 264 (Skrebe Classic) or 260 (DezNode brand). Brand-themed accents use **gold** at hue 80–90 — a nod to the Cape Verde flag's gold star.
- **CV flag colors are reserved for the FlagBar component.** A 4 : 1 : 1 strip of blue / gold / red sits at the bottom of the page in the _Kabuverdianu_ brand theme. Red is **never** used for functional UI (errors stay at hue 27, distinct from flag red at hue 25).
- **Four brand themes** swap accent and pattern intensity: `classic` (neutral), `deznode` (corporate blue), `kabuverdianu` (full cultural — gold rings, flag bar, larger radius), `atlantic` (ocean teal-shifted).

### Typography

- **Inter** for everything (sans). System fallbacks: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto`.
- **JetBrains Mono** for code, transcripts, and fix suggestions.
- Type scale runs `12 / 14 / 16 / 18 / 20 / 24px` — small, dense, calm. Body is 16px / 1.5. Editor text is mono.
- **Tracking** is the secret sauce: section eyebrows use `tracking-[0.2em] uppercase text-xs` (`MY DRAFTS`); page titles use `tracking-tight font-bold`.

### Wordmark + flag-bar — a product-home pattern

The bold wordmark with a 4 : 1 : 1 blue / gold / red bar underneath — already shipped on the Skrebe drafts home — is now a system used on every product-home / hero surface.

**Spec:**

- Wordmark: `Inter` `weight: 800`, `letter-spacing: -0.04em`, body-foreground color.
- Optional accented split (`Papia Studio`, `Papia ASR`): leading word at weight 800, trailing word at weight 500 and `--foreground-muted`.
- Flag bar: width-match to the wordmark, height = `font-size × 0.08` (3px floor). 4 : 1 : 1 ratio, hard-pulled from `--flag-blue`, `--flag-gold`, `--flag-red`. Tiny `border-radius: 1px` to soften print artifacts.
- Optional subtitle below at `font-size × 0.22` in `--foreground-muted`.

**Reserved for product-home / hero moments only.** Never headers or chrome — those keep the compact chip + wordmark lockup. The bar's red continues to obey the FlagBar reservation: never functional UI.

### Spacing & rhythm

4px base unit. Common values: `4, 8, 12, 16, 24, 32, 48`. Page gutters are generous (`max-w-5xl mx-auto px-4 sm:px-6`). Cards have `p-6` internal padding and `gap-5` between siblings on grids.

### Borders, radius, shadows

- **Borders are hairlines** — `1px solid var(--border)` at oklch 0.922 (light). Almost never visible at a glance.
- **Radius scale ties to a single `--radius` token** (default `0.375rem` / 6px; `0.625rem` in the Kabuverdianu theme). Computed: `sm = radius - 2`, `md = radius`, `lg = radius + 2`, `xl = radius + 6`.
- **Shadows are barely-there.** `--shadow-sm: 0 1px 2px oklch(0 0 0 / 0.05)`. Cards lift on hover by adding `shadow-md` (still a 4–6px blur).
- **No drop shadows on text. No glows. No gradient borders.**

### Backgrounds & textures

- **Pure white / pure dark** by default. No gradients on full surfaces.
- **Panu di Terra** — the signature texture. A **diamond-and-dot SVG pattern** evoking traditional Cabo Verdean weaving, tiled at 60×60px and rendered as a `position: fixed inset-0 z-0` background. **Invisible by default** (stroke and dot tokens are `transparent`); brand themes activate it at 3–7% opacity. Never overlays content — sits behind everything.
- **No imagery in chrome.** Photos appear only in editorial/marketing contexts (we have no product imagery in the codebase yet — placeholders intentionally).

### Animation & motion

- **Fast and subtle.** Color/opacity transitions at 150ms ease; transform at 200ms ease-out; layout at 300ms ease-in-out.
- **No bounces, no springs.** The codebase does not use Framer Motion or Popmotion in the editor.
- **Two signature animations:**
  1. **`sonu-live`** — the umbrella mark's listening state. Five waveform bars bob on staggered intervals (1.20s → 1.80s, ease-in-out), gold cursor blinks on a 1.1s `steps(1)` interval. Used on the Papia ASR record button, splash screens, and any global "listening" indicator. The mark IS the indicator IS the button.
  2. **`recording-pulse`** — kept as a secondary state. A 2s scale + box-shadow ripple at the destructive (red) hue. Used on the active stop-recording control inside the recorder.

  Both disabled under `prefers-reduced-motion` (replaced with static states).

- **Tooltip fade-in** is 150ms with a 4px upward translate.

### Hover & press states

- **Hover:** background shifts from `--background` to `--background-tertiary`. Text shifts from `--foreground-muted` to `--foreground`. Buttons swap from `--primary` to `--primary-hover` (~6% darker in light mode, lighter in dark mode).
- **Focus:** 2px ring at `--ring` (= primary blue) with a 2px offset to the background. **Never relies on color alone.**
- **Press:** subtle `active:scale-[0.98]`. No depression shadows.

### Transparency & blur

- The sticky app header uses `bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60` — 60% opacity behind a backdrop blur, falling back to 95% solid on browsers without filter support.
- Tag/badge backgrounds are a **single primary at low alpha** (`oklch(from var(--primary) l c h / 0.04)`) — the `from` syntax keeps them in lock-step with the live theme.
- **No frosted glass cards.** Blur is only used in chrome (header, popovers).

### Cards

A Skrebe card is: `bg-card border border-border rounded-xl p-6 shadow-sm`. On hover: `border-primary/30 bg-background-secondary shadow-md`. The hover changes the _border_, not the background drastically — feels like a hairline glow.

### Layout rules

- **Single max-width column.** `max-w-5xl mx-auto` for app surfaces; `max-w-4xl` for marketing hero. No multi-column dashboards.
- **Sticky header at `h-14`** with hairline bottom border.
- **Mobile FAB** for primary actions (`fixed right-6 bottom-6 z-30 h-14 w-14 rounded-full`).
- **Keyboard hints visible.** _"Press Space or Enter to start recording • Esc to cancel"_ — every interactive surface tells you its keys.

---

## Iconography

**Library:** [`lucide-react`](https://lucide.dev) — one CDN-friendly icon family used everywhere in the codebase. Stroke-based, 1.5–2px weight, rounded line caps. We mirror that style in this design system. Lucide is loaded from `unpkg` in the UI kits.

**Custom marks:** Three hand-built SVGs in `assets/`. All share construction rules — 32×32 frame, `rx=7`, white linework on blue (or blue on white), single gold accent in the upper-right quadrant.

- **Papia Studio · Sonu** (`assets/sonu-icon.svg`) — the **umbrella mark**. A speech bubble holding a waveform, a `>` chevron, and a gold cursor block. Reads as "speech becomes text" in one tile. Two variants ship: a solid blue chip for headers / chips / favicons, and an outline form (`assets/sonu-icon-outline.svg`) for marketing heroes and dark backgrounds. The animated variant (`assets/sonu-icon-live.svg`) is reserved for active-listening states.
- **Skrebe** (`assets/skrebe-icon.svg`) — a stylized **K** in white-on-blue with a small **gold diamond** at the K's junction (the diamond echoes the _Panu di Terra_ motif). Stays as the Skrebe product mark inside Skrebe surfaces.
- **Papia ASR** — now uses the Sonu mark as its product chip. The waveform-in-bubble is exactly what Papia ASR does, so unifying the two prevents the umbrella and the product from competing visually. The older 10-dot ring (`assets/legacy/papia-icon-v1.svg`) is preserved for reference.

**Pattern art:**

- **Panu di Terra** (`assets/panu-di-terra.svg`) — diamond-and-dot tile, tokenized via `--panu-stroke` and `--panu-dot` so it's invisible in Classic and visible in cultural themes.
- **CV Flag Bar** — a 4 : 1 : 1 horizontal strip in `--primary` (blue) / `--accent` (gold) / hardcoded `oklch(0.55 0.2 25)` (red). Used as a 1px decorative rule, **never** as a button/border accent.

**Inline SVGs** appear inside individual components (search glass, trash, clock, plus) — these are 24×24, stroke 1.5–2, currentColor. They were inlined for tree-shaking but match Lucide's style closely.

**No emoji. No icon font. No raster icons.** PNG/JPEG appears only when displaying user-uploaded audio waveforms (rendered live to canvas).

---

## Themes

Four brand themes ship in the codebase, all toggled via `[data-brand="…"]` plus an optional `.dark` class:

| Theme               | Use case                    | Notable swaps                                                             |
| ------------------- | --------------------------- | ------------------------------------------------------------------------- |
| `classic` (default) | Skrebe local-first, neutral | Pure neutral backgrounds, panu invisible, radius 6px                      |
| `deznode`           | Corporate / DezNode-branded | Blue-tinted neutrals (hue 260), gold accent at 0.025 panu                 |
| `kabuverdianu`      | Full cultural celebration   | Same blue + gold but louder panu (5–7%), **flag bar footer**, 10px radius |
| `atlantic`          | Ocean-inspired alt          | Teal-shifted hue 220, warm gold foreground tint in dark                   |

---

## Notes & substitutions

- **Fonts.** Inter and JetBrains Mono ship as Google Fonts in this design system (the source repo references them by name only). UI kits load them from Google Fonts via `<link>`. **Flag for review:** if Papia Studio licenses self-hosted weights, swap `<link>` tags for `@font-face`.
- **Lucide-react** loads from `https://unpkg.com/lucide@latest/dist/umd/lucide.js` in the UI kits (the original app uses the React package — we use the UMD build to stay framework-free).
- **Component recreations are cosmetic.** They don't talk to a real ASR backend or IndexedDB; they're click-throughs.
- **The umbrella mark (Sonu) is the only addition to the brand system since v1.** Color tokens, type, spacing, radius, shadow values, voice & tone, and the Skrebe mark are unchanged.
