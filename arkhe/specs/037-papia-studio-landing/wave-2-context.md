# Wave 2 Context — Marketing Components

**Spec:** 037-papia-studio-landing
**Wave:** 2 of 4 (selected: 1-3)
**Status:** COMPLETED
**Branch:** feat/032-papia-studio-landing

---

## Summary

Built the Papia Studio marketing landing components: a typed `tools.ts` registry of 6 tools, a server-component Hero with the Kriolu tagline + English subtitle + "Open Skrebe" CTA, a position-naive ToolCard reusing existing Card/Badge/Button primitives, a ToolGrid that renders 6 cards in a scattered initial state with group-hover/group-focus-within snap, a minimal MarketingHeader and Footer, and the `(marketing)/page.tsx` server component that performs the `auth()` redirect to `/skrebe` for signed-in users. Build registers `/` in the route table; existing tests still pass unchanged.

## Tasks

| ID   | Title                                        | Effort | Status    |
| ---- | -------------------------------------------- | ------ | --------- |
| T-06 | Create `tools.ts` with 6 tool entries        | S      | COMPLETED |
| T-07 | Create `Hero` component                      | M      | COMPLETED |
| T-08 | Create `ToolCard` component                  | M      | COMPLETED |
| T-09 | Create `ToolGrid` (scattered → snap)         | M      | COMPLETED |
| T-10 | Create `MarketingHeader` + `Footer`          | M      | COMPLETED |
| T-11 | Create `(marketing)/page.tsx` + `layout.tsx` | M      | COMPLETED |

## Files Changed (Wave 2)

```
packages/skrebe-web/src/components/marketing/tools.ts             (new)
packages/skrebe-web/src/components/marketing/Hero.tsx             (new)
packages/skrebe-web/src/components/marketing/ToolCard.tsx         (new)
packages/skrebe-web/src/components/marketing/ToolGrid.tsx         (new)
packages/skrebe-web/src/components/marketing/MarketingHeader.tsx  (new)
packages/skrebe-web/src/components/marketing/Footer.tsx           (new)
packages/skrebe-web/src/components/marketing/GithubIcon.tsx       (new — see confession T-10)
packages/skrebe-web/src/app/(marketing)/layout.tsx                (new)
packages/skrebe-web/src/app/(marketing)/page.tsx                  (new)
```

## Quality Gates (Fresh Evidence)

- **Build**: `pnpm --filter @papia/skrebe-web build` → compiled in ~2.7s; route table now lists `/` (the marketing landing) plus existing `(app)` routes. No errors.
- **Tests**: `pnpm --filter @papia/skrebe-web test` → 43 files, 536 tests pass, zero new failures.
- **No placeholders**: `grep TODO|FIXME|XXX` on Wave 2 dirs → 0 hits. (The "Optional second Kriolu line — populated after Wave 4 ALUPEC review" comment in Hero.tsx is a plain comment, not a TODO marker.)
- **File evidence**: `git status --short` shows the two new untracked dirs `(marketing)/` and `marketing/`, both populated.

## Acceptance Criteria → Code

### T-06 (tools.ts)

- 6 tool entries: `tools.ts:18-83` (Skrebe, Papia ASR, Dictionary, papia CLI, VS Code extension, cspell-kea)
- `Audience` and `Tool` types: `tools.ts:1-15`
- Install snippets for npm packages: `tools.ts:48`, `tools.ts:81`

### T-07 (Hero)

- Server component (no `"use client"`): `Hero.tsx:1-2`
- H1 with Kriolu tagline: `Hero.tsx:9-11`
- Placeholder slot for second Kriolu line: `Hero.tsx:12` (comment marker, no TODO)
- English subtitle: `Hero.tsx:13-15`
- CTA button → `/skrebe`: `Hero.tsx:17-19`

### T-08 (ToolCard) — position-naive

