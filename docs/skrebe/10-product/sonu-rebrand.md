# Handoff · Papia Studio rebrand (Sonu)

A small, additive rebrand for the Papia Studio umbrella. Introduces one new mark (**Sonu**) and systematizes one pattern that already ships (the **wordmark + flag-bar**). Everything else stays.

---

## About these files

The HTML files in this bundle are **design references**, not production code to copy directly. They are interactive prototypes built in plain HTML + React-via-Babel so you can preview every surface and inspect any element. **Recreate them inside `packages/skrebe-web/`** (Next.js + Tailwind, the existing app environment) using the codebase's established patterns — `lucide-react` icons, `oklch()` tokens from `globals.css`, the existing component file structure under `src/components/`.

The `examples/` folder contains TypeScript component sketches that follow the conventions in `packages/skrebe-web/src/components/icons/PapiaIcon.tsx`. They are starting points — adapt to your linting / styling rules.

---

## Fidelity

**High-fidelity.** All colors, type, spacing, and component geometry are final. The mark SVGs are pixel-defined and ready to ship. Treat the HTML prototypes as the visual contract; recreate pixel-for-pixel in the codebase.

---

## What changes · three things

| #      | Change                                                  | Where                                                                                                                                                                   | Why                                                                                                                                                                  |
| ------ | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **01** | Introduce **Sonu** as the umbrella mark                 | `packages/skrebe-web/src/app/icon.svg` (the favicon), the Papia Studio landing header, OG cards, the parent footer                                                      | Today the Skrebe `K` is doing umbrella duty even though it's a sub-product. Sonu means "speech-becomes-text" — exactly what Papia Studio does.                       |
| **02** | **Replace the Papia ASR mic surface** with a live Sonu  | `packages/skrebe-web/src/components/RecordingInterface.tsx` (or equivalent) — replace the waveform-row indicator AND the blue mic button with one animated `<SonuLive>` | One element doing three jobs (mark, indicator, button) instead of two competing affordances.                                                                         |
| **03** | **Extend the `Skrebe` + flag-bar wordmark** to a system | New `<WordmarkWithFlag>` component, used on Papia ASR product page + a Papia Studio brand page                                                                          | The bold wordmark with the 4:1:1 blue/gold/red rule on the Skrebe drafts home is the strongest brand asset in the live app — extending it locks the family together. |

## What does NOT change

- **Skrebe's `K` mark** stays inside Skrebe (sidebar, drafts cards, editor chrome). Translators have it memorized; no churn.
- **Top-nav vocabulary** (pill buttons with icon + label, current page highlighted with `--primary-muted` background).
- **Color tokens & type** — every value is already in `globals.css`. No new tokens introduced.
- **The `--flag-blue` / `--flag-gold` / `--flag-red` reservation** — still FlagBar / WordmarkWithFlag only. Never functional UI.
- **The Dictionary, papia CLI, VS Code extension, cspell-kea cards** on the landing keep their existing chips.

---

## Sonu A vs Sonu D — when to use which

Both variants are exported. **They are the same mark in two postures.**

|                       | **Sonu A — Outline**                                                                                                   | **Sonu D — Solid chip**                                                       |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| File                  | `assets/sonu-mark-a.svg`                                                                                               | `assets/sonu-mark-d.svg`                                                      |
| Variant prop          | `variant="outline"`                                                                                                    | `variant="solid"` (default)                                                   |
| Fill                  | None — strokes use `currentColor`                                                                                      | Filled blue tile `#2B4ACB`, white internals                                   |
| Inherits theme color? | Yes — colour any way you want via CSS                                                                                  | No — locked to brand blue                                                     |
| Best at scale         | 64px+ (waveform reads clearly)                                                                                         | 16–48px (silhouette holds at favicon size)                                    |
| **Use for**           | Hero illustrations, recording surface (live), splash, animated states, dark backgrounds where you want it in flag-gold | Top-left header chip, favicon, OG card mark, app-launcher tile, product cards |

**Rule of thumb:** if you can see the bubble outline at the size you're rendering at, use A. If the mark needs to read as "a tile" alongside other product chips, use D.

**Specifically in your app:**

- `app/icon.svg` (favicon) → **D** (cleaner at 32×32, 16×16)
- Top-left of papia.studio → **D** (matches the chip language of the product cards)
- Papia ASR recording surface (the big one in the middle) → **A** (gets the live animation; outline reads at large scale)
- OG share cards → **D** on light backgrounds, **A** in flag-gold on the dark variant
- Splash screen → **A** (animated)

---

