# Settings Page — UX/UI Audit

**Product:** Skrebe (Papia Studio) · **Surface:** `/settings`
**Date:** 2026-06-10 · **Method:** Heuristic review + live visual verification (desktop light/dark @ 1440px, mobile @ 375px)
**Audience:** UX/Design team · **Status:** For review

---

## 1. Executive Summary

The Settings page is functional, visually clean, and consistent with Skrebe's "Obsidian Light + Linear" design language on **desktop**. Cards, type, and spacing read well, and the dark-mode port is faithful. The underlying `SettingsCard` / `SettingsRow` primitives are a solid foundation.

However, the page has accumulated **three classes of debt** as features landed section-by-section:

1. **Responsive breakage** — rows never stack on small screens. At 375px, labels wrap to 2–3 lines and at least one control (Brand Theme) **overflows the card and viewport**. This is the most urgent issue.
2. **Interaction-pattern drift** — native `alert()`/`confirm()` dialogs bypass the app's own `ConfirmDialog`/modal system; clickable controls alternate between styled `Button`s and bare text links with no predictable rule.
3. **Audience & content leakage** — developer/eval-only controls and copy ("Switch visual identity _for evaluation_", `schemaVersion`, "copula", "info/warning severities") are mixed into an end-user surface with no "Advanced" boundary.

None of these block usage, but together they make the page feel less polished than the editor and dictionary surfaces. The fixes are mostly **low-effort, high-leverage** changes concentrated in two shared components (`SettingsRow`, `TranslationMemorySection`).

**Headline counts:** 1 Critical · 6 High · 9 Medium · 6 Low.

---

## 2. Scope & Method

- **Reviewed:** `/settings` route and all 10 sections rendered top-to-bottom.
- **Verified live** on the dev server (`localhost:3001`) via Playwright at three viewport/theme combinations. Screenshots in [`assets/settings-ux-audit/`](./assets/settings-ux-audit/).
- **Lens:** Nielsen's 10 usability heuristics + WCAG 2.1 AA + the project's own design system (`docs/skrebe/10-product/design-system.md`).
- **Out of scope:** Backend behavior, the linked-out `/dictionary` and `/marketplace/onboarding` destinations, functional correctness of save logic.

### Page inventory

| #   | Section            | Controls                                                              | Audience                        |
| --- | ------------------ | --------------------------------------------------------------------- | ------------------------------- |
| 1   | Appearance         | Dark Mode (switch), Brand Theme (select)                              | Mixed (Brand Theme = eval-only) |
| 2   | Editor             | Default Dialect (segmented), Autosave (select), Line numbers (switch) | End-user                        |
| 3   | Quality Checks     | ALUPEC, Glossary, Spec-strict "and" (switches)                        | Mixed (Spec-strict = expert)    |
| 4   | Dictionary         | "Open" link-out                                                       | End-user                        |
| 5   | Translation Memory | count, Fuzzy slider, Export/Import/Clear                              | Power-user                      |
| 6   | Speech Recognition | Backend toggle                                                        | End-user                        |
| 7   | AI Provider        | Provider, Model, API key                                              | End-user (BYOK)                 |
| 8   | Marketplace        | Re-run onboarding                                                     | Power-user                      |
| 9   | Preset Priority    | drag-to-reorder list                                                  | Power-user                      |
| 10  | Advanced           | Catalog URL                                                           | Developer                       |

---

## 3. Visual Evidence

| View                   | File                                                   | Key takeaway                                                                   |
| ---------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Desktop light (top)    | `assets/settings-ux-audit/01-desktop-light-top.png`    | Clean baseline; strong card rhythm                                             |
| Desktop light (bottom) | `assets/settings-ux-audit/02-desktop-light-bottom.png` | **Preset Priority renders nothing** — Marketplace flows straight into Advanced |
| Desktop dark           | `assets/settings-ux-audit/03-desktop-dark.png`         | Faithful dark port; "✓ Saved" indicator visible top-right                      |
| Mobile 375px           | `assets/settings-ux-audit/04-mobile-overflow.png`      | **Brand Theme select clipped off-screen; labels wrap badly**                   |

---

## 4. Findings by Theme

Severity: **Critical** (broken/unusable) · **High** (clear friction or trust cost) · **Medium** (polish/consistency) · **Low** (nit).

