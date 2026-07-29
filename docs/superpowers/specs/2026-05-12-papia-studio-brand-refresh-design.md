# Papia Studio Brand-Mark Refresh & Landing-Page Fix-Up — Design

**Date:** 2026-05-12
**Status:** Approved — ready for plan
**Source:** Brainstorming session, visual companion at `.superpowers/brainstorm/1988-1778628486/`
**Skill:** `papia-studio-design` (`.claude/skills/papia-studio-design/`)
**Scope:** `packages/skrebe-web` only

---

## Context

`packages/skrebe-web` ships a marketing landing page at `/` and four signed-in app routes (`/skrebe`, `/dictionary`, `/papia`, `/settings`). The codebase has two hand-built brand SVGs (`SkrebeIcon`, `PapiaIcon`) and a single favicon (`app/icon.svg`). The Papia Studio design skill defines a richer mark family and a landing-page treatment that the code does not implement.

Three concrete gaps surfaced during exploration:

1. **Mark drift.** `SkrebeIcon.tsx` and `app/icon.svg` use a split-bar K with a diamond at the K's junction. The skill's locked Skrebe asset (`assets/skrebe-icon.svg`) is a solid-bar K with the diamond at the upper-arm tip ("pencil-tip K"). `PapiaIcon.tsx` is a 10-dot batuko ring; the skill's locked Papia asset is an audio-waveform / archipelago silhouette. The user chose the skill's locked direction for both during brainstorming.
2. **Missing marks.** Dictionary, papia CLI, VS Code extension, and cspell-kea appear on the landing page as cards with no visual mark. The skill's `Landing.jsx` sketches all four; the user picked one direction per row during brainstorming.
3. **Dead scatter animation.** `ToolGrid.tsx` declares per-card `-translate-x-3 -rotate-3` etc. inside a `SCATTERED` const array, intending a "loose panu-di-terra patches" rest state that settles on hover. Playwright verification (`getComputedStyle().transform === 'none'`) confirmed Tailwind 4's JIT scanner does not pick up classes stored as JS array strings; the CSS rules are never emitted, so cards display perfectly aligned. The user approved fixing this so the intended behaviour ships.

Beyond the landing page, the in-app `AppHeader` accepts an `icon` prop. `/papia` already passes `<PapiaIcon />`; `/dictionary` currently passes no icon. Bringing /dictionary to parity is small and worth bundling.

## Outcome

After this spec ships:

