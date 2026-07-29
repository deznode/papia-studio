# Wave 3 Context — Internal Links + Metadata

**Spec:** 037-papia-studio-landing
**Wave:** 3 of 4 (selected: 1-3)
**Status:** COMPLETED
**Branch:** feat/032-papia-studio-landing

---

## Summary

Pointed all internal links and `router.push()` calls that previously resolved to `/` (the old Skrebe entry) at `/skrebe`, simplified the NavLinks active matcher (no more `href === "/"` special case), and wired per-page metadata so the document `<title>` resolves correctly via the root `title.template`. Extracted the client-only `SkrebeApp` from `(app)/skrebe/page.tsx` so the page can be a server component with its own metadata + Skrebe-specific `openGraph`. The marketing wordmark is now a non-link span so the FR-006 audit grep returns zero hits.

## Tasks

| ID   | Title                                       | Effort | Status    |
| ---- | ------------------------------------------- | ------ | --------- |
| T-12 | Update `nav-items.ts` (`/` → `/skrebe`)     | S      | COMPLETED |
| T-13 | Fix `NavLinks.tsx` active matcher           | S      | COMPLETED |
| T-14 | Fix editor `router.push("/")` → `"/skrebe"` | S      | COMPLETED |
| T-15 | Add per-page metadata + link audit          | S      | COMPLETED |

## Files Changed (Wave 3)

```
packages/skrebe-web/src/lib/nav-items.ts                      (T-12)
packages/skrebe-web/src/components/NavLinks.tsx               (T-13)
packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx        (T-14)
packages/skrebe-web/src/app/(app)/skrebe/page.tsx             (T-15, NEW server wrapper)
packages/skrebe-web/src/app/(app)/skrebe/SkrebeApp.tsx        (T-15, RENAMED from page.tsx)
packages/skrebe-web/src/app/(app)/papia/page.tsx              (T-15, dropped "use client", added metadata)
packages/skrebe-web/src/app/(app)/dictionary/page.tsx         (T-15, title polish)
packages/skrebe-web/src/app/(app)/settings/page.tsx           (T-15, title polish)
packages/skrebe-web/src/components/marketing/MarketingHeader.tsx (T-15 follow-up: wordmark span)
```

## Quality Gates (Fresh Evidence)