### 4.1 Responsive & Mobile

| ID  | Sev          | Finding                                                                                                                                                                                                         | Recommendation                                                                                                                                                         |
| --- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **Critical** | `SettingsRow` is `flex items-center justify-between` with **no responsive stacking**. On 375px the Brand Theme `<select>` keeps its intrinsic width and **overflows the card and the viewport edge** (clipped). | Stack label-over-control below a breakpoint (`flex-col sm:flex-row`), and make selects/inputs `w-full` on mobile. Single change in `SettingsRow` fixes the whole page. |
| R2  | High         | With the row locked horizontal, labels ("Brand Theme", "Default Dialect", "Autosave Interval") **wrap to 2–3 lines** as the control squeezes the label column, producing ragged, uneven row heights.            | Same stacking fix as R1 resolves this.                                                                                                                                 |
| R3  | Medium       | Long `description` strings compound the wrapping; row heights vary widely on mobile, hurting scannability.                                                                                                      | After stacking, give descriptions a comfortable full-width measure; consider truncating/secondary-styling on mobile.                                                   |
| R4  | Medium       | The AI key input + Save button and the TMX action rows are likely to crowd at 375px (same root cause).                                                                                                          | Verify after R1; ensure the key field is `w-full` and the Save/Remove button drops below it on mobile.                                                                 |

### 4.2 Interaction & Feedback

| ID  | Sev      | Finding                                                                                                                                                                                                                                                                                                    | Recommendation                                                                                                                                                            |
| --- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| I1  | **High** | **Native `alert()`** announces TMX import success/failure and **native `confirm()`** gates "Clear Translation Memory" (`TranslationMemorySection.tsx`). These bypass the app's own `ConfirmDialog` primitive (`components/ui/ConfirmDialog.tsx`), ignore theming/dark-mode, and trap focus inconsistently. | Replace with `ConfirmDialog` for the destructive clear, and an in-app toast/inline status for import results. The component already exists — this is a swap, not a build. |
| I2  | High     | **No undo and a weak guardrail** on the destructive "Clear Translation Memory" — only a native confirm stands between the user and permanent loss.                                                                                                                                                         | Pair the `ConfirmDialog` with explicit consequence copy ("Delete all N entries — this cannot be undone") and consider a toast with a short undo window.                   |
| I3  | Medium   | A single global **"✓ Saved" toast** in the header fires for most changes but is ambiguous (which setting?), and **coverage is inconsistent** — Dictionary, Marketplace, and Preset Priority don't trigger it at all.                                                                                       | Decide one feedback model: either per-row inline confirmation or a consistent global toast that _every_ mutating control fires. Don't mix.                                |
| I4  | Low      | Fuzzy Threshold value (`75%`) lives only in the row description, far from the slider thumb — value tracking requires eye travel.                                                                                                                                                                           | Show the live value adjacent to the thumb or as a trailing badge on the control.                                                                                          |
| I5  | Low      | API-key Save shows only the global toast on success; no inline "saved" affirmation next to the field where attention is.                                                                                                                                                                                   | Add a brief inline confirmation (the badge already flips Demo→Active, which helps — make that the explicit signal).                                                       |

### 4.3 Consistency & Visual Hierarchy

| ID  | Sev      | Finding                                                                                                                                                                                                                                      | Recommendation                                                                                                                                                                                       |
| --- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | **High** | **Clickable affordances are unpredictable.** Some actions are `Button` primitives (Re-run, Save, Remove, Reset), others are bare muted **text links** (Dictionary "Open", TM "Export"/"Import"/"Clear"). Users can't tell what's actionable. | Establish one rule: actions = buttons (primary/secondary/ghost), navigation = link styling. Promote Export/Import/Clear to ghost/secondary buttons; keep "Open" as a clear nav link with affordance. |
| C2  | Medium   | **Three visual languages for status** coexist: the `Badge` component (Active/Demo/Required in AI Provider), a bespoke uppercase pill (Custom/Default in Advanced), and the plain "Default" text.                                             | Consolidate onto the `Badge` primitive for all status indicators.                                                                                                                                    |
| C3  | Medium   | Disabled-state opacity **drifts**: `opacity-40` (TM Export/Clear) vs `opacity-50` (AI model select, Switch).                                                                                                                                 | Pick one disabled token and apply it via the shared primitives.                                                                                                                                      |
| C4  | Medium   | **Preset Priority** is the only section **not wrapped in `SettingsCard`** and has **no UPPERCASE section title**. When empty (as in the captured state) it renders nothing, leaving a structural gap between Marketplace and Advanced.       | Wrap it in `SettingsCard` with a title; add an empty-state row ("No presets installed yet") so the section never silently vanishes.                                                                  |
| C5  | Low      | Section titles are `11px` uppercase in `foreground-muted` — on the edge of comfortable legibility, and the muted tone lowers contrast for low-vision users.                                                                                  | Verify contrast ≥ 4.5:1 (see A2); consider bumping weight/size slightly.                                                                                                                             |

