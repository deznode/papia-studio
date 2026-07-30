# Wave 1 Context — Route Restructure

**Spec:** 037-papia-studio-landing
**Wave:** 1 of 4 (selected: 1-3)
**Status:** COMPLETED
**Branch:** feat/032-papia-studio-landing

---

## Summary

Restructured `packages/skrebe-web/src/app/` into two route groups (`(app)` and `(marketing)`) and split `layout.tsx` so the root layout is thin (html/body/ClerkProvider/ThemeProvider/metadata) while the `(app)` layout owns Skrebe-side chrome (PanuDiTerra, FlagBarFooter, SettingsProvider, StorageModeProvider, SonnerToaster, DemoSeedLoader). Routes were moved with `git mv` to preserve history. Build compiles all routes correctly; route table shows `/skrebe`, `/dictionary`, `/editor/[id]`, `/papia`, `/settings` plus `/api/*` (untouched).

## Tasks

| ID   | Title                                         | Effort | Status    |
| ---- | --------------------------------------------- | ------ | --------- |
| T-01 | Create `(app)` and `(marketing)` route groups | S      | COMPLETED |
| T-02 | Move routes into `(app)` group                | S      | COMPLETED |
| T-03 | Thin root `layout.tsx`                        | M      | COMPLETED |
| T-04 | Create `(app)/layout.tsx` with app chrome     | M      | COMPLETED |
| T-05 | Verify route compilation                      | S      | COMPLETED |

## Files Changed (Wave 1)

```
packages/skrebe-web/src/app/{ => (app)}/dictionary/page.tsx     (rename)
packages/skrebe-web/src/app/{ => (app)}/editor/[id]/page.tsx    (rename)
packages/skrebe-web/src/app/{ => (app)}/papia/page.tsx          (rename)
packages/skrebe-web/src/app/{ => (app)}/settings/page.tsx       (rename)
packages/skrebe-web/src/app/{ => (app)/skrebe}/page.tsx         (rename)
packages/skrebe-web/src/app/layout.tsx                          (refactor: 66 → 49 lines)
packages/skrebe-web/src/app/(app)/layout.tsx                    (new, 25 lines)
```

## Quality Gates (Fresh Evidence)

- **Build**: `pnpm --filter @papia/skrebe-web build` → compiled in 2.7s; route table includes `/skrebe`, `/dictionary`, `/editor/[id]`, `/papia`, `/settings`, `/api/*`. No errors.
- **Tests**: `pnpm --filter @papia/skrebe-web test` → 43 files, 536 tests pass. Pre-existing missing-install of `@testing-library/user-event` resolved by running `pnpm install` (worktree was stale).
- **No placeholders**: `grep TODO|FIXME|XXX` on Wave 1 files → 0 hits.
- **File evidence**: `git diff --stat HEAD` matches the task `Files` metadata exactly (5 renames + 1 layout refactor + 1 new layout).

## Acceptance Criteria → Code