- The full brand-mark family (Skrebe, Papia ASR, Dictionary, papia CLI, VS Code extension, cspell-kea) exists as six `components/icons/*Icon.tsx` modules with consistent 32×32 rx=7 tile geometry and the locked blue + gold + white palette.
- The favicon, sidebar tile, and marketing-header tile share one mark (Skrebe pencil-tip K), giving favicon ↔ header visual continuity.
- The landing page (`/`) renders all six marks on its product cards, with the intended scatter-at-rest / settle-on-hover behaviour actually working in the browser.
- The marketing header gains a Skrebe-K tile to the left of the "Papia Studio" wordmark.
- The `/dictionary` AppHeader renders the new DictionaryIcon, matching the existing `/papia` AppHeader pattern.
- Apple-touch-icon, web manifest, and Open-Graph image are wired into `<head>` so favicons render correctly on iOS, PWA install, and social-share previews.
- All existing chrome stays untouched: `PanuDiTerra`, `FlagBar`, `NavLinks` (lucide), `Sidebar` (picks up new SkrebeIcon for free), `AppHeader` (shape unchanged — only the `icon` prop value changes per route), and `/settings` (no product mark — it's a config surface).

## Non-goals

- **Copy edits.** No changes to taglines, descriptions, button labels, or audience chips. Voice is correct per the skill.
- **App-route bodies.** No changes to the editor, dictionary table, ASR recording UI, settings forms, or auth chrome.
- **New pages or routes.** No `/pricing`, `/docs`, `/about`, or any other new surface.
- **Design-system file changes.** No edits to `globals.css`, no new tokens, no theme additions, no font swaps.
- **Skill-asset updates.** The skill's `assets/papia-icon.svg`, `assets/skrebe-icon.svg`, and `Landing.jsx` already match the locked directions. No skill-side changes.
- **Studio-only umbrella mark (Direction C in the header brainstorm).** Rejected: would add a 7th SVG to maintain and stress-fail at favicon size. The Skrebe K does double duty as the Studio mark per the skill's existing pattern.
- **New motion language.** No fade-up, no stagger, no word-by-word reveal, no always-on waveform breathing. The fixed scatter + existing hover transitions are the entire motion budget.
- **Sidebar redesign.** `Sidebar.tsx` already imports `SkrebeIcon` and picks up the new pencil-tip K automatically; no code change to the sidebar itself.

---

## Locked decisions

Each was made interactively in the brainstorming session and is load-bearing for this spec.

| ID      | Decision             | Choice                                                                                                  | Alternatives considered                                                                                                           |
| ------- | -------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **D1**  | Skrebe K geometry    | Pencil-tip K (skill's locked asset) — solid vertical bar, diamond at upper-arm tip                      | Junction K (current code) — split bar, diamond at the elbow                                                                       |
| **D2**  | Papia ASR mark       | Waveform / archipelago silhouette (skill's locked asset) — 8 vertical strokes, gold dot at tallest peak | Batuko ring (current code) — 10 dots + center voice + sound arcs                                                                  |
| **D3**  | Dictionary mark      | Open book + gold ribbon                                                                                 | "A" letter + gold rule · 3-line wordlist + gold dot                                                                               |
| **D4**  | papia CLI mark       | `›_` prompt + gold caret                                                                                | `$` + checkmark · terminal window with prompt inside                                                                              |
| **D5**  | VS Code mark         | Brackets + gold quick-fix bolt                                                                          | Brackets bracketing a gold dot · code lines + gold squiggle                                                                       |
| **D6**  | cspell-kea mark      | "Abc" + gold checkmark                                                                                  | Checkmark + gold squiggle · word + gold squiggle                                                                                  |
| **D7**  | Landing layout       | Scatter-fixed — cards rest with ±12px translate / ±3° rotation; settle to aligned on hover              | Calm grid (today's broken-scatter view)                                                                                           |
| **D8**  | Marketing header     | Tile + wordmark — Skrebe pencil-tip K tile (28×28) left of "Papia Studio" wordmark                      | Text only (today) · Custom Studio mark stacking K+waveform                                                                        |
| **D9**  | Scatter fix approach | Replace JS-array Tailwind classes with `style={{ transform }}` inline so transforms emit                | Move classes into a CSS-in-JS layer · use Tailwind arbitrary-value classes like `[transform:translate(-12px,-8px)_rotate(-3deg)]` |
| **D10** | Studio umbrella mark | None — Skrebe K does double duty per skill pattern                                                      | New K-over-waveform stacked mark (rejected, see Non-goals)                                                                        |
| **D11** | Motion budget        | Status quo (no new entrances/loops); only the scatter→settle bug is fixed                               | Mid-ambition (word-by-word hero, stagger, breathing waveform) — rejected as out of scope                                          |

D9 deserves a note: Tailwind 4's JIT scanner reads classes only from literal JSX/HTML text, not from JS array entries. Three fixes work; inline `style={{ transform }}` is the smallest patch and survives any future Tailwind upgrade because it doesn't depend on JIT detection at all. The `motion-reduce:translate-none motion-reduce:rotate-none max-md:translate-none max-md:rotate-none` overrides currently in `className` will continue to work — they're directly in JSX. The hover-to-settle reset stays in className land via `group-hover:!transform-none` (the `!` makes it win over inline style).

---

## Asset family

| Mark                | Component        | Status      | File                                      |
| ------------------- | ---------------- | ----------- | ----------------------------------------- |
| Skrebe (and Studio) | `SkrebeIcon`     | **rewrite** | `src/components/icons/SkrebeIcon.tsx`     |
| Papia ASR           | `PapiaIcon`      | **rewrite** | `src/components/icons/PapiaIcon.tsx`      |
| Dictionary          | `DictionaryIcon` | **new**     | `src/components/icons/DictionaryIcon.tsx` |
| papia CLI           | `CliIcon`        | **new**     | `src/components/icons/CliIcon.tsx`        |
| VS Code extension   | `VsCodeIcon`     | **new**     | `src/components/icons/VsCodeIcon.tsx`     |
| cspell-kea          | `CspellIcon`     | **new**     | `src/components/icons/CspellIcon.tsx`     |

All six follow the same signature:

```ts
interface IconProps {
  className?: string;
}
export function XxxIcon({ className }: IconProps): JSX.Element;
```

All include `aria-hidden="true"` on the root `<svg>`. Stroke widths and palette match the locked SVGs verbatim. Sources, in order of authority:

- **SkrebeIcon** → `.claude/skills/papia-studio-design/assets/skrebe-icon.svg`
- **PapiaIcon** → `.claude/skills/papia-studio-design/assets/papia-icon.svg`
- **DictionaryIcon** → `.claude/skills/papia-studio-design/ui_kits/marketing/Landing.jsx`, `kind === 'dictionary'` block (open-book + gold-ribbon variant)
- **CliIcon** → `.claude/skills/papia-studio-design/ui_kits/marketing/Landing.jsx`, `kind === 'cli'` block (`›_` prompt + gold caret rectangle)
- **VsCodeIcon** → brainstorming asset `.superpowers/brainstorm/1988-1778628486/content/product-marks.html`, `vsc-bolt` option (brackets + gold lightning-bolt quick-fix). User picked this over Landing.jsx's locked sketch.
- **CspellIcon** → brainstorming asset `.superpowers/brainstorm/1988-1778628486/content/product-marks.html`, `csp-abc` option ("Abc" white text + gold checkmark). User picked this over Landing.jsx's locked sketch.

**Favicon chrome (under `src/app/`):**

| File                             | Status      | Purpose                                                                                      |
| -------------------------------- | ----------- | -------------------------------------------------------------------------------------------- |
| `icon.svg`                       | **rewrite** | Next.js Metadata API auto-builds `favicon.ico` from this; must match new SkrebeIcon geometry |
| `apple-touch-icon.png` (180×180) | **new**     | iOS home-screen; rendered from a PNG export of `icon.svg`                                    |
| `manifest.webmanifest`           | **new**     | PWA / Android home-screen; declares maskable icon + `theme_color: "#2B4ACB"`                 |
| `opengraph-image.tsx`            | **new**     | Next.js OG-image component, 1200×630, renders Skrebe-tile + "Papia Studio" + tagline         |

Next.js 16's Metadata API picks up `icon.svg`, `apple-touch-icon.png`, `manifest.webmanifest`, and `opengraph-image.tsx` automatically when placed in the app directory. No `<head>` edits required. The existing `theme-color: "#2B4ACB"` in `app/layout.tsx`'s `metadata.other` stays as-is.

---

## Component changes

**Marketing layer (`src/components/marketing/`):**

| File                  | Change                                                                                                                                                                                                                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tools.ts`            | Extend `Tool` interface with `Mark: React.ComponentType<{ className?: string }>`. Wire each tool to its icon: `Skrebe → SkrebeIcon`, `Papia ASR → PapiaIcon`, `Dictionary → DictionaryIcon`, `papia CLI → CliIcon`, `VS Code → VsCodeIcon`, `cspell-kea → CspellIcon`.                                                         |
| `MarketingHeader.tsx` | Add Skrebe-K tile (28×28) before the "Papia Studio" text. Keep GitHub icon and "Open Skrebe" button unchanged.                                                                                                                                                                                                                 |
| `Hero.tsx`            | No structural change. (Listed for traceability — confirms the section was reviewed and intentionally not touched.)                                                                                                                                                                                                             |
| `ToolCard.tsx`        | Add `Mark` prop (`React.ComponentType<{ className?: string }>`). Render `<Mark className="h-7 w-7 shrink-0 shadow-sm" />` immediately to the left of the `<h3>` heading, inside a flex row.                                                                                                                                    |
| `ToolGrid.tsx`        | Replace `SCATTERED` (string Tailwind classes) with `SCATTERED` (CSS transform strings). Apply via `style={{ transform }}`. Keep `group-hover:[transform:none]!`, `motion-reduce:!transform-none`, and `max-md:!transform-none` in className for theme/a11y/responsive overrides. Pass `Mark={tool.Mark}` to each `<ToolCard>`. |

**App layer (`src/app/`):**

| File                            | Change                                                                                                                                                   |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/(app)/dictionary/page.tsx` | Import `DictionaryIcon` and pass `icon={<DictionaryIcon className="h-5 w-5" />}` to `<AppHeader>`. Matches the existing `/papia` pattern.                |
| `app/icon.svg`                  | Replace contents with new SkrebeIcon geometry.                                                                                                           |
| `app/apple-touch-icon.png`      | New PNG export, 180×180, white background, pencil-tip K centered.                                                                                        |
| `app/manifest.webmanifest`      | New file. Declares `name`, `short_name`, `icons` (192, 512, maskable), `theme_color: "#2B4ACB"`, `background_color: "#ffffff"`, `display: "standalone"`. |
| `app/opengraph-image.tsx`       | New Next.js OG image component. Inter font, 1200×630, Skrebe tile (96×96) + "Papia Studio" + tagline "Bu ta papia. Nu ta skrebe." centered on white.     |

**Components explicitly NOT touched:** `AppHeader.tsx`, `NavLinks.tsx`, `Sidebar.tsx`, `Footer.tsx`, `PanuDiTerra.tsx`, `FlagBar.tsx`, `Card.tsx`, `Button.tsx`, `Badge.tsx`, `GithubIcon.tsx`, all of `app/(app)/skrebe/*`, all of `app/(app)/papia/*` except as listed above, all of `app/(app)/settings/*`, `app/(marketing)/page.tsx`, `app/(marketing)/layout.tsx`, `app/layout.tsx`.

---

## File-by-file change list

```
M  src/app/icon.svg                                  (geometry rewrite)
A  src/app/apple-touch-icon.png                      (new, 180x180)
A  src/app/manifest.webmanifest                      (new)
A  src/app/opengraph-image.tsx                       (new)
M  src/components/icons/SkrebeIcon.tsx               (geometry rewrite)
M  src/components/icons/PapiaIcon.tsx                (geometry rewrite)
A  src/components/icons/DictionaryIcon.tsx           (new)
A  src/components/icons/CliIcon.tsx                  (new)
A  src/components/icons/VsCodeIcon.tsx               (new)
A  src/components/icons/CspellIcon.tsx               (new)
M  src/components/marketing/MarketingHeader.tsx      (add tile)
M  src/components/marketing/ToolGrid.tsx             (fix scatter, pass Mark)
M  src/components/marketing/ToolCard.tsx             (render Mark)
M  src/components/marketing/tools.ts                 (add Mark field, wire icons)
M  src/app/(app)/dictionary/page.tsx                 (pass icon prop)
```

Total: 8 modified, 7 new. Sanity ceiling for the spec is 12 modified / ~400 lines diff.

---

## Verification

**Automated checks** (must all pass before merge):

| Check      | Command                                 |
| ---------- | --------------------------------------- |
| Type check | `pnpm -C packages/skrebe-web typecheck` |
| Lint       | `pnpm lint`                             |
| Unit tests | `pnpm test:web`                         |
| Build      | `pnpm build:web`                        |

**Visual verification** (Playwright via the `playwright:playwright-cli` skill, screenshots captured into `.playwright-cli/`):

1. `/` at 1280×800 + 375×667, light + dark — verify hero, scatter at rest, hover settles cards to aligned, footer flag-bar intact, all six marks rendered on cards.
2. `/skrebe`, `/dictionary`, `/papia` — each AppHeader renders the right mark. Sidebar tile shows new pencil-tip K. /dictionary now has a mark where it previously had none.
3. Favicon — load `/` in a real Chromium tab and confirm the tab icon is the pencil-tip K. (`playwright-cli screenshot` captures the favicon in the tab strip if a `--headed` browser is used.)
4. OG image — visit `localhost:3001/opengraph-image` (Next.js auto-route) and confirm the 1200×630 renders without server-side errors.
5. `prefers-reduced-motion: reduce` — set via Chromium DevTools emulation (`Emulation.setEmulatedMedia`), reload `/`, confirm cards stay aligned with no transform.

**Acceptance bar:**

- All four automated checks green on CI.
- All five visual checks captured + reviewed against this spec.
- No new console errors or warnings on any touched route (allow the pre-existing 1 warning that exists today on `/`).
- `git diff --stat` stays at or under the ceiling above (12 modified files, ~400 lines).

---

## Risks & open questions

| Risk                                                                                   | Mitigation                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hover-to-settle override doesn't win against inline `style`                            | Use `!` important variant (`!transform-none`) — Tailwind 4 supports this; alternative is to wrap transforms in a CSS variable and have hover override the variable. Decision deferred to implementation; both work. |
| PNG export of `apple-touch-icon` looks fuzzy at 180px because the SVG strokes are thin | Render the PNG from a 360×360 SVG and downsample; or export via `sharp` in a one-off script committed alongside the PNG. Implementation chooses; the PNG itself is the source of truth in git.                      |
| `manifest.webmanifest` `start_url` confusion in local dev                              | Use `start_url: "/"` (relative). Next.js handles base path.                                                                                                                                                         |
| OG image renders blank in `next dev` first hit                                         | Known cold-start issue; verification rule is "second visit renders correctly." Document in PR.                                                                                                                      |

**Open question:** Should the OG image use the Skrebe tile (current plan) or the marketing header lockup (Skrebe tile + wordmark, more recognizable in social previews)? Default to the lockup in implementation if it fits the 1200×630 canvas cleanly; fall back to tile only if it doesn't. Either is fine; implementer decides at the OG-image step and reports the choice in the plan summary.

---

## Out of scope, intentionally

The brainstorming session surfaced two larger ideas the user explicitly rejected:

- **Mid-ambition motion language** (word-by-word hero reveal, scroll-stagger entry, always-on waveform breathing, K-diamond wink, flag-bar shimmer). Demoed in browser; user picked the calm direction. Saved in `.superpowers/brainstorm/1988-1778628486/content/motion-comparison.html` if we revisit.
- **Studio umbrella mark** (Direction C in the header brainstorm — K stacked over mini-waveform). Demoed; user picked Direction B. The skill's pattern of letting the Skrebe K stand in as the umbrella mark is preserved.

If either becomes desirable later, both are additive — no changes from this spec block them.