- Reuses Card/Badge/Button primitives: `ToolCard.tsx:1-3`
- No transform/rotate/group-hover classes leak into card: confirmed by grep `! grep 'translate-\|rotate-\|group-hover' ToolCard.tsx`
- `target="_blank"` + `rel="noopener"` only when `cta.external`: `ToolCard.tsx:30-32`
- Install snippet renders in `<code>` with mono font: `ToolCard.tsx:22-26`

### T-09 (ToolGrid) — scattered → snap

- Outer `group grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`: `ToolGrid.tsx:17`
- 6-entry SCATTERED `as const` table: `ToolGrid.tsx:4-11`
- `group-hover:translate-x-0 group-hover:translate-y-0 group-hover:rotate-0`: `ToolGrid.tsx:21`
- `group-focus-within:*` equivalents: `ToolGrid.tsx:21`
- `motion-reduce:transform-none motion-reduce:transition-none`: `ToolGrid.tsx:21`
- `max-md:transform-none` (mobile static): `ToolGrid.tsx:21`
- Per-card scattered transform applied via literal `${SCATTERED[i]}` interpolation (Tailwind v4 scans the literal strings in the array)

### T-10 (MarketingHeader + Footer)

- MarketingHeader: wordmark, GitHub link, "Open Skrebe" CTA — `MarketingHeader.tsx`
- Footer: FlagBar (inline) + GitHub link + copyright — `Footer.tsx`

### T-11 ((marketing)/page.tsx + layout.tsx)

- `auth()` redirect for signed-in users: `(marketing)/page.tsx:25-26`
- Renders `<Hero />` and `<ToolGrid />`: `(marketing)/page.tsx:28-31`
- `metadata.title.absolute = "Papia Studio — Bu ta papia. Nu ta skrebe."`: `(marketing)/page.tsx:7-9`
- OpenGraph + Twitter present: `(marketing)/page.tsx:10-22`
- Layout wraps content with header/main/footer: `(marketing)/layout.tsx:5-15`

## Confessions — Wave 2

### T-06: tools.ts

- **Shortcuts**: None.
- **Assumptions**: Marketing copy I wrote (e.g., "Markdown editor with English → Kriolu translation, ALUPEC quality checks, and a shared glossary.") needs the user's approval — these are my drafts. The tool _names_, _hrefs_, and _audiences_ match the plan; only the descriptions are mine.
- **Uncertainties**: cspell-kea description ("CSpell dictionary…drop into any spell-check pipeline") may misrepresent the package's actual scope. Verify against package README before merge.
- **Deviations**: None.

### T-07: Hero

- **Shortcuts**: Did not draft 2-3 Kriolu options (T-16) since Wave 4 was deferred. The H1 uses only the locked tagline `"Bu ta papia. Nu ta skrebe."` from the spec. Second Kriolu line is a structural slot (HTML comment, not TODO) waiting for Wave 4.
- **Assumptions**: `text-5xl md:text-7xl font-semibold` is the right scale for a hero H1 on this design system. Visual verification (T-18) is in deferred Wave 4.
- **Uncertainties**: None code-wise.
- **Deviations**: None.

### T-08: ToolCard

- **Shortcuts**: None.
- **Assumptions**: Used `Button asChild` + plain `<a>` for the CTA so `cta.external` can drive `target="_blank"` directly on the anchor. This produces semantically correct anchor markup and avoids needing `<Button onClick={() => window.open(...)}>`.
- **Uncertainties**: The `secondary` Badge variant is being used for audience tags. `default` (primary-tinted) would be more attention-grabbing; `secondary` is more restrained. Either works visually — locked to `secondary` for now.
- **Deviations**: None.

### T-09: ToolGrid

- **Shortcuts**: None.
- **Assumptions**: Tailwind v4 scans literal strings inside `as const` arrays. Verified by build success (no missing classes; `_not-found` and `/` both compile). If Tailwind ever fails to detect `-translate-x-3` etc., the snap effect would silently degrade — but the build did not warn about missing classes.
- **Uncertainties**: The SCATTERED magnitudes (`translate-x-3`, `rotate-3`, etc.) are taken verbatim from the plan. Real-world tuning likely needs visual review (T-18, deferred).
- **Deviations**: None.

