# Branding Audit — Papia Studio (App Chrome)

**Date:** 2026-06-06
**Audience:** UX / design team
**Status:** Findings + recommendations. **No code changes yet** — this document is a brief for design to translate into specs / mockups.
**Method:** Manual review of `packages/skrebe-web/src` + live Playwright walkthrough of `/`, `/skrebe`, `/papia`, `/marketplace`, `/dictionary`.

---

## 1. TL;DR

The audit surfaced three issues worth fixing in one design pass:

1. **"Papia ASR" is engineering jargon in user-facing chrome.** `ASR` (automatic speech recognition) is internal-doc vocabulary. Recommendation: rename to **Papia** everywhere user-facing. Keep "Papia ASR" in internal docs, ADRs, code identifiers (`/papia` route stays, `papia/page.tsx` stays).
2. **No "Papia Studio" identifier inside the app.** The umbrella wordmark only appears on the marketing landing page. Inside `/skrebe`, `/papia`, `/marketplace`, `/dictionary`, the header shows the _page-local_ name (e.g. "Skrebe") next to the K icon — so the four routes read as sibling products with a shared icon, not as one studio. Recommendation: make the AppHeader left chip read **`[K]  Papia Studio`** on every app route; the active product is signaled by the NavLinks highlight.
3. **Tools-grid card labels have mixed casing / mixed taxonomy.** `papia CLI` (lowercase) vs `Papia ASR` (title) vs `VS Code extension` (mixed). One-pass casing sweep recommended.

All three were confirmed with the user during the audit conversation.

---

## 2. Brand surface inventory

Where every brand-relevant string / mark lives today:

| Surface                      | Mark                           | Wordmark / text                                                     | Source file                                                         |
| ---------------------------- | ------------------------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Marketing `/` header         | K icon (28px, rounded, shadow) | **"Papia Studio"**                                                  | `components/marketing/MarketingHeader.tsx:11-14`                    |
| Marketing `/` hero           | —                              | `WordmarkWithFlag` (Papia + Studio + flag-bar)                      | `app/(marketing)/page.tsx`, `components/icons/WordmarkWithFlag.tsx` |
| Marketing footer             | —                              | "© {year} Papia Studio"                                             | `components/marketing/Footer.tsx:9`                                 |
| Tools-grid card: Skrebe      | per-card icon                  | "Skrebe"                                                            | `components/marketing/tools.ts`                                     |
| Tools-grid card: ASR         | per-card icon                  | **"Papia ASR"** + CTA "Try Papia ASR"                               | `components/marketing/tools.ts:39-42`                               |
| Tools-grid card: Dictionary  | per-card icon                  | "Dictionary"                                                        | `components/marketing/tools.ts`                                     |
| Tools-grid card: CLI         | per-card icon                  | **"papia CLI"** (lowercase `papia`)                                 | `components/marketing/tools.ts`                                     |
| Tools-grid card: VS Code     | per-card icon                  | **"VS Code extension"** (mixed case)                                | `components/marketing/tools.ts`                                     |
| Tools-grid card: Marketplace | per-card icon                  | "Marketplace"                                                       | `components/marketing/tools.ts`                                     |
| App `AppHeader` left chip    | K-family icon (per page)       | **page-local name** (Skrebe / Papia ASR / Marketplace / Dictionary) | `components/AppHeader.tsx:42-50`                                    |
| App `AppHeader` center       | —                              | NavLinks (Skrebe / **Papia ASR** / Marketplace / Dictionary)        | `components/NavLinks.tsx`, `lib/nav-items.ts`                       |
| Left sidebar header          | K icon (24px)                  | "Skrebe" + tooltip "Dashboard (Skrebe)"                             | `components/Sidebar.tsx:43-54`                                      |
| Left sidebar nav rows        | per-row icons                  | "Dashboard", **"Papia ASR"**, "Marketplace", "Dictionary"           | `lib/sidebar-nav-items.tsx`                                         |
| Browser tab `<title>`        | —                              | `"%s — Papia Studio"` template; default `"Papia Studio"`            | `app/layout.tsx:14-16`                                              |
| `<meta description>`         | —                              | "Tools for Cape Verdean Kriolu — speech, writing, and code."        | `app/layout.tsx:18`                                                 |
| OpenGraph image              | K mark                         | "Papia Studio — tools for Cape Verdean Kriolu"                      | `app/opengraph-image.tsx:4`                                         |
| Marketing page title         | —                              | "Papia Studio — Bu ta papia. Nu ta skrebe."                         | `app/(marketing)/page.tsx:9-20`                                     |
| `/papia` page `<title>`      | —                              | **"Papia ASR — Papia Studio"**                                      | `app/(app)/papia/page.tsx:9`                                        |
| `/papia` AppHeader title     | Mic icon                       | **"Papia ASR"**                                                     | `app/(app)/papia/page.tsx:17`                                       |
| `RecordingInterface` JSDoc   | —                              | "Main recording interface for Papia ASR."                           | `components/papia/RecordingInterface.tsx:38` (internal — fine)      |
| Sidebar test assertion       | —                              | "orders Marketplace between Papia ASR and Dictionary"               | `components/__tests__/Sidebar.test.tsx:102`                         |

