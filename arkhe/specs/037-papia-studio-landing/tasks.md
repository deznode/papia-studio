# Papia Studio Landing Page — Task Breakdown

**Spec:** 037-papia-studio-landing
**Created:** 2026-05-06

---

## Dependency Graph

```
graph TD
    subgraph Wave1["Wave 1: Route Restructure"]
        T1["T-01: Create (app) and (marketing) route groups"]
        T2["T-02: Move routes into (app) group"]
        T3["T-03: Thin root layout.tsx"]
        T4["T-04: Create (app)/layout.tsx with app chrome"]
        T5["T-05: Verify route compilation"]
    end
    
    subgraph Wave2["Wave 2: Marketing Components"]
        T6["T-06: Create tools.ts with 6 tool entries"]
        T7["T-07: Create Hero component"]
        T8["T-08: Create ToolCard component"]
        T9["T-09: Create ToolGrid component"]
        T10["T-10: Create MarketingHeader + Footer"]
        T11["T-11: Create (marketing)/page.tsx"]
    end
    
    subgraph Wave3["Wave 3: Internal Links + Metadata"]
        T12["T-12: Update nav-items.ts (/ → /skrebe)"]
        T13["T-13: Fix NavLinks.tsx active matcher"]
        T14["T-14: Fix editor page router.push"]
        T15["T-15: Add per-page metadata to (app) routes"]
    end
    
    subgraph Wave4["Wave 4: Kriolu Copy + Verification"]
        T16["T-16: Draft Kriolu hero copy (2-3 options)"]
        T17["T-17: User ALUPEC review + finalize copy"]
        T18["T-18: Full verification gates"]
    end
    
    T5 --> T6
    T5 --> T12
    T6 --> T7
    T6 --> T8
    T9 --> T11
    T8 --> T9
    T11 --> T16
    T12 --> T13
    T13 --> T14
    T14 --> T15
    T15 --> T16
    T16 --> T17
    T17 --> T18
```

---

## Wave Summary

| Wave | Tasks | Total Effort | Goal |
|------|-------|--------------|------|
| **Wave 1** | T-01 to T-05 | 6h | Restructure routes, thin layouts |
| **Wave 2** | T-06 to T-11 | 8h | Build marketing components |
| **Wave 3** | T-12 to T-15 | 3h | Audit and fix links; add metadata |
| **Wave 4** | T-16 to T-18 | 2h | Finalize Kriolu copy; verify all gates |
| **TOTAL** | 18 tasks | **19h** | - |

---

## Tasks