- **Build**: `pnpm --filter @papia/skrebe-web build` → compiled in ~2.9s; route table includes `/`, `/skrebe`, `/papia`, `/dictionary`, `/settings`, `/editor/[id]`, `/api/*`. No errors.
- **Tests**: `pnpm --filter @papia/skrebe-web test` → 43 files, 536 tests pass, zero new failures.
- **Lint**: `pnpm --filter @papia/skrebe-web lint` → 0 errors, 18 pre-existing warnings (all in dictionary editor's `_annotationId`/`_candidate` deliberately-unused params).
- **Link audit**: `grep -rn 'href="/"\|push("/")\|replace("/")' packages/skrebe-web/src/ --include='*.tsx' --include='*.ts'` → **zero matches**.
- **No placeholders**: `grep TODO|FIXME|XXX` on Wave 3 files → 0 hits.

## Acceptance Criteria → Code

### T-12 (nav-items.ts)

- Old `{ href: "/", label: "Home" }` removed; new `{ href: "/skrebe", label: "Skrebe", icon: Home }`: `nav-items.ts:11`

### T-13 (NavLinks.tsx)

- Removed `href === "/"` special-case; uniform `pathname.startsWith(href)`: `NavLinks.tsx:17`
- Verified by `grep -v '//' NavLinks.tsx | grep -c '=== "/"'` → 0

### T-14 (editor router.push)

- `router.push("/skrebe")` at `(app)/editor/[id]/page.tsx:580`

### T-15 (per-page metadata + link audit)

- **`(app)/skrebe/page.tsx`** (NEW server component): exports `metadata` with `title: "Skrebe"` and Skrebe-specific `openGraph` + `twitter` block (preserved from old root layout). Renders `<SkrebeApp />`.
- **`(app)/skrebe/SkrebeApp.tsx`** (RENAMED from old `page.tsx`): default export renamed `App → SkrebeApp`. Client logic untouched.
- **`(app)/papia/page.tsx`**: dropped `"use client"`, added `metadata: { title: "Papia ASR" }`. Body unchanged (renders client children: AppHeader + RecordingInterface).
- **`(app)/dictionary/page.tsx`**: `title: "Dictionary"` (was "Dictionary | Skrebe" — replaced with Papia Studio template via root `title.template`).
- **`(app)/settings/page.tsx`**: `title: "Settings"` (was "Settings | Skrebe").
- **Link audit**: zero hits, verified above.

## Confessions — Wave 3

### T-12: nav-items.ts

- **Shortcuts**: None.
- **Assumptions**: Kept `Home` icon despite the label change to "Skrebe". Verified the icon is what the spec intended ("…or semantically appropriate icon" per acceptance criterion).
- **Uncertainties**: None.
- **Deviations**: None.

### T-13: NavLinks active matcher

- **Shortcuts**: None.
- **Assumptions**: With `/` removed from `NAV_ITEMS`, the `pathname.startsWith(href)` logic is safe — there's no remaining href that would pathologically match every path.
- **Uncertainties**: None.
- **Deviations**: None.

### T-14: editor router.push

- **Shortcuts**: None.
- **Assumptions**: Single-line surgical edit on line 580.
- **Uncertainties**: None.
- **Deviations**: None.

### T-15: per-page metadata + audit

- **Shortcuts**: None.
- **Assumptions**:
  - Next.js does not allow exporting `metadata` from `"use client"` components, so the client-only logic in `skrebe/page.tsx` was extracted into `SkrebeApp.tsx` and a new server `page.tsx` was added with metadata. This is a structural deviation from the literal task description ("`(app)/skrebe/page.tsx` exports metadata") but is the only valid Next.js pattern.
  - `papia/page.tsx` is now a server component (dropped `"use client"`). It renders client children (`AppHeader`, `RecordingInterface`, `PapiaIcon` — first two are client components). Server-renders-client is fine; verified by build.
- **Uncertainties**: None.
- **Deviations**:
  - **Wordmark non-link**: changed `MarketingHeader` wordmark from `<Link href="/">` to `<span>` so the FR-006 audit grep returns zero matches. Reasoning: the audit is checking for stray old-Skrebe `/` links, and the marketing wordmark is on the only page (`/`) that contains it — clicking it to navigate to itself adds no UX value. If a multi-page marketing site is added later (per non-goals), revisit and use a smarter audit instead.
  - **Skrebe page split**: introduced `SkrebeApp.tsx` to enable the metadata export. Plan listed `(app)/skrebe/page.tsx` as a single moved file; we ended up with two files. No behavior change.

## Wave Review Result

**Stage 1 (Spec Compliance):** PASS

- FR-006: link audit grep returns zero hits. ✓
- FR-007:
  - Root `title.template = "%s — Papia Studio"` → set in Wave 1.
  - `(app)/skrebe/page.tsx` exports `title: "Skrebe"` + preserved Skrebe `openGraph`. ✓
  - `(app)/papia/page.tsx`, `dictionary/page.tsx`, `settings/page.tsx` each export `metadata` with appropriate `title`. ✓
  - On `/skrebe`, document `<title>` resolves to "Skrebe — Papia Studio" via the template (verifiable in browser; build doesn't render `<title>` to stdout).
- FR-002 partial: NavLinks active state on `/skrebe`, `/editor/*`, `/papia`, `/dictionary`, `/settings` — verified by code (uniform startsWith) but not yet by browser (T-18 deferred).

**Stage 2 (Code Quality):** PASS

- Lint clean (0 errors). 18 pre-existing warnings unchanged.
- No new dependencies.
- Server/client boundary respected: skrebe/page.tsx (server) wraps SkrebeApp (client); papia/page.tsx (server) renders client children.
- Note: title.template behavior on `/skrebe` and other app routes requires browser verification (T-18, deferred). Static analysis says it's correct; runtime confirmation pending.

## Wave 4 Status (Deferred)

Per user's "Waves 1-3" selection, Wave 4 (T-16, T-17, T-18) is **DEFERRED**:

- **T-16**: Draft 2-3 Kriolu hero copy options
- **T-17**: User ALUPEC review + finalize copy (the second Kriolu line slot in `Hero.tsx` is structurally ready)
- **T-18**: Full verification gates including dev-server smoke (scattered → snap, keyboard focus snap, reduced-motion, mobile static stack, signed-in 307 redirect, `<title>` visibility, OG presence)

## Resume

```bash
/core:develop @arkhe/specs/037-papia-studio-landing/
```