**Existing branding source of truth:**

- Narrative + naming system → `docs/skrebe/10-product/branding.md`
- Visual identity (marks, wordmark, colors, type) → `.claude/skills/papia-studio-design/`
- The branding doc (line 30) already lists `Papia ASR` as the current in-product label but predicts the rename to plain `Papia` in the "Recommended naming system" section.

---

## 3. Findings

### F1. "Papia ASR" leaks engineering jargon into chrome

**Where it surfaces to end-users:**

- Top nav (`NavLinks`) — desktop + mobile
- Left sidebar (`Sidebar`) — collapsed tooltip + expanded row
- AppHeader left chip on `/papia`
- Browser tab title on `/papia`
- Tools-grid card on marketing `/`
- Tools-grid card CTA "Try Papia ASR"

**Why it matters:** `ASR` is industry shorthand (automatic speech recognition). Translators, oral-history fieldworkers, and CV community users — the actual audience — won't know what it means. The Kriolu word **Papia** ("speak / talk") already does the work; ASR adds noise.

**Existing intent:** The Papia Studio brand doc (`docs/skrebe/10-product/branding.md` §"Recommended naming system") already names **Papia** as the umbrella-level audio brand, parallel to **Skrebe** (write). The in-product label simply hasn't been migrated yet.

**Naming collision to flag:** the tools-grid also lists **`papia CLI`** (lowercase — the published npm bin `papia lint …`). After the rename, two surfaces in the same grid would carry the name "papia". This is workable — Title-case `Papia` = the speech app, lowercase `papia` = the CLI command — and matches the convention used by GitHub / Linear / `gh` / `op`. **Design decision needed:** confirm the typographic-level distinction is sufficient, or introduce a stronger separator (e.g. `Papia CLI` as a Title-case product, with the command itself rendered in mono).

### F2. The umbrella "Papia Studio" is invisible inside the app

**Where the umbrella appears today:**

- Marketing landing page only (`/`)
- Browser tab `<title>` template (`"%s — Papia Studio"`)
- OpenGraph image
- Footer of marketing page

**Where it does NOT appear:**

- App routes `/skrebe`, `/papia`, `/marketplace`, `/dictionary`, `/editor/[id]`, `/glossary`, `/settings`
- Left sidebar header (says "Skrebe")
- AppHeader left chip (says the page-local name)

**Visual effect:** Once a user enters any app route, the only signal that all four tabs belong to the same studio is the **shared K icon**. The umbrella name "Papia Studio" never appears in chrome.

**Tension:** This was deliberate — the Phase-2 "v2-unified-marks" design pass codified **"the K is the brand"** (`docs/skrebe/10-product/branding.md:10`, design skill in `.claude/skills/papia-studio-design/`). The K icon _is_ the umbrella mark; relying on shared iconography (not shared wordmark) is the documented intent.

