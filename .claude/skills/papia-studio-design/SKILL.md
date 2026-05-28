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
- `assets/` — Skrebe K (also the Papia Studio umbrella), Sonu (Papia ASR), Dictionary, CLI, VS Code, Marketplace marks, Papia Studio wordmark lockup, Panu di Terra textile pattern, CV flag bar
- `ui_kits/skrebe/` — markdown translation editor (English → Kriolu, ALUPEC)
- `ui_kits/papia/` — offline speech-to-text recording interface
- `ui_kits/marketing/` — papia.studio landing page
- `preview/` — Design System tab specimen cards

## Non-negotiables

- Bilingual title pairs (Kriolu phrase → English explainer).
- Sentence case. Em dashes. **No emoji.** Lucide icons only.
- Pure white surfaces, hairline borders, barely-there shadows. Hierarchy via spacing + weight.
- **The K is the brand.** Papia Studio (umbrella), Skrebe (product), and VS Code extension (Skrebe sibling) all carry K-family marks — varying only the gold accent. Papia ASR uses Sonu (speech-bubble + waveform + chevron + cursor). Other products get their own silhouettes.
- **Wordmark + 4:1:1 flag-bar lockup** is the studio hero pattern — reserved for product-home / hero moments only, never chrome.
- Red is reserved for the CV FlagBar component + `--destructive`; never decorative.
- Community-friendly verbs: "Make a draft", "Try another version", "Check my Kriolu" — never "Translate", "Regenerate", "Run checks".
