# Skrebe Polish + Deploy — Implementation Plan

**Spec:** 012-skrebe-polish-deploy
**Created:** 2026-02-21
**Architecture:** Pragmatic — minimal dependencies, pattern-consistent

---

## Overview

Phase 3 of Skrebe MVP. Polish the UX (toasts, empty states, loading states, design consistency, SEO, favicon, mobile check) and deploy to Vercel. Uses `sonner` for toasts, custom `ConfirmDialog` following existing `RestoreDialog` pattern, SVG favicon via Next.js file conventions, and Vercel dashboard configuration for monorepo deployment.

---

## Technical Architecture

### Component Structure

```
layout.tsx
├── <Toaster /> (sonner)        ← NEW: mounted at root
├── ThemeProvider
│   └── SettingsProvider
│       └── {children}

New Components:
├── ui/ConfirmDialog.tsx         ← NEW: generic confirm overlay (RestoreDialog pattern)
└── ui/MobileNotice.tsx          ← NEW: banner for narrow viewports in editor

New Assets:
└── app/icon.svg                 ← NEW: SVG favicon (Next.js file convention)
```

### Data Flow

No new data flows. All changes are UI-level:

- Toast calls replace `alert()` — fire-and-forget, no state management needed
- ConfirmDialog uses callback pattern (onConfirm/onCancel) like RestoreDialog
- Import loading uses local `useState<boolean>` in each handler

### Key Files

| File                                  | Purpose                                                     |
| ------------------------------------- | ----------------------------------------------------------- |
| `src/app/layout.tsx`                  | Mount `<Toaster>`, update metadata with OG tags             |
| `src/app/page.tsx`                    | Replace `alert()`, add import loading state                 |
| `src/app/editor/[id]/page.tsx`        | Replace 3 `alert()` calls, add import loading               |
| `src/components/Home.tsx`             | Replace `confirm()` with ConfirmDialog, improve empty state |
| `src/components/SplitView.tsx`        | Fix source pane empty state                                 |
| `src/components/ui/ConfirmDialog.tsx` | NEW: generic confirmation dialog                            |
| `src/components/ui/MobileNotice.tsx`  | NEW: desktop-recommended banner                             |
| `src/app/icon.svg`                    | NEW: Skrebe favicon                                         |
| `src/components/VersionRow.tsx`       | Fix hardcoded rgba                                          |
| `src/components/WordListPanel.tsx`    | Fix raw Tailwind palette                                    |
| `src/components/ui/Switch.tsx`        | Fix `bg-white`                                              |
| `src/components/Header.tsx`           | Remove broken `animate-in`                                  |
| `next.config.ts`                      | Remove `images.unoptimized`                                 |

---

## Implementation Waves

### Wave 1: Foundation

- Install `sonner` dependency
- Create `ConfirmDialog.tsx` component (generic, reusable)
- Mount `<Toaster>` in `layout.tsx`
- Create `icon.svg` favicon

### Wave 2: UX Polish

- Replace 4 `alert()` calls with `toast.success()` / `toast.error()`
- Replace `confirm()` in Home.tsx with ConfirmDialog
- Fix empty states (Home: split zero-docs/search-empty; SplitView: fix placeholder)
- Add import loading states (Home + Editor)
- Fix design token inconsistencies (VersionRow, WordListPanel, Switch, Header, page spinners)

### Wave 3: SEO + Mobile

- Add OpenGraph, Twitter card, themeColor to layout metadata
- Create `MobileNotice.tsx` for editor route
- Visual check on Home + Settings at 375px

### Wave 4: Deploy

- Remove `images.unoptimized` from next.config.ts
- Configure Vercel project via dashboard (root dir, env vars)
- Run `pnpm build:web` to verify
- Smoke test deployed app

---

## Dependencies & Risks

### Dependencies

- `sonner` npm package (~8KB gzipped)
- Vercel account with project access (manual setup by user)

### Risks

| Risk                                        | Mitigation                                                     |
| ------------------------------------------- | -------------------------------------------------------------- |
| Sonner styling conflicts with design system | Override via `toastOptions` prop to use Skrebe tokens          |
| Favicon design quality                      | Use simple geometric SVG with primary color; can iterate later |
| Vercel monorepo build failure               | Test `pnpm build:web` locally first; ensure text-core is built |

---

## Design Assets

**Source:** None (skip Stitch workflow)
**Status:** Skipped — implementing directly with design system tokens

---

## Decision Rationale

**Selected Approach:** Pragmatic — minimal dependencies, pattern-consistent

**Alternatives Considered:**

1. shadcn/ui toast + dialog — Overkill; adds Radix dependency chain for 5 call sites
2. react-hot-toast — Less maintained, doesn't integrate as well with App Router
3. Custom toast from scratch — Unnecessary when sonner exists and is ~8KB

**Key Factors:**

- Project uses lightweight custom components (no heavy UI library)
- Only 5 alert/confirm sites — don't over-engineer the solution
- `RestoreDialog.tsx` already establishes the dialog pattern to follow
- Sonner is the de facto toast for Next.js App Router apps