### 4.4 Information Architecture & Navigation

| ID  | Sev    | Finding                                                                                                                                                                                                                                         | Recommendation                                                                                                                                                          |
| --- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| N1  | High   | **No wayfinding for 10 sections.** It's one long scroll with no sticky section nav, anchor links, or search. Finding "Autosave" or "API key" means scanning the whole page.                                                                     | Add a left/sticky section index (or a search/filter field) once the section count justifies it. Even anchor links in a header would help.                               |
| N2  | Medium | **Audience is interleaved, not layered.** Everyday prefs (Appearance, Editor) sit at the same visual weight as developer knobs (Catalog URL, Preset Priority, Marketplace re-run). There's no "Advanced" boundary beyond the last card's title. | Group expert/dev controls under a collapsible "Advanced" region, or visually demote them. Consider hiding eval-only controls (Brand Theme) behind a flag in production. |

### 4.5 Content & Microcopy

| ID  | Sev      | Finding                                                                                                                                                                                                                     | Recommendation                                                                                                                                              |
| --- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1  | **High** | **Internal/eval language shipped to users.** Brand Theme's description reads _"Switch visual identity for evaluation."_ "For evaluation" is team-facing language; the control itself appears to be an internal A/B aid.     | Hide Brand Theme in production builds, or relabel for end users (e.g. "Color theme") and drop "for evaluation".                                             |
| M2  | Medium   | **Expert jargon in end-user copy.** "Spec-strict 'and' rules… flag _e-as-and (warning)_ and nudge _ku_ for noun phrases _(info)_… _e_ is the _copula_ 'is'." This exposes linter-internal severities and linguistics terms. | Keep the linguistic precision for the tooltip/expanded help; lead with a plain-language summary. Move this control under Advanced/expert grouping (see N2). |
| M3  | Medium   | **Developer terms unexplained:** `schemaVersion: 1`, "Catalog URL", `deznode/papia-presets`, "TMX 1.4b". Acceptable _if_ these live under an Advanced boundary; jarring inline with everyday settings.                      | Pair N2 grouping with brief "what is this?" help links.                                                                                                     |
| M4  | Low      | Mixed casing/terminology across titles ("Quality Checks", "Translation Memory", "AI Provider") is fine, but "Spec-strict" capitalization and curly-quote usage should be style-guided.                                      | Add a settings copy style entry to the design system.                                                                                                       |

### 4.6 Accessibility (WCAG 2.1 AA)

| ID  | Sev    | Finding                                                                                                                                                                                                                                                          | Recommendation                                                                     |
| --- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A1  | High   | Native `alert()`/`confirm()` (see I1) are **not consistently focus-managed or styled** and read poorly to assistive tech compared to a proper dialog with `role="dialog"`, focus trap, and labelled actions.                                                     | Resolved by I1's swap to `ConfirmDialog`.                                          |
| A2  | Medium | Section titles and `foreground-faint` helper text (e.g. the API-key storage note, "Default" status) should be **contrast-checked** in both themes — muted/faint tokens on white/dark are the usual AA failure points.                                            | Run an axe/contrast pass; bump faint tokens that fall below 4.5:1 (3:1 for ≥18px). |
| A3  | Low    | The Brand Theme select overflow (R1) can push the focused control **out of the visible viewport** on mobile — a focus-visibility concern, not just cosmetic.                                                                                                     | Resolved by R1.                                                                    |
| A4  | —      | **Positive:** `Switch` has `role="switch"`, `aria-checked`, `aria-label`, and `focus-visible:ring-2 … ring-offset-2`. Dialect toggle uses proper `role="radiogroup"`/`radio` + `aria-checked`. `SettingsRow` wires `htmlFor`/`id` correctly. Keep this standard. | No action — document as the pattern.                                               |

