---
name: papia-studio-design
description: Use this skill to generate well-branded interfaces and assets for Papia Studio (tools for Cape Verdean Kriolu / Kabuverdianu language preservation), either for production or throwaway prototypes/mocks/etc. Contains essential design guidelines, colors, type, fonts, assets, and UI kit components for prototyping.
user-invocable: true
---

Read the README.md file within this skill, and explore the other available files.
If creating visual artifacts (slides, mocks, throwaway prototypes, etc), copy assets out and create static HTML files for the user to view. If working on production code, you can copy assets and read the rules here to become an expert in designing with this brand.
If the user invokes this skill without any other guidance, ask them what they want to build or design, ask some questions, and act as an expert designer who outputs HTML artifacts _or_ production code, depending on the need.

## Quick map

- `README.md` — voice, content fundamentals, visual foundations, iconography, themes
- `colors_and_type.css` — drop-in tokens (light/dark + 4 brand themes) + semantic type classes (`.ps-h1`…`.ps-eyebrow`)
- `assets/` — Sonu umbrella mark (solid + outline + animated), Skrebe + Papia product marks, Panu di Terra textile pattern, CV flag bar
- `ui_kits/skrebe/` — markdown translation editor (English → Kriolu, ALUPEC)
- `ui_kits/papia/` — offline speech-to-text recording interface
- `ui_kits/marketing/` — papia.studio landing page
- `preview/` — Design System tab specimen cards

## Non-negotiables

- Bilingual title pairs (Kriolu phrase → English explainer).
- Sentence case. Em dashes. **No emoji.** Lucide icons only.
- Pure white surfaces, hairline borders, barely-there shadows. Hierarchy via spacing + weight.
- **Sonu carries the Papia Studio umbrella; Skrebe keeps its K.** Don't reach for the Skrebe mark when you mean the studio, and don't reach for Sonu when you mean Skrebe specifically.
- Red is reserved for the CV FlagBar component + `--destructive`; never decorative.
- Community-friendly verbs: "Make a draft", "Try another version", "Check my Kriolu" — never "Translate", "Regenerate", "Run checks".