### T-01: Create (app) and (marketing) route groups

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/`
**Status**: pending

#### Description
Create two route-group directories in `src/app/`: `(app)/` and `(marketing)/`. These groups will allow separate layouts and chrome for the app vs. marketing pages.

#### Acceptance Criteria
- [ ] Directory `src/app/(app)/` exists
- [ ] Directory `src/app/(marketing)/` exists
- [ ] Both directories show in `git ls-files` after staging

#### Technical Notes
Route groups in Next.js are transparent to the URL structure. `(app)/skrebe/page.tsx` serves at `/skrebe`, not `/(app)/skrebe`.

#### Verification
```bash
ls -d packages/skrebe-web/src/app/{@,}(app) packages/skrebe-web/src/app/{@,}(marketing)
```
**Expected**: Both directories listed

---

### T-02: Move routes into (app) group

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 1
**Depends on**: T-01
**Files**: `packages/skrebe-web/src/app/`
**Status**: pending

#### Description
Move existing app routes (`page.tsx` → `skrebe/page.tsx`, `editor/`, `papia/`, `dictionary/`, `settings/`) into `(app)/` group. Verbatim moves; no code changes.

#### Acceptance Criteria
- [ ] `src/app/page.tsx` removed
- [ ] `src/app/(app)/skrebe/page.tsx` exists (identical to old page.tsx)
- [ ] `src/app/(app)/editor/`, `papia/`, `dictionary/`, `settings/` exist
- [ ] All `@/...` imports still resolve

#### Technical Notes
File moves don't break path resolution — all imports relative to `src/` root work unchanged.

#### Verification
```bash
test -f packages/skrebe-web/src/app/(app)/skrebe/page.tsx && \
test ! -f packages/skrebe-web/src/app/page.tsx && \
test -d packages/skrebe-web/src/app/(app)/editor
```
**Expected**: All tests pass (exit code 0)

---

### T-03: Thin root layout.tsx

**Type**: task
**Priority**: P1
**Effort**: M
**Wave**: 1
**Depends on**: T-01
**Files**: `packages/skrebe-web/src/app/layout.tsx`
**Status**: pending

#### Description
Refactor `src/app/layout.tsx` to keep only:
- `<html>` and `<body>` tags
- `ClerkProvider` (needed for auth() in both route groups)
- `ThemeProvider` (global theme toggle)
- `viewport` export
- `metadata` with Papia Studio default + title.template

Remove from root:
- `PanuDiTerra`, `FlagBarFooter` (move to app layout)
- `SettingsProvider`, `StorageModeProvider` (move to app layout)
- `SonnerToaster`, `DemoSeedLoader` (move to app layout)
- Skrebe-specific metadata (replace with Papia Studio defaults)

#### Acceptance Criteria
- [ ] Root layout is ~30 lines (was ~60)
- [ ] ClerkProvider wraps {children}
- [ ] ThemeProvider wraps {children}
- [ ] `metadata.title.template` set to `"%s — Papia Studio"`
- [ ] Skrebe-specific providers removed
- [ ] No linting errors in updated file

#### Technical Notes
Keep `dynamic = "force-dynamic"` for v1 — both route groups benefit from it and optimizing later is cheap.

#### Verification
```bash
wc -l packages/skrebe-web/src/app/layout.tsx && \
grep -q 'title\.template' packages/skrebe-web/src/app/layout.tsx
```
**Expected**: Line count ≤ 40, template found

---

### T-04: Create (app)/layout.tsx with app chrome

**Type**: task
**Priority**: P1
**Effort**: M
**Wave**: 1
**Depends on**: T-03
**Files**: `packages/skrebe-web/src/app/(app)/layout.tsx`
**Status**: pending

#### Description
Create `src/app/(app)/layout.tsx` with app-side chrome:
- `PanuDiTerra` (brand background)
- `FlagBarFooter` (Kabuverdianu footer)
- `SettingsProvider` (user settings context)
- `StorageModeProvider` (IndexedDB/Filesystem mode)
- `SonnerToaster` (toast notifications)
- `DemoSeedLoader` (demo data hydration)

These wrap `{children}` and only apply to `/skrebe`, `/editor/*`, `/papia`, `/dictionary`, `/settings`.

#### Acceptance Criteria
- [ ] File created at `src/app/(app)/layout.tsx`
- [ ] All 6 providers/components imported and rendered
- [ ] Structure: `<PanuDiTerra> ... <FlagBarFooter> ... {children}`
- [ ] No linting errors

#### Technical Notes
Copy the provider/component structure directly from the root layout's `<body>`. No changes to their logic.

#### Verification
```bash
grep -q 'PanuDiTerra\|FlagBarFooter\|SettingsProvider\|StorageModeProvider' \
  packages/skrebe-web/src/app/\(app\)/layout.tsx
```
**Expected**: All 4 strings found

---

### T-05: Verify route compilation

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 1
**Depends on**: T-04
**Files**: N/A
**Status**: pending

#### Description
Build the Next.js app to verify all routes compile and no missing page errors occur.

#### Acceptance Criteria
- [ ] `pnpm build:web` succeeds
- [ ] No "missing-page" errors
- [ ] No type errors from moved routes
- [ ] All route groups recognized

#### Technical Notes
This is a hard gate before Wave 2. No implementation proceeds without a clean build.

#### Verification
```bash
cd packages/skrebe-web && pnpm build 2>&1 | tail -20
```
**Expected**: No errors, "generated successfully" message

---

### T-06: Create tools.ts with 6 tool entries

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 2
**Depends on**: T-05
**Files**: `packages/skrebe-web/src/components/marketing/tools.ts`
**Status**: pending

#### Description
Create `src/components/marketing/tools.ts` with TypeScript array of 6 tools:
1. Skrebe → `/skrebe` (Translators, Diaspora)
2. Papia ASR → `/papia` (Researchers, CV Community)
3. Dictionary → `/dictionary` (Everyone)
4. papia CLI → npm `@papia/text-cli` (Developers)
5. VS Code extension → marketplace `joaquimscosta.vscode-papia` (Developers)
6. cspell-kea → npm `@papia/cspell-kea` (Developers)

Each entry: `{ id, name, description, audiences[], cta: { label, href, external? }, install? }`.

#### Acceptance Criteria
- [ ] Type `Audience` defined with 6 values
- [ ] Type `Tool` defined with all fields
- [ ] `TOOLS` array exports 6 entries
- [ ] Each entry has `id`, `name`, `description`, `audiences`, `cta`
- [ ] `install` field populated for npm packages
- [ ] No linting errors

#### Technical Notes
Use the wordlist and existing product names (papia, skrebe, etc.). CTA hrefs are URLs (npm) or paths (/skrebe).

#### Verification
```bash
grep -c '"id":' packages/skrebe-web/src/components/marketing/tools.ts
```
**Expected**: 6 (one per tool)

---

### T-07: Create Hero component

**Type**: task
**Priority**: P1
**Effort**: M
**Wave**: 2
**Depends on**: T-06
**Files**: `packages/skrebe-web/src/components/marketing/Hero.tsx`
**Status**: pending

#### Description
Create `src/components/marketing/Hero.tsx` — a server component rendering:
- H1: Kriolu tagline "Bu ta papia. Nu ta skrebe."
- Optional second Kriolu line (placeholder for user input in Wave 4)
- Small English subtitle underneath
- Primary CTA button → `/skrebe` ("Open Skrebe")

Use existing design tokens from `globals.css` (`--primary`, `--foreground`). Simple layout, no animations for v1.

#### Acceptance Criteria
- [ ] Component is a server component (no `"use client"`)
- [ ] Renders H1 with Kriolu tagline
- [ ] Has placeholder for second Kriolu line
- [ ] Renders English subtitle
- [ ] Has CTA button linking to `/skrebe`
- [ ] Uses Tailwind classes for layout/spacing
- [ ] No console warnings or errors

#### Technical Notes
Hero is at the top of the page, high visual priority. Keep it clean — avoid decorative elements for v1.

#### Verification
```bash
grep -q '"Bu ta papia\|Open Skrebe' packages/skrebe-web/src/components/marketing/Hero.tsx
```
**Expected**: Both strings found

---

### T-08: Create ToolCard component

**Type**: task
**Priority**: P1
**Effort**: M
**Wave**: 2
**Depends on**: T-06
**Files**: `packages/skrebe-web/src/components/marketing/ToolCard.tsx`
**Status**: pending

#### Description
Create `src/components/marketing/ToolCard.tsx` — a server component that renders a single tool card.

Props: `{ name, description, audiences, cta: { label, href, external? }, install? }`

Layout:
- Card container (uses existing `Card` primitive from `ui/`)
- Tool name as H3
- One-line description
- Audience badges (uses existing `Badge` primitive)
- CTA button (uses existing `Button` primitive) with `external` check for target="_blank"
- Optional install snippet in monospace

#### Acceptance Criteria
- [ ] Props destructured correctly
- [ ] Renders Card, Badge, Button primitives (no custom copies)
- [ ] name, description, audiences, CTA rendered
- [ ] External links have target="_blank"
- [ ] install snippet (if present) in <code> tag with mono font
- [ ] No console warnings

#### Technical Notes
Reuse `Card`, `Badge`, `Button` from `src/components/ui/` — no forks. Let the primitives handle styling.

#### Verification
```bash
grep -q 'Card\|Badge\|Button\|href' packages/skrebe-web/src/components/marketing/ToolCard.tsx
```
**Expected**: All 4 strings found

---

### T-09: Create ToolGrid component

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 2
**Depends on**: T-08
**Files**: `packages/skrebe-web/src/components/marketing/ToolGrid.tsx`
**Status**: pending

#### Description
Create `src/components/marketing/ToolGrid.tsx` — a server component that renders all 6 tools in a responsive grid.

Maps `TOOLS` array and renders `ToolCard` for each.

Grid layout: `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` (mobile → tablet → desktop).

#### Acceptance Criteria
- [ ] Imports `TOOLS` from tools.ts
- [ ] Maps TOOLS and renders ToolCard per item
- [ ] Uses Tailwind grid with responsive columns
- [ ] No console warnings

#### Technical Notes
Straightforward map + render. No sorting or filtering for v1.

#### Verification
```bash
grep -q 'TOOLS.*map\|ToolCard' packages/skrebe-web/src/components/marketing/ToolGrid.tsx
```
**Expected**: Both patterns found

---

### T-10: Create MarketingHeader + Footer components

**Type**: task
**Priority**: P1
**Effort**: M
**Wave**: 2
**Depends on**: T-05
**Files**: `packages/skrebe-web/src/components/marketing/MarketingHeader.tsx`, `packages/skrebe-web/src/components/marketing/Footer.tsx`
**Status**: pending

#### Description
Create two components for marketing layout chrome:

**MarketingHeader.tsx**:
- Wordmark "Papia Studio" (text)
- Right side: "Open Skrebe" CTA button linking to `/skrebe`
- Small GitHub icon link to `https://github.com/deznode/papia-studio`
- Sticky top, subtle border-bottom, minimal

**Footer.tsx**:
- Inline FlagBar component (reuse from `src/components/FlagBar.tsx`)
- GitHub link
- Copyright line with current year

#### Acceptance Criteria
- [ ] Both files created
- [ ] MarketingHeader has wordmark, CTA, GitHub link
- [ ] Footer has FlagBar, GitHub link, copyright
- [ ] No custom styling — reuse tokens from globals.css
- [ ] No console warnings

#### Technical Notes
~15 lines each. Don't refactor AppHeader — keep them separate for now.

#### Verification
```bash
test -f packages/skrebe-web/src/components/marketing/MarketingHeader.tsx && \
test -f packages/skrebe-web/src/components/marketing/Footer.tsx
```
**Expected**: Both files exist

---

### T-11: Create (marketing)/page.tsx and (marketing)/layout.tsx

**Type**: task
**Priority**: P1
**Effort**: M
**Wave**: 2
**Depends on**: T-10
**Files**: `packages/skrebe-web/src/app/(marketing)/page.tsx`, `packages/skrebe-web/src/app/(marketing)/layout.tsx`
**Status**: pending

#### Description
Create two files for the marketing landing:

**(marketing)/layout.tsx**:
- Renders `MarketingHeader`
- Renders `{children}` inside a centered max-width container
- Renders `Footer`
- No providers (all inherit from root layout)

**(marketing)/page.tsx**:
- Server component with `auth()` check: if signed-in, redirect to `/skrebe`
- Renders `<Hero />` and `<ToolGrid />`
- Has `metadata` export: `title: { absolute: "Papia Studio — Bu ta papia. Nu ta skrebe." }`

#### Acceptance Criteria
- [ ] Both files created
- [ ] layout wraps content with header/footer
- [ ] page checks auth() and redirects if signed-in
- [ ] page renders Hero + ToolGrid
- [ ] metadata set correctly
- [ ] No linting errors

#### Technical Notes
The auth check uses `@clerk/nextjs/server` — already used elsewhere in the codebase.

#### Verification
```bash
grep -q 'auth().*redirect\|<Hero\|<ToolGrid' packages/skrebe-web/src/app/\(marketing\)/page.tsx
```
**Expected**: All patterns found

---

### T-12: Update nav-items.ts

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 3
**Depends on**: T-05
**Files**: `packages/skrebe-web/src/lib/nav-items.ts`
**Status**: pending

#### Description
Update the NAV_ITEMS array in `src/lib/nav-items.ts`:
- Change `{ href: "/", label: "Home", icon: Home }` to `{ href: "/skrebe", label: "Skrebe", icon: Home }`

This is the single source of truth for NavLinks and UserMenu.

#### Acceptance Criteria
- [ ] Old entry removed
- [ ] New entry has `href: "/skrebe"`
- [ ] Label changed to "Skrebe" (or semantically appropriate icon)
- [ ] File lints without errors

#### Technical Notes
NAV_ITEMS is used by NavLinks.tsx and UserMenu.tsx. This one change propagates everywhere.

#### Verification
```bash
grep '/skrebe' packages/skrebe-web/src/lib/nav-items.ts
```
**Expected**: `/skrebe` found in file

---

### T-13: Fix NavLinks.tsx active matcher

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 3
**Depends on**: T-12
**Files**: `packages/skrebe-web/src/components/NavLinks.tsx`
**Status**: pending

#### Description
Remove the `href === "/"` special-case in the active link matcher (line ~18).

Since `/` no longer serves app content, the uniform `pathname.startsWith(href)` logic works for all links.

#### Acceptance Criteria
- [ ] `href === "/"` special-case removed
- [ ] Active matcher uses `pathname.startsWith(href)` uniformly
- [ ] NavLinks still highlight correctly on `/skrebe`, `/editor/*`, etc.
- [ ] No linting errors

#### Technical Notes
This is cleanup, not a blocker. The old special-case is dead code after T-12.

#### Verification
```bash
grep -v '//' packages/skrebe-web/src/components/NavLinks.tsx | grep -c '=== "/"'
```
**Expected**: 0 (no matches outside comments)

---

### T-14: Fix editor page router.push

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 3
**Depends on**: T-05
**Files**: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`
**Status**: pending

#### Description
Change `router.push("/")` to `router.push("/skrebe")` on line ~580 in the editor page.

Single find-replace.

#### Acceptance Criteria
- [ ] Line 580 (or nearby) changed from `"/"` to `"/skrebe"`
- [ ] No other changes to the file
- [ ] File lints without errors

#### Technical Notes
This is the only internal router.push to root. Confirmation grep in T-15 checks for any remaining.

#### Verification
```bash
grep -n 'router\.push.*"/skrebe"' packages/skrebe-web/src/app/\(app\)/editor/\[id\]/page.tsx
```
**Expected**: Line number found

---

### T-15: Add per-page metadata to (app) routes + link audit

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 3
**Depends on**: T-14
**Files**: `packages/skrebe-web/src/app/(app)/{skrebe,papia,dictionary,settings}/page.tsx`
**Status**: pending

#### Description
1. Add `metadata` export to each of the 4 app routes:
   - `skrebe/page.tsx`: `title: "Skrebe", description: "..."`, preserve Skrebe openGraph
   - `papia/page.tsx`: `title: "Papia ASR"`
   - `dictionary/page.tsx`: `title: "Dictionary"`
   - `settings/page.tsx`: `title: "Settings"`

2. Run confirmation grep to ensure no stray `href="/"` or `push("/")` remain:
   ```bash
   grep -rn 'href="/"\|push("/")' packages/skrebe-web/src/ --include="*.tsx" --include="*.ts"
   ```
   Expected: zero matches (excluding comments).

#### Acceptance Criteria
- [ ] All 4 pages have `metadata` export
- [ ] Titles set correctly
- [ ] Skrebe openGraph preserved
- [ ] Confirmation grep returns zero stray links
- [ ] Files lint without errors

#### Technical Notes
Metadata exports merge top-down — per-page overrides apply via the `title.template` from root layout.

#### Verification
```bash
grep -l 'export const metadata' packages/skrebe-web/src/app/\(app\)/{skrebe,papia,dictionary,settings}/page.tsx | wc -l
```
**Expected**: 4 (all files have metadata)

---

### T-16: Draft Kriolu hero copy (2-3 options)

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 4
**Depends on**: T-11
**Files**: N/A (draft only)
**Status**: pending

#### Description
Draft 2–3 hero tagline options in addition to the main "Bu ta papia. Nu ta skrebe." Each should be ~1 Kriolu sentence + small English subtitle.

Examples (you write real ones):
- Option A: "Ferramenta pa nos lingua." (Tools for our language) + "Speech, writing, and code for Cape Verdean Kriolu"
- Option B: (another Kriolu line grounded in wordlist and context)
- Option C: (another variant)

These are candidates for user ALUPEC review. Present 2–3 options clearly separated.

#### Acceptance Criteria
- [ ] 2–3 options drafted
- [ ] Each has 1 Kriolu sentence + English subtitle
- [ ] Drafted options presented to user in separate message

#### Technical Notes
Grounding: Read the wordlist and existing Skrebe docs for appropriate vocabulary. This is for user refinement, not final.

#### Verification
```bash
# Just confirm options exist for presentation
echo "Options ready for user review"
```
**Expected**: User provides feedback

---

### T-17: User ALUPEC review + finalize copy

**Type**: task
**Priority**: P1
**Effort**: S
**Wave**: 4
**Depends on**: T-16
**Files**: `packages/skrebe-web/src/components/marketing/Hero.tsx`
**Status**: pending

#### Description
User reviews the 3 draft options and selects 1, or provides ALUPEC corrections.

Once finalized, update the Hero component's placeholder second Kriolu line with the chosen text.

#### Acceptance Criteria
- [ ] User selects one option OR provides corrected text
- [ ] Hero.tsx updated with final Kriolu line
- [ ] File lints without errors

#### Technical Notes
This is a checkpoint task — blocks final verification gate until copy is locked.

---

### T-18: Full verification gates

**Type**: task
**Priority**: P1
**Effort**: M
**Wave**: 4
**Depends on**: T-17
**Files**: N/A
**Status**: pending

#### Description
Run all verification gates to confirm the feature is complete:

1. **Build**: `pnpm build:web` succeeds
2. **Lint**: `pnpm lint` passes on modified files
3. **Type check**: `pnpm typecheck` passes
4. **Tests**: `pnpm test:web` passes (existing tests unchanged)
5. **Dev server smoke** (localhost:3001):
   - `/` (signed-out): renders hero + 6 tool cards + footer
   - `/` (signed-in): redirects to `/skrebe` (Network tab shows 308)
   - `/skrebe`: identical to old `/` (PanuDiTerra visible, FlagBarFooter visible)
   - `/editor/<id>`, `/papia`, `/dictionary`, `/settings`: render with app chrome, NavLinks correct
   - "Open Skrebe" CTA on `/`: navigates to `/skrebe`
   - External CTAs (npm, marketplace): open in new tab
6. **View source**: `<title>` is "Papia Studio — Bu ta papia. Nu ta skrebe.", OG tags present
7. **Internal link audit**: `grep -rn 'href="/"\|push("/")' packages/skrebe-web/src/` returns zero

#### Acceptance Criteria
- [ ] `pnpm build:web` succeeds
- [ ] `pnpm lint` passes
- [ ] `pnpm test:web` passes
- [ ] Dev server starts without errors
- [ ] All routes render correctly
- [ ] Signed-in redirect works (308)
- [ ] All CTAs functional
- [ ] No console errors
- [ ] Internal link grep returns zero stray links

#### Technical Notes
This is the final gate. All waves must pass verification before merge.

#### Verification
```bash
cd packages/skrebe-web && \
pnpm build 2>&1 | tail -3 && \
pnpm lint 2>&1 | tail -3 && \
pnpm test:web 2>&1 | tail -3
```
**Expected**: All three commands succeed (exit code 0)

---

## Effort Breakdown

- **Wave 1 (Restructure)**: ~6h — straightforward moves + layout refactoring
- **Wave 2 (Components)**: ~8h — 5 components + data file, all using existing primitives
- **Wave 3 (Links)**: ~3h — surgical edits + grep check
- **Wave 4 (Copy + Gates)**: ~2h — short copy review + comprehensive smoke testing

**Total estimated:** ~19 hours across 4 waves

---

## Next Steps

Proceed to Phase 4 (Implementation) to begin Wave 1 work.
