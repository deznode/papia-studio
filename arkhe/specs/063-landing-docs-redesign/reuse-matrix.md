# Reuse Matrix — 063 Landing + Docs Redesign

**Date:** 2026-07-29
**Source of truth:** `.claude-design/design_handoff_landing_and_docs/` (README + `Landing Page.dc.html` + `Docs.dc.html`)

---

## REUSE (use as-is)

| Existing                                           | Location                              | Why it fits                                                                                                                                                              |
| -------------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SkrebeIcon`                                       | `src/components/icons/SkrebeIcon.tsx` | **Byte-equivalent geometry** to handoff `assets/skrebe-icon.svg` (same rect rx=7 `#2B4ACB`, same 3 white paths, same `#E5A83B` pencil diamond). No SVG file needed.      |
| `KTxekaIcon`                                       | `src/components/icons/KTxekaIcon.tsx` | **Byte-equivalent** to handoff `assets/vscode-icon.svg` (K + gold check). This is the VS Code extension mark.                                                            |
| `DictionaryIcon`, `MarketplaceIcon`, `CliIcon`     | `src/components/icons/`               | Path data matches handoff assets exactly.                                                                                                                                |
| `SonuMark`                                         | `src/components/icons/SonuMark.tsx`   | Same speech-bubble + waveform + gold bar mark as `sonu-icon.svg` (64-unit viewBox variant; visually identical).                                                          |
| `ThemeContext` / `useTheme`                        | `src/context/ThemeContext.tsx`        | Already does exactly what the handoff asks: `.dark` class on `<html>`, localStorage persistence, `prefers-color-scheme` initial value.                                   |
| `lucide-react` `Sun`/`Moon`/`Search`               | dependency                            | Handoff explicitly names these.                                                                                                                                          |
| `Button`                                           | `src/components/ui/Button.tsx`        | Already carries `focus-visible:ring-2 ring-ring ring-offset-2` — the handoff's focus contract.                                                                           |
| `headingTextToSlug`                                | `src/lib/docs/slugify.ts`             | The h2 ids the ToC rail scroll-spies over are already generated here.                                                                                                    |
| `listDocs` / `listDocsByQuadrant` / `getNeighbors` | `src/lib/docs/index.ts`               | Hub counts + cards + next-article card all come from this index. **Article counts already match the design exactly** (tutorial 4, how-to 3, reference 2, explanation 1). |
| `Callout`, `Kbd`, `Steps`, `UpdatedStamp`          | `src/components/marketing/docs/`      | MDX authoring surface stays; only their styling is retuned.                                                                                                              |
| MDX content (10 `.mdx` files)                      | `content/docs/**`                     | Titles + descriptions in the prototype match existing front-matter. No content rewrite.                                                                                  |

## ENHANCE (extend existing)