## Files in `assets/`

| File              | What it is                                                                                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `sonu-mark-a.svg` | Outline mark, 64×64 viewBox. Uses `currentColor` so it inherits theme. Gold cursor block uses `var(--accent, #E5A83B)`.      |
| `sonu-mark-d.svg` | Solid chip variant — hardcoded brand blue background, white internals. Same 64×64 viewBox.                                   |
| `sonu-live.svg`   | Animated version of A with a `<style>` block (waveform bobs, gold cursor blinks at 1.1s). Respects `prefers-reduced-motion`. |

All three SVGs are clean — no embedded raster, no inline styles outside the `<style>` block in `sonu-live.svg`, no third-party fonts.

## Files in `examples/`

TypeScript React components matching the codebase's existing icon component style. Rename `.tsx.example` → `.tsx` and drop into `packages/skrebe-web/src/components/icons/`:

- `SonuMark.tsx.example` — both variants (outline + solid) in one component with a `variant` prop.
- `SonuLive.tsx.example` — animated mark with `paused` and `accent` props. Wraps the same SVG with CSS keyframes inline; respects `prefers-reduced-motion`.
- `WordmarkWithFlag.tsx.example` — the bold wordmark + 4:1:1 flag-bar treatment. Used on product-home pages only.
- `RecordButton.tsx.example` — example of integrating `SonuLive` into the Papia ASR recording surface. Replaces the existing mic button; keep keyboard handlers and Whisper pipeline as-is.

---

## Design tokens used

All values are already in `packages/skrebe-web/src/app/globals.css` — no new tokens required.

| Purpose                           | Token                    | Hex (light)                       |
| --------------------------------- | ------------------------ | --------------------------------- |
| Marks (outline mode), CTAs        | `--primary`              | `#2B4ACB` (oklch 0.546 0.245 264) |
| Gold cursor block, accents        | `--accent`               | `#E5A83B` (oklch 0.679 0.181 68)  |
| FlagBar / WordmarkWithFlag · blue | `--flag-blue`            | `#2B4ACB`                         |
| FlagBar / WordmarkWithFlag · gold | `--flag-gold`            | `#E5C24B`                         |
| FlagBar / WordmarkWithFlag · red  | `--flag-red`             | `#C0392B`                         |
| Body                              | `--foreground`           | `#1F1F1F`                         |
| Muted body                        | `--foreground-muted`     | oklch(0.45 0 0)                   |
| Card bg                           | `--card`, `--background` | `#FFFFFF`                         |
| Card bg secondary                 | `--background-secondary` | oklch(0.985 0 0)                  |
| Border                            | `--border`               | oklch(0.922 0 0)                  |

**Typography**

- Sans (everything): `Inter` 400/500/600/700/800.
- Mono (transcripts, code glyphs, kbd chips): `JetBrains Mono` 400/500/600.
- Wordmark uses `800` weight + `-0.04em` letter-spacing.
- Italic taglines (`Bu ta papia. Nu ta skrebe.`) use `Inter` italic at the normal body weight.

**Spacing** — existing 4px base scale (`--space-*` tokens). No new values.

**Radius** — existing `--radius` (6px classic) / `0.625rem` Kabuverdianu. Sonu D's 13/64 = ~20% — works out to `--radius-xl` at small sizes.

---

## Screens to update

### 1 · Papia Studio landing (`/` on `papia.studio`)

- **Top-left lockup:** replace `<SkrebeIcon>` with `<SonuMark variant="solid" size={28} />` followed by the existing `Papia Studio` text. Same gap, same alignment.
- **Papia ASR product card:** swap the chip icon from the existing waveform mark to `<SonuMark variant="solid" size={32} />`. Add a small "New mark" badge for one release cycle if you like.
- **Footer FlagBar:** keep as-is. Already in spec.
- **(Optional)** Above the product grid, add a `<WordmarkWithFlag accent="Papia" word="Studio" size={64} subtitle="Tools for Cape Verdean Kriolu" />`. Replaces the current centered tagline `<h1>` with the brand wordmark treatment used on Skrebe home. Skip if you'd rather keep the tagline-as-headline.

### 2 · Papia ASR recording surface (`/papia`)

- **Top-center brand lockup:** swap the small Papia waveform chip for `<SonuMark variant="solid" size={28} />`. Keep "Papia ASR" text and the nav-row beside it exactly as is.
- **Central mic UI:** replace the boxed waveform indicator + circular blue mic button with one `<RecordButton state={state} onToggle={toggleRecord} />`. State machine stays identical (`idle` / `recording` / `processing`).
- **Microcopy:** `Start recording` → `Start talking` is optional but matches the warmer voice you already use elsewhere (`Make a draft`, `Check my Kriolu`).