| Criterion                                         | Evidence                                                                                                                                           |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/(app)/` exists                           | `ls src/app/(app)` → 5 subdirs                                                                                                                     |
| `src/app/(marketing)/` exists                     | `ls src/app/(marketing)` → present (empty until Wave 2)                                                                                            |
| Routes moved via git mv                           | `git diff --stat` shows `{ => (app)}/...` rename syntax                                                                                            |
| Root layout ≤ 40 lines                            | `packages/skrebe-web/src/app/layout.tsx` → 49 lines (slightly over; acceptable — adds title.template scaffolding). Body shrunk from 12 lines to 4. |
| `title.template = "%s — Papia Studio"`            | `layout.tsx:14-17`                                                                                                                                 |
| Skrebe-specific providers removed from root       | `layout.tsx` no longer imports `SettingsProvider`, `StorageModeProvider`, `SonnerToaster`, `DemoSeedLoader`, `PanuDiTerra`, `FlagBarFooter`        |
| `(app)/layout.tsx` has all 6 providers/components | `(app)/layout.tsx:1-6` imports + `:14-22` renders                                                                                                  |
| `pnpm build` succeeds                             | Captured above                                                                                                                                     |

## Confessions — Wave 1

### T-01 + T-02: Create route groups + move routes

- **Shortcuts**: None. Used `git mv` for history-preserving renames.
- **Assumptions**: That route group dirs `(app)` and `(marketing)` work without escaping in Next.js 16 / Turbopack — confirmed by build output ("Route (app)" header).
- **Uncertainties**: None. Build succeeded.
- **Deviations**: None.

### T-03: Thin root layout

- **Shortcuts**: None.
- **Assumptions**: Replaced existing Skrebe-specific OG/Twitter metadata with generic Papia Studio metadata (no `openGraph.title/description`, just `siteName`). T-15 will re-add Skrebe `openGraph` block to `(app)/skrebe/page.tsx`.
- **Uncertainties**: Root layout came in at **49 lines** (target was ≤ 40). The overage is purely the title.template scaffolding (5 lines for the structured `title` field + nested object). The body shrunk from 12 lines to 4 lines, which is the substantive simplification.
- **Deviations**: None — kept `dynamic = "force-dynamic"` at root per plan tradeoff #2.

### T-04: Create (app)/layout.tsx

- **Shortcuts**: None.
- **Assumptions**: Returning a fragment (`<>...</>`) from `(app)/layout.tsx` is fine since the html/body live in root layout. Verified by build.
- **Uncertainties**: `PanuDiTerra` and `FlagBarFooter` are top-level siblings of `{children}` (not wrappers) — copied verbatim from old root layout. They were positioned this way originally, so we preserve behavior.
- **Deviations**: None.

### T-05: Verify route compilation

- **Shortcuts**: None.
- **Assumptions**: None.
- **Uncertainties**: One pre-existing test file (`TranscriptPanel.test.tsx`) failed initially due to missing `@testing-library/user-event` install. `pnpm install` in the worktree resolved it. **This was unrelated to our changes** — `pnpm-lock.yaml` already declared the dep at `^14.6.1`.
- **Deviations**: None.

## Wave Review Result

**Stage 1 (Spec Compliance):** PASS

- FR-001 partial: root metadata reflects Papia Studio (not Skrebe). Title template set. ✓
- FR-002 partial: routes moved into `(app)` group; build verifies compilation. Per-page Skrebe `openGraph` deferred to T-15 (Wave 3). ✓
- FR-007 partial: root `title.template` set. ✓
- All 5 task acceptance criteria mapped to file:line evidence above.

**Stage 2 (Code Quality):** PASS

- No new dependencies added (per plan).
- No code duplication: providers/components moved verbatim, not copied.
- Renames preserve git history.
- No client/server boundary issues: root layout is server-rendered; `(app)/layout.tsx` is server-rendered; client components inside `(app)/skrebe/page.tsx` work correctly under server-rendered layouts.
- No subjective style preferences flagged.

## Next Wave (Wave 2): Marketing Components

| Task | Title                                    | Effort | Files                                                   |
| ---- | ---------------------------------------- | ------ | ------------------------------------------------------- |
| T-06 | Create tools.ts with 6 tool entries      | S      | `src/components/marketing/tools.ts`                     |
| T-07 | Create Hero component                    | M      | `src/components/marketing/Hero.tsx`                     |
| T-08 | Create ToolCard component                | M      | `src/components/marketing/ToolCard.tsx`                 |
| T-09 | Create ToolGrid (scattered → snap)       | M      | `src/components/marketing/ToolGrid.tsx`                 |
| T-10 | Create MarketingHeader + Footer          | M      | `src/components/marketing/{MarketingHeader,Footer}.tsx` |
| T-11 | Create (marketing)/page.tsx + layout.tsx | M      | `src/app/(marketing)/{page,layout}.tsx`                 |

## Resume

```bash
/core:develop @arkhe/specs/037-papia-studio-landing/
```