---

## 5. Prioritized Recommendations

### P0 — Do first (mobile is broken; trust-affecting)

1. **R1/R2/R4** — Make `SettingsRow` stack on mobile (`flex-col sm:flex-row`) and force controls to `w-full` below the breakpoint. _Single component, fixes the whole page._ **~S**
2. **I1/I2/A1** — Replace native `alert()`/`confirm()` in `TranslationMemorySection` with the existing `ConfirmDialog` + in-app toast. **~S**
3. **M1** — Remove/relabel/flag-gate the "for evaluation" Brand Theme control. **~XS**

### P1 — High-value consistency

4. **C1** — Unify action affordances (buttons vs links) across all rows. **~S–M**
5. **N2/M2/M3** — Introduce an "Advanced" grouping (collapsible) and move Catalog URL, Preset Priority, Marketplace, Spec-strict, Brand Theme into it; soften expert copy. **~M**
6. **C4** — Wrap Preset Priority in `SettingsCard` with title + empty state. **~XS**
7. **I3** — Pick one save-feedback model and apply it to every mutating control. **~S**

### P2 — Polish

8. **C2** (status badges) · **C3** (disabled opacity token) · **I4** (slider value) · **C5/A2** (title legibility + contrast pass) · **N1** (section nav/search). **~S each**

> Effort: XS < 1h · S ≈ half-day · M ≈ 1–2 days. Estimates are eng-facing and assume the existing primitives.

---

## 6. What's Working (keep)

- Card/row rhythm, spacing, and type on desktop are on-brand and calm.
- Dark-mode port is faithful with no obvious token gaps.
- Accessibility fundamentals in the shared primitives (`Switch`, dialect `radiogroup`, label wiring) are solid — the gaps are in _composed_ behavior (native dialogs, overflow), not the atoms.
- BYOK API-key UX (local-storage note, show/hide, Demo→Active badge, "Get a key" link) is thoughtful and trust-building.

---

## Appendix A — Code References (engineering)

| Finding                 | File                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1–R4 root cause        | `packages/skrebe-web/src/components/Settings/SettingsCard.tsx` → `SettingsRow` (`flex items-center justify-between`, no responsive variant)             |
| R1 overflow control     | `AppearanceSection.tsx` (Brand Theme `<select>`, fixed padding, no `w-full`)                                                                            |
| I1/I2/A1 native dialogs | `TranslationMemorySection.tsx` (`alert(...)` ×2, `confirm(...)`) — swap to `components/ui/ConfirmDialog.tsx`                                            |
| I3 save feedback        | `SettingsPage.tsx` (`handleSettingChange` toast) vs `DictionarySection`/`MarketplaceSection`/`PresetPriorityList` (no `onSettingChange`)                |
| C1 affordances          | `Button` usage in `AIProviderSection`/`AdvancedSection`/`MarketplaceSection` vs bare `<button>`/`<a>` in `TranslationMemorySection`/`DictionarySection` |
| C2 status styles        | `AIProviderSection.tsx` (`Badge`) vs `AdvancedSection.tsx` (inline uppercase span)                                                                      |
| C3 disabled opacity     | `TranslationMemorySection.tsx` (`opacity-40`) vs `AIProviderSection.tsx` / `Switch.tsx` (`opacity-50`)                                                  |
| C4 orphan section       | `SettingsPage.tsx:74` (`<PresetPriorityList />` rendered bare, no `SettingsCard`)                                                                       |
| M1 eval copy            | `AppearanceSection.tsx` ("Switch visual identity for evaluation")                                                                                       |
| M2 expert copy          | `QualitySection.tsx` (Spec-strict description)                                                                                                          |
| Section order           | `SettingsPage.tsx:66–75`                                                                                                                                |
| A4 (positive)           | `components/ui/Switch.tsx`, `EditorSection.tsx` `DialectToggle`                                                                                         |

## Appendix B — Reproduction

```bash
pnpm dev:web                      # localhost:3001
# /settings — resize to 375px to reproduce R1 (Brand Theme overflow)
```

Screenshots captured 2026-06-10 via the `playwright:playwright-cli` skill at 1440×1200 (light/dark) and 375×800 (mobile).