**However:** The user's confirmed preference during this audit is to add the umbrella **wordmark** to app chrome — specifically, to **replace the page-local name** in the AppHeader left chip with `Papia Studio`, letting the centered NavLinks indicate which product is active.

**Why this is reasonable despite the v2-unified-marks intent:**

- The four products today feel like silos because the page-local name dominates the left side of the header.
- The NavLinks highlight is a strong, always-visible active-state indicator — it can carry the "where am I" job alone.
- The shared K icon + shared umbrella name compound to make the studio identity unmistakable.

### F3. Tools-grid label casing is inconsistent

Today, in `components/marketing/tools.ts`:

| Card              | Current label           | Issue                                                  |
| ----------------- | ----------------------- | ------------------------------------------------------ |
| Skrebe            | `Skrebe`                | OK                                                     |
| ASR app           | **`Papia ASR`**         | will become `Papia` per F1                             |
| Dictionary        | `Dictionary`            | OK                                                     |
| CLI               | **`papia CLI`**         | lowercase `papia` inconsistent with sibling Title-case |
| VS Code extension | **`VS Code extension`** | "extension" should be Title-case in this context       |
| Marketplace       | `Marketplace`           | OK                                                     |

The grid reads like three different label conventions are mixed (product Title-case, command lowercase, sentence-case description). One pass to normalize.

### F4. Editor route header — unanswered question

The editor route `/editor/[id]` also uses `AppHeader`. If we replace the page-local name with `Papia Studio` everywhere, **where does the document title go?**

- (a) `[K] Papia Studio` in header; document title stays in the editor body chrome (likely already does).
- (b) `[K] Papia Studio › Document Name` breadcrumb in editor header only.
- (c) Editor is an exception: `[K] Document Name` in header; rely on K-icon alone for studio identity.

UX should decide explicitly — not implicitly.

### F5. Sidebar header still says "Skrebe"