| Existing                      | Change                                                                                                                                                                                                                                                                 |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MarketingHeader.tsx`         | Restyle to the handoff header: 1180px column, `clamp` gutter, 24×24 mark + 15px/700 wordmark, nav (`Tools` / `How it works` / `Docs`), 32×32 bordered theme toggle, **primary** `Open Skrebe` CTA (currently `secondary`), `backdrop-blur-[10px]`, `bg-background/75`. |
| `Footer.tsx`                  | 1180px column, 4px 4:1:1 flag bar flush above, `© 2026 Papia Studio` in `foreground-faint`, text links `Docs` / `Tools` / `GitHub`.                                                                                                                                    |
| `(marketing)/layout.tsx`      | Add the skip-to-content link as the first focusable element; `<main id="main">`.                                                                                                                                                                                       |
| `Hero.tsx`                    | Full rewrite → orthography hero. **Deletes** the light-mode-only `skrebe-demo.png` screenshot (audit P3 ×2).                                                                                                                                                           |
| `ToolGrid.tsx`                | Full rewrite → tiered grid (2 featured cards + 4 supporting rows). **Removes the scattered-sticker rotation** (audit P2-3).                                                                                                                                            |
| `tools.ts`                    | New copy + tier field (`featured` / `supporting`), audience chips, per-tool action labels.                                                                                                                                                                             |
| `ToolCard.tsx`                | Superseded by `FeaturedToolCard` + `SupportingToolRow`. Removed once no longer referenced.                                                                                                                                                                             |
| `__tests__/ToolGrid.test.tsx` | Its only assertion (every card emits a non-empty `transform`) becomes **false by design** — rewritten to assert the tier structure and the absence of rotation.                                                                                                        |
| `docs/page.tsx` (hub)         | Restyle; card titles become `<h3>` under quadrant `<h2>` (audit P2-1); descriptions no longer `line-clamp-2`; adds search field + "New here" box.                                                                                                                      |
| `DocsReader.tsx`              | Two-column shell with sticky ToC rail (audit P2-2), breadcrumb, tag chip + read-time meta row, next-article card.                                                                                                                                                      |
| `mdx-components.tsx`          | **P1 fix**: give the fallback `<pre>` the four overflow properties, and fix `extractCodeChild` so ` ```text ` fences reach `CodeBlock`. Retune `h2` (`scroll-mt-20`), inline `code`, lists, `pre`.                                                                     |
| `globals.css`                 | Add `ps-cyc` / `ps-strike` / `ps-wave` keyframes + `prefers-reduced-motion` guard + `scroll-behavior: smooth`.                                                                                                                                                         |

## CREATE (new)

| New                                                                           | Why nothing existing works                                                       |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `marketing/OrthographyCard.tsx`                                               | No animated type component exists anywhere in the app.                           |
| `marketing/VerbStrip.tsx`                                                     | The hairline-gap 3-cell strip is a new pattern.                                  |
| `marketing/HowItWorks.tsx`                                                    | New full-bleed band with evidence blocks.                                        |
| `marketing/StudioGrid.tsx` + `FeaturedToolCard.tsx` + `SupportingToolRow.tsx` | The tiered layout has no analogue in the flat `ToolCard` grid.                   |
| `marketing/Waveform.tsx`                                                      | 6-bar `ps-wave` animation on the Papia ASR card.                                 |
| `marketing/DocsBand.tsx`                                                      | New landing "Learn it by doing" + contribute band.                               |
| `marketing/SkipLink.tsx`                                                      | No skip link exists anywhere (audit P3).                                         |
| `marketing/docs/TocRail.tsx`                                                  | Client component; `IntersectionObserver` scroll-spy. No ToC exists (audit P2-2). |
| `marketing/docs/DocsSearch.tsx`                                               | **No docs search exists** — see spec Open Question 1.                            |
| `lib/docs/headings.ts`                                                        | Extract `h2` ids + text from raw MDX to feed the ToC rail server-side.           |
| `lib/docs/reading-time.ts`                                                    | The "4 min read" meta is not in front-matter.                                    |

## Integration points

- `(marketing)` route group already owns header/footer/main — both surfaces share the shell, exactly as the two prototypes do.
- `ThemeProvider` is mounted in the **root** layout, so the marketing header's theme toggle needs no new provider.
- The hub and article routes stay two separate routes; the prototype's `Hub`/`Article` segmented control is **not** built (handoff explicitly says so).
- Landing page keeps its existing signed-in redirect to `/skrebe` (`isLocalMode()` guard).

## Gaps found while surveying

1. **`--font-sans` / `--font-mono` do not exist in `globals.css`.** The handoff lists them as tokens in use, and the prototypes rely on `var(--font-mono)` heavily. `globals.css` declares `"Inter"` in `body` but never loads it (no `next/font`, no font link), and there is no mono token at all. → spec Open Question 3.
2. **No docs search implementation exists.** → spec Open Question 1.
3. **Several prototype links have no destination in the app** ("The ALUPEC rules", "Suggest a fix", "60-second tour"). → spec Open Question 2.