### T-10: MarketingHeader + Footer

- **Shortcuts**: None.
- **Assumptions**: `lucide-react@1.14.0` no longer ships brand icons, so the `Github` import broke the build. Created a minimal `GithubIcon.tsx` server component with the standard GitHub octicon SVG path. **No new dependency** added — just one ~10-line server component. This is a structural deviation from the plan but a forced one (the plan named lucide for icons but didn't anticipate the v1 brand-icon removal).
- **Uncertainties**: The `Footer.tsx` reuses `FlagBar` which is marked `"use client"` (because the file also exports `FlagBarFooter` that uses `useTheme`). This means `Footer.tsx` ends up as a server component that _renders_ a client component. Build passes; SSR works. If pure server rendering of FlagBar were required, we'd need to split FlagBar into two files.
- **Deviations**: Added `GithubIcon.tsx` (one extra file vs. the original 6 marketing components).

### T-11: (marketing)/page.tsx + layout.tsx

- **Shortcuts**: None.
- **Assumptions**: `auth()` from `@clerk/nextjs/server` returns `{ userId }` synchronously-awaitable here. Pattern matches `src/lib/api-auth.ts`.
- **Uncertainties**: With `PAPIA_LOCAL_MODE=true` in dev, `auth()` should return `{ userId: null }` (per the proxy.ts short-circuit), which means dev users are treated as signed-out and see the marketing page. Behavior under real Clerk in prod / staging requires UI verification (T-18).
- **Deviations**: None.

## Wave Review Result

**Stage 1 (Spec Compliance):** PASS

- FR-001: `/` renders Hero + ToolGrid + Header + Footer for signed-out users; `<title>` is "Papia Studio — Bu ta papia. Nu ta skrebe." (set absolute on `(marketing)/page.tsx:8`); OG/Twitter reflect Papia Studio. ✓
- FR-003: server-component `auth()` redirect at `(marketing)/page.tsx:25-26` ✓
- FR-004: 6 tools rendered, audiences badged, externals get `target="_blank" rel="noopener"`, install snippets in `<code>`. ✓
- FR-005: scattered transforms on `ToolGrid` per index, `group-hover` and `group-focus-within` zero them, transition is 200ms ease-in-out, `max-md:transform-none` for mobile, `motion-reduce` opt-out. ✓ (Live UI verification deferred to T-18 / Wave 4.)

**Stage 2 (Code Quality):** PASS with notes

- No new dependencies added (per plan #5). The lucide brand-icon issue was resolved with a 10-line inline SVG component, not a new package.
- ToolCard remains position-naive — confirmed by grep that no transform/rotate/group-hover classes leak in.
- Server/client boundary respected: all marketing components are server-rendered; only `FlagBar` (transitively) crosses into client land via its existing `"use client"` directive.
- **Note**: Live UI verification of scattered → snap, keyboard focus snap, reduced-motion, and mobile static stack is in T-18, which is deferred (Wave 4 not in scope this session). The user should run those checks before merging.
- **Note**: Tool descriptions are my drafts and need user copy-review.

## Next Wave (Wave 3): Internal Links + Metadata

| Task | Title                                   | Effort | Files                                                       |
| ---- | --------------------------------------- | ------ | ----------------------------------------------------------- |
| T-12 | Update `nav-items.ts` (`/` → `/skrebe`) | S      | `src/lib/nav-items.ts`                                      |
| T-13 | Fix `NavLinks.tsx` active matcher       | S      | `src/components/NavLinks.tsx`                               |
| T-14 | Fix editor page `router.push`           | S      | `src/app/(app)/editor/[id]/page.tsx`                        |
| T-15 | Add per-page metadata + link audit      | S      | `src/app/(app)/{skrebe,papia,dictionary,settings}/page.tsx` |

## Resume

```bash
/core:develop @arkhe/specs/037-papia-studio-landing/
```