`Sidebar.tsx:48-53` hard-codes "Skrebe" + tooltip "Dashboard (Skrebe)" because the sidebar is currently mounted on Skrebe pages. If the studio-name decision (F2) lands, the sidebar header is the **only** place where the page-local name might still make sense (sidebar belongs to Skrebe specifically — Papia / Marketplace / Dictionary use the top nav and don't render this sidebar).

Worth confirming with UX: is the sidebar a Skrebe-specific chrome element, or a studio-wide one?

---

## 4. Recommendations (locked-in decisions)

The following three were confirmed by the user during the audit:

### R1. Rename `Papia ASR` → `Papia` in all user-facing chrome

**In scope (user-facing strings):**

- `lib/nav-items.ts` — top nav label
- `lib/sidebar-nav-items.tsx` — sidebar nav label
- `app/(app)/papia/page.tsx` — `metadata.title` + AppHeader `title` prop
- `components/marketing/tools.ts` — card label + CTA copy

**Out of scope (keep as-is):**

- Route path `/papia` ✓ (already lowercase, no rename needed)
- File paths `app/(app)/papia/`, `components/papia/` ✓ (internal)
- JSDoc / code comments referencing "Papia ASR" ✓ (internal)
- ADR + docs references to "Papia ASR" ✓ (internal)
- Test assertion strings ✓ except where they assert UI-visible labels (`Sidebar.test.tsx:102` — update)

**Naming-collision resolution:** the lowercase `papia CLI` becomes Title-case `Papia CLI` (R3). Title-case `Papia` (the speech app) and Title-case `Papia CLI` (the command-line tool) coexist in the tools grid; in body copy / docs the CLI command itself is rendered in `monospace`. This matches GitHub's `gh` / 1Password's `op` precedent.

### R2. Umbrella `Papia Studio` in app chrome

**`AppHeader` left chip:**

```
Current (today):
+----------------------------------------------------------+
|  [K]  Skrebe        Skrebe  Papia ASR  Dictionary   [≡]  |
+----------------------------------------------------------+
  ▲ page-local name varies per route

Target:
+----------------------------------------------------------+
|  [K]  Papia Studio   [Skrebe]  Papia  Marketplace   [≡]  |
+----------------------------------------------------------+
  ▲ same on every app route       ▲ NavLinks highlight = active product
```

**Affected routes:** `/skrebe`, `/papia`, `/marketplace`, `/dictionary`, `/glossary`, `/settings`, `/editor/[id]` (pending F4 decision).

**Design considerations for UX:**

- Type weight / size relative to the K icon and to NavLinks (currently `text-sm font-bold` at 14px — likely fine).
- Whether the chip is clickable → routes to `/` (marketing landing) or `/skrebe` (default app home)?
- Visual relationship to the (existing) `WordmarkWithFlag` lockup — should the in-app chip carry the flag-bar accent, or stay typographic-only?
- `titleVisible` opacity behavior (used on Skrebe Home with hero scroll-fade) — should the studio name participate in that fade, or stay always-on?

### R3. Tools-grid label normalization

In `components/marketing/tools.ts`:

| Card        | Before              | After                   |
| ----------- | ------------------- | ----------------------- |
| Skrebe      | `Skrebe`            | `Skrebe`                |
| Speech app  | `Papia ASR`         | **`Papia`**             |
| Dictionary  | `Dictionary`        | `Dictionary`            |
| CLI         | `papia CLI`         | **`Papia CLI`**         |
| VS Code     | `VS Code extension` | **`VS Code Extension`** |
| Marketplace | `Marketplace`       | `Marketplace`           |

CTAs follow: `Try Papia ASR` → `Try Papia`; descriptions reviewed for consistency.

---

## 5. Open questions for UX

1. **F4 — Editor header:** which of (a), (b), (c) above?
2. **F5 — Sidebar header:** does "Skrebe" stay (sidebar belongs to Skrebe alone), or also become "Papia Studio"?
3. **R2 details:** clickable target? flag-bar accent in-chip? interaction with hero `titleVisible` fade?
4. **`papia CLI` ↔ `Papia` collision:** is the typographic-level distinction enough, or do we want a stronger visual separator (e.g. mono-render the command anywhere it appears alongside the app brand)?
5. **Mobile parity:** does the studio-name chip survive at `xs` viewport, or collapse to K-icon only? (Today the page-local name disappears on mobile via `hidden md:flex` in `AppHeader.tsx:34`.)
6. **Tagline placement:** the existing `WordmarkWithFlag` lockup supports a subtitle. Should the in-app chip ever surface "Bu ta papia. Nu ta skrebe." or similar — or is that reserved for marketing?

---

## 6. Explicitly out of scope

- **Logo / mark redesign.** The K-family icon system is locked (Phase 2 v2-unified-marks). Not revisiting.
- **Color palette / type scale.** Existing tokens stay.
- **Tagline rewrite.** `branding.md` already enumerates options; pick a winner separately.
- **Route restructuring.** No `/skrebe → /` or similar moves implied.
- **Internal naming.** ADRs, code identifiers, docstrings keep "Papia ASR" — only chrome / marketing copy changes.
- **Dictionary / Glossary / Marketplace renaming.** Audit confirmed those four labels read fine to non-technical users.

---

## 7. Suggested handoff

When design is ready, the implementation pass is small and mechanical:

- 1 file: `lib/nav-items.ts`
- 1 file: `lib/sidebar-nav-items.tsx`
- 1 file: `app/(app)/papia/page.tsx`
- 1 file: `components/marketing/tools.ts`
- 1 file per app route (`/skrebe`, `/papia`, `/marketplace`, `/dictionary`, `/glossary`, `/settings`, `/editor/[id]`) — update `title` prop on `<AppHeader>`
- 1 file: `components/__tests__/Sidebar.test.tsx` (assertion string)
- Optional: a follow-up doc update to `docs/skrebe/10-product/branding.md` reflecting the in-product migration.

No data migration, no schema changes, no API surface changes. A single PR is appropriate.