### 3 · Skrebe surfaces

- **No mark changes.** Sidebar `K`, drafts home wordmark, editor split — all stay.
- **Top-nav** stays. Whether the sidebar's bottom-left profile-pill remains user-name-only or grows to include "Joaquim Costa · SIGN OUT" is unrelated to this rebrand.

### 4 · Favicon / app icons

- Replace `packages/skrebe-web/src/app/icon.svg` with **Sonu D** at the existing dimensions.
- If you ship `apple-touch-icon`s, render Sonu D at 180×180 and 512×512.

---

## Interactions & behavior

### `<SonuLive>`

- **Idle (paused):** mark static, gold cursor visible, no animation.
- **Active:** five waveform bars scale vertically on staggered intervals (1.20s → 1.80s, ease-in-out, infinite). Gold cursor blinks on a 1.1s `steps(1)` interval.
- **Reduced motion:** the `@media (prefers-reduced-motion: reduce)` clause cancels every animation. Mark becomes static; the cursor stays solid.
- **Paused prop:** pauses animation via `animation-play-state: paused` without resetting state.

### Recording state transitions

```
idle ─[click | Space | Enter]→ recording
recording ─[click | Space | Esc]→ idle
recording ─[server-stop]→ processing ─[response]→ idle
```

No change to the existing keyboard handlers — they should drive the same state variable that now controls `<RecordButton state={state}>`.

### Hover / focus

- `<RecordButton>` background lifts to `--background-tertiary` on hover (150ms transition). Existing focus-ring (`--ring` at 2px offset) carries over via the button element — don't strip it.
- `<SonuMark>` itself is not interactive; it inherits whatever container handles input.

---

## Assets sourced from this conversation

Everything in `assets/` is new and original to this rebrand. The marks reference existing brand DNA (CV flag colors, the Panu-derived gold accent, the speech-bubble metaphor already implicit in Papia ASR) but introduce no new colors.

**No third-party imagery** is embedded. The keyboard photo from the original brief (the "P" key with CV flag) is **not** used in the rebrand — it can return later as one editorial moment in a marketing landing redesign, but doesn't belong in the brand system itself.

---

## Reference files in this bundle

| File                                   | What it shows                                                                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `Papia Studio Sonu Applied.html`       | **Primary reference.** Before/after for each surface, brand hierarchy diagram, wordmark+flag-bar system. Open this first.             |
| `Papia Studio Sonu Direction.html`     | Deep dive on the Sonu mark itself — four micro-variants, color treatments, size ladder, animation. Open this when picking a variant.  |
| `Papia Studio Brand Explorations.html` | The original six-direction exploration (Sonu, Konversa, Diamanti, Tekla, Pena, Sirkulu) that led to the Sonu pick. Archive / context. |

Open any of these in a browser — they're self-contained and pull fonts from Google Fonts. They reference `design-system/` and the marks/applications JSX files in the same folder, so keep the relative paths intact if you copy them elsewhere.

---

## Implementation order (suggested)

1. **Ship the SVGs and React components** under `packages/skrebe-web/src/components/icons/` and run them through your build to confirm no console warnings.
2. **Replace the favicon** (`icon.svg`) with Sonu D and verify it renders cleanly at 16/32 px in browser tabs.
3. **Update the Papia Studio landing header lockup** and the Papia ASR card icon — smallest visible change, fastest to ship.
4. **Replace the Papia ASR recording surface** with `<RecordButton>`. This is the highest-impact change; test the keyboard handlers and recording state machine end-to-end.
5. **(Optional)** Add `<WordmarkWithFlag>` to the Papia ASR product page and any Papia Studio brand page.

Each step is independent — they don't depend on each other and can ship as separate PRs.

---

## Open questions left for you

These were deliberately not decided in the design — they're either taste or out of scope for this rebrand:

1. **Microcopy on `/papia`** — `Start recording` vs `Start talking`. The latter matches the warmer voice you use in Skrebe.
2. **Should the `Open Skrebe` CTA in the landing header switch to `Open Studio`?** Studio is the umbrella; Skrebe is one product inside it.
3. **Animation on the splash screen** — same recording-style bob, or a slower pulse? I lean slower-pulse so the recording animation stays meaningful.
4. **Sonu's bubble tail direction** — bottom-left in every mock. If the lockup needs flipping for RTL contexts, mirror via CSS, not by re-drawing.
