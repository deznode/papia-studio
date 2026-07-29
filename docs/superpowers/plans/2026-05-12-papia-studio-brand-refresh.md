# Papia Studio Brand-Mark Refresh & Landing-Page Fix-Up Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the locked Papia Studio brand-mark family (six product marks + favicon chrome), surface them across the landing page and `/dictionary` AppHeader, and fix the dead scatter-at-rest animation on the landing-page tool grid.

**Architecture:** All changes live in `packages/skrebe-web`. Each product mark is a self-contained presentational React component under `src/components/icons/` returning a 32×32 SVG with `aria-hidden="true"`. The landing-page tool registry (`tools.ts`) gains a `Mark` field that `ToolCard` renders. The scatter animation is fixed by emitting per-card transforms via `style={{ transform }}` (Tailwind 4's JIT scanner does not detect classes stored in JS arrays). Favicon, apple-touch-icon, manifest, and OG image are wired through Next.js 16's Metadata API by placing files in `src/app/`.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4, Vitest + happy-dom for unit tests, Playwright CLI (via `playwright:playwright-cli` skill) for visual verification.

**Spec source:** `docs/superpowers/specs/2026-05-12-papia-studio-brand-refresh-design.md`

**Working directory for all commands:** the repo root unless a step says otherwise. Web-package scripts use `pnpm -C packages/skrebe-web ...` so they work from anywhere.

---

## File Structure

```
packages/skrebe-web/
├── src/
│   ├── app/
│   │   ├── icon.svg                              (M — pencil-tip K geometry)
│   │   ├── apple-touch-icon.png                  (A — 180×180, white bg)
│   │   ├── manifest.webmanifest                  (A)
│   │   ├── opengraph-image.tsx                   (A — 1200×630)
│   │   └── (app)/dictionary/page.tsx             (M — pass icon prop)
│   └── components/
│       ├── icons/
│       │   ├── SkrebeIcon.tsx                    (M — pencil-tip K)
│       │   ├── PapiaIcon.tsx                     (M — waveform)
│       │   ├── DictionaryIcon.tsx                (A — open book + ribbon)
│       │   ├── CliIcon.tsx                       (A — ›_ prompt + caret)
│       │   ├── VsCodeIcon.tsx                    (A — brackets + bolt)
│       │   └── CspellIcon.tsx                    (A — Abc + check)
│       └── marketing/
│           ├── tools.ts                          (M — add Mark field)
│           ├── ToolCard.tsx                      (M — render Mark)
│           ├── ToolGrid.tsx                      (M — fix scatter, pass Mark)
│           └── MarketingHeader.tsx               (M — add Skrebe tile)
```

Total: 8 modified, 7 new. The sanity ceiling from the spec is 12 modified / ~400 lines diff.

---

## Task 1: Rewrite `SkrebeIcon` to pencil-tip K geometry

**Files:**

- Modify: `packages/skrebe-web/src/components/icons/SkrebeIcon.tsx`
- Modify: `packages/skrebe-web/src/app/icon.svg`

This rewrites the brand mark to match the skill's locked `assets/skrebe-icon.svg`: a solid vertical bar K with the gold diamond at the upper-arm tip ("pencil-tip K"). The current code uses a split bar with the diamond at the elbow.

`Sidebar.tsx` already imports `SkrebeIcon` (line 7), so the new geometry flows into the sidebar tile for free — no change there.

- [ ] **Step 1: Replace `SkrebeIcon.tsx` contents**

Overwrite `packages/skrebe-web/src/components/icons/SkrebeIcon.tsx` with:

```tsx
interface SkrebeIconProps {
  className?: string;
}

export function SkrebeIcon({ className }: SkrebeIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      {/* K vertical bar — solid */}
      <path d="M10 6V26" stroke="white" strokeWidth="3" strokeLinecap="round" />
      {/* K upper arm */}
      <path
        d="M11 16L22 7"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* K lower arm */}
      <path
        d="M11 16L20 25"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Pencil-tip diamond at the upper-arm tip */}
      <path d="M22 7L25 4L26 7L23 8Z" fill="#E5A83B" />
    </svg>
  );
}
```

- [ ] **Step 2: Replace `src/app/icon.svg` contents**

Overwrite `packages/skrebe-web/src/app/icon.svg` with the matching SVG markup (no JSX, no React):

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">
  <rect width="32" height="32" rx="7" fill="#2B4ACB"/>
  <path d="M10 6V26" stroke="white" stroke-width="3" stroke-linecap="round"/>
  <path d="M11 16L22 7" stroke="white" stroke-width="3" stroke-linecap="round"/>
  <path d="M11 16L20 25" stroke="white" stroke-width="3" stroke-linecap="round"/>
  <path d="M22 7L25 4L26 7L23 8Z" fill="#E5A83B"/>
</svg>
```

- [ ] **Step 3: Verify typecheck still passes**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: PASS (no errors).

- [ ] **Step 4: Commit**

```bash
git add packages/skrebe-web/src/components/icons/SkrebeIcon.tsx packages/skrebe-web/src/app/icon.svg
git commit -m "feat(brand): rewrite SkrebeIcon to pencil-tip K geometry"
```

---

## Task 2: Rewrite `PapiaIcon` to waveform / archipelago silhouette

**Files:**

- Modify: `packages/skrebe-web/src/components/icons/PapiaIcon.tsx`

The new mark is 8 vertical strokes forming a wave/archipelago profile with a single gold "voice" dot at the tallest peak — matching the skill's locked `assets/papia-icon.svg`.

- [ ] **Step 1: Replace `PapiaIcon.tsx` contents**

Overwrite `packages/skrebe-web/src/components/icons/PapiaIcon.tsx` with:

```tsx
interface PapiaIconProps {
  className?: string;
}

export function PapiaIcon({ className }: PapiaIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      <g stroke="white" strokeWidth="2.4" strokeLinecap="round">
        <line x1="6" y1="16" x2="6" y2="16" />
        <line x1="9" y1="13" x2="9" y2="19" />
        <line x1="12" y1="9" x2="12" y2="23" />
        <line x1="15" y1="11" x2="15" y2="21" />
        <line x1="18" y1="7" x2="18" y2="25" />
        <line x1="21" y1="11" x2="21" y2="21" />
        <line x1="24" y1="14" x2="24" y2="18" />
        <line x1="27" y1="16" x2="27" y2="16" />
      </g>
      <circle cx="18" cy="7" r="1.6" fill="#E5A83B" />
    </svg>
  );
}
```

- [ ] **Step 2: Verify typecheck**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/components/icons/PapiaIcon.tsx
git commit -m "feat(brand): rewrite PapiaIcon to waveform silhouette"
```

---

## Task 3: Create `DictionaryIcon` — open book + gold ribbon

**Files:**

- Create: `packages/skrebe-web/src/components/icons/DictionaryIcon.tsx`

Source: `.claude/skills/papia-studio-design/ui_kits/marketing/Landing.jsx` `kind === 'dictionary'` block (decision D3 in the spec).

- [ ] **Step 1: Create `DictionaryIcon.tsx`**

Create `packages/skrebe-web/src/components/icons/DictionaryIcon.tsx` with:

```tsx
interface DictionaryIconProps {
  className?: string;
}

export function DictionaryIcon({ className }: DictionaryIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      {/* Left page */}
      <path
        d="M7 9 a2 2 0 0 1 2-2 h5 v17 h-5 a2 2 0 0 1-2-2 Z"
        fill="white"
        opacity="0.9"
      />
      {/* Right page */}
      <path
        d="M25 9 a2 2 0 0 0-2-2 h-5 v17 h5 a2 2 0 0 0 2-2 Z"
        fill="white"
        opacity="0.9"
      />
      {/* Wordlist rules on each page */}
      <line
        x1="10"
        y1="11"
        x2="13"
        y2="11"
        stroke="#2B4ACB"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <line
        x1="10"
        y1="14"
        x2="13"
        y2="14"
        stroke="#2B4ACB"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <line
        x1="19"
        y1="11"
        x2="22"
        y2="11"
        stroke="#2B4ACB"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <line
        x1="19"
        y1="14"
        x2="22"
        y2="14"
        stroke="#2B4ACB"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Gold ribbon down the gutter */}
      <path d="M16 7 v18 l-1.5-2 h3 L16 25" fill="#E5A83B" />
    </svg>
  );
}
```

- [ ] **Step 2: Verify typecheck**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/components/icons/DictionaryIcon.tsx
git commit -m "feat(brand): add DictionaryIcon (open book + gold ribbon)"
```

---

## Task 4: Create `CliIcon` — terminal prompt `›_` + gold caret

**Files:**

- Create: `packages/skrebe-web/src/components/icons/CliIcon.tsx`

Source: Landing.jsx `kind === 'cli'` block (decision D4).

- [ ] **Step 1: Create `CliIcon.tsx`**

Create `packages/skrebe-web/src/components/icons/CliIcon.tsx` with:

```tsx
interface CliIconProps {
  className?: string;
}

export function CliIcon({ className }: CliIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      {/* ›  prompt chevron */}
      <path
        d="M9 11 L14 16 L9 21"
        stroke="white"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Gold caret / cursor bar */}
      <rect x="16" y="20" width="8" height="2.5" rx="1" fill="#E5A83B" />
    </svg>
  );
}
```

- [ ] **Step 2: Verify typecheck**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/components/icons/CliIcon.tsx
git commit -m "feat(brand): add CliIcon (prompt chevron + gold caret)"
```

---

## Task 5: Create `VsCodeIcon` — brackets + gold quick-fix bolt

**Files:**

- Create: `packages/skrebe-web/src/components/icons/VsCodeIcon.tsx`

Source: `.superpowers/brainstorm/1988-1778628486/content/product-marks.html`, `vsc-bolt` option (decision D5 — the user picked option C, "Quick-fix bolt", over Landing.jsx's locked sketch).

- [ ] **Step 1: Create `VsCodeIcon.tsx`**

Create `packages/skrebe-web/src/components/icons/VsCodeIcon.tsx` with:

```tsx
interface VsCodeIconProps {
  className?: string;
}

export function VsCodeIcon({ className }: VsCodeIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      {/* Left bracket */}
      <path
        d="M11 9 L7 16 L11 23"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Right bracket */}
      <path
        d="M21 9 L25 16 L21 23"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      {/* Gold quick-fix lightning bolt */}
      <path
        d="M17 9 L13 17 L16 17 L14 23"
        stroke="#E5A83B"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
```

- [ ] **Step 2: Verify typecheck**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/components/icons/VsCodeIcon.tsx
git commit -m "feat(brand): add VsCodeIcon (brackets + gold quick-fix bolt)"
```

---

## Task 6: Create `CspellIcon` — "Abc" + gold checkmark

**Files:**

- Create: `packages/skrebe-web/src/components/icons/CspellIcon.tsx`

Source: `.superpowers/brainstorm/1988-1778628486/content/product-marks.html`, `csp-abc` option (decision D6 — user picked option B over Landing.jsx's locked sketch).

- [ ] **Step 1: Create `CspellIcon.tsx`**

Create `packages/skrebe-web/src/components/icons/CspellIcon.tsx` with:

```tsx
interface CspellIconProps {
  className?: string;
}

export function CspellIcon({ className }: CspellIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#2B4ACB" />
      <text
        x="6"
        y="20"
        fontFamily="Inter, system-ui, sans-serif"
        fontSize="11"
        fontWeight="800"
        fill="white"
      >
        Abc
      </text>
      <path
        d="M21 22 L24 25 L28 19"
        stroke="#E5A83B"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
```

- [ ] **Step 2: Verify typecheck**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/components/icons/CspellIcon.tsx
git commit -m "feat(brand): add CspellIcon (Abc + gold checkmark)"
```

---

## Task 7: Extend `tools.ts` with `Mark` field and wire each tool

**Files:**

- Modify: `packages/skrebe-web/src/components/marketing/tools.ts`

The `Tool` interface gains a `Mark` field typed as a React component accepting `className`. Each entry is wired to the matching icon. This is a pure data change — `ToolCard` and `ToolGrid` updates follow in Tasks 8–9.

- [ ] **Step 1: Replace `tools.ts` contents**

Overwrite `packages/skrebe-web/src/components/marketing/tools.ts` with:

```ts
import type { ComponentType } from "react";
import { SkrebeIcon } from "@/components/icons/SkrebeIcon";
import { PapiaIcon } from "@/components/icons/PapiaIcon";
import { DictionaryIcon } from "@/components/icons/DictionaryIcon";
import { CliIcon } from "@/components/icons/CliIcon";
import { VsCodeIcon } from "@/components/icons/VsCodeIcon";
import { CspellIcon } from "@/components/icons/CspellIcon";

export type Audience =
  | "Translators"
  | "Diaspora"
  | "Researchers"
  | "CV Community"
  | "Everyone"
  | "Developers";

export interface Tool {
  id: string;
  name: string;
  description: string;
  audiences: Audience[];
  cta: { label: string; href: string; external?: boolean };
  install?: string;
  Mark: ComponentType<{ className?: string }>;
}

export const TOOLS: readonly Tool[] = [
  {
    id: "skrebe",
    name: "Skrebe",
    description:
      "Markdown editor with English → Kriolu translation, ALUPEC quality checks, and a shared glossary.",
    audiences: ["Translators", "Diaspora"],
    cta: { label: "Open Skrebe", href: "/skrebe" },
    Mark: SkrebeIcon,
  },
  {
    id: "papia-asr",
    name: "Papia ASR",
    description: "Offline speech recognition for Cape Verdean Kriolu.",
    audiences: ["Researchers", "CV Community"],
    cta: { label: "Try Papia ASR", href: "/papia" },
    Mark: PapiaIcon,
  },
  {
    id: "dictionary",
    name: "Dictionary",
    description:
      "Browse and search the Kriolu wordlist used across Papia Studio tools.",
    audiences: ["Everyone"],
    cta: { label: "Open dictionary", href: "/dictionary" },
    Mark: DictionaryIcon,
  },
  {
    id: "papia-cli",
    name: "papia CLI",
    description: "Lint and validate ALUPEC orthography from the terminal.",
    audiences: ["Developers"],
    cta: {
      label: "View on npm",
      href: "https://www.npmjs.com/package/@papia/text-cli",
      external: true,
    },
    install: "npm i -g @papia/text-cli",
    Mark: CliIcon,
  },
  {
    id: "vscode-papia",
    name: "VS Code extension",
    description: "ALUPEC linting and quick-fixes inline in your editor.",
    audiences: ["Developers"],
    cta: {
      label: "Install from marketplace",
      href: "https://marketplace.visualstudio.com/items?itemName=joaquimscosta.vscode-papia",
      external: true,
    },
    Mark: VsCodeIcon,
  },
  {
    id: "cspell-kea",
    name: "cspell-kea",
    description:
      "CSpell dictionary for Cape Verdean Kriolu — drop into any spell-check pipeline.",
    audiences: ["Developers"],
    cta: {
      label: "View on npm",
      href: "https://www.npmjs.com/package/@papia/cspell-kea",
      external: true,
    },
    install: "npm i -D @papia/cspell-kea",
    Mark: CspellIcon,
  },
] as const;
```

- [ ] **Step 2: Verify typecheck (will fail temporarily)**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: FAIL — `ToolGrid.tsx` and/or `ToolCard.tsx` may report missing `Mark` since they don't yet pass/receive it.

If the typecheck unexpectedly passes (because TypeScript widens `Omit<Tool, "id">` permissively), proceed — Tasks 8 and 9 still need to happen.

- [ ] **Step 3: Hold the commit**

Don't commit yet — `ToolCard` and `ToolGrid` need updates first (Tasks 8 and 9). The combined commit happens at the end of Task 9 so the working tree stays buildable.

---

## Task 8: Render `Mark` inside `ToolCard`

**Files:**

- Modify: `packages/skrebe-web/src/components/marketing/ToolCard.tsx`

Add a `Mark` prop typed as `ComponentType<{ className?: string }>` and render it immediately before the `<h3>` heading inside a flex row. The mark sits at 28×28 (`h-7 w-7`) with a subtle shadow per the design skill.

- [ ] **Step 1: Replace `ToolCard.tsx` contents**

Overwrite `packages/skrebe-web/src/components/marketing/ToolCard.tsx` with:

```tsx
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { Tool } from "./tools";

type ToolCardProps = Omit<Tool, "id">;

export function ToolCard({
  name,
  description,
  audiences,
  cta,
  install,
  Mark,
}: ToolCardProps) {
  return (
    <Card className="flex h-full flex-col gap-3 p-6">
      <div className="flex items-center gap-3">
        <Mark className="h-7 w-7 shrink-0 shadow-sm" />
        <h3 className="text-lg font-semibold text-foreground">{name}</h3>
      </div>
      <p className="text-sm text-foreground-muted">{description}</p>
      <div className="flex flex-wrap gap-1.5">
        {audiences.map((a) => (
          <Badge key={a} variant="secondary">
            {a}
          </Badge>
        ))}
      </div>
      {install ? (
        <code className="block rounded bg-background-tertiary px-2 py-1 font-mono text-xs">
          {install}
        </code>
      ) : null}
      <div className="mt-auto pt-2">
        <Button asChild size="sm" variant="secondary">
          {cta.external ? (
            <a href={cta.href} target="_blank" rel="noopener noreferrer">
              {cta.label}
            </a>
          ) : (
            <Link href={cta.href}>{cta.label}</Link>
          )}
        </Button>
      </div>
    </Card>
  );
}
```

`Mark` is destructured directly off the `ToolCardProps` type (which derives from `Tool`), so no extra type import is needed beyond `Tool`. The destructured `Mark` is rendered as a JSX component — capitalising it satisfies React's "must be a component" rule.

- [ ] **Step 2: Verify typecheck**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: may still fail until Task 9 wires `ToolGrid` to pass `Mark`. Don't commit yet.

---

## Task 9: Fix scatter animation in `ToolGrid` and pass `Mark` through

**Files:**

- Modify: `packages/skrebe-web/src/components/marketing/ToolGrid.tsx`
- Create: `packages/skrebe-web/src/components/marketing/__tests__/ToolGrid.test.tsx`

This is the load-bearing scatter-fix step. Tailwind 4's JIT scanner doesn't pick up classes stored as JS array entries — only literal class names in JSX/HTML. The fix per decision D9 is to emit each card's translate + rotate via `style={{ transform }}` (inline style, always renders) and keep the hover / motion-reduce / mobile overrides as classes.

### Step 1: Write the failing test

Tailwind's JIT failure is invisible at typecheck/build time — only Playwright caught it before. A unit test that mounts `ToolGrid` and asserts each card div has a non-empty inline `style.transform` guards this regression for CI.

- [ ] **Step 1: Create the test file**

Create `packages/skrebe-web/src/components/marketing/__tests__/ToolGrid.test.tsx` with:

```tsx
// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { ToolGrid } from "../ToolGrid";
import { TOOLS } from "../tools";

afterEach(cleanup);

describe("ToolGrid", () => {
  it("emits a non-empty inline transform on every card so scatter renders", () => {
    const { container } = render(<ToolGrid />);
    const cards =
      container.querySelectorAll<HTMLDivElement>("[data-tool-card]");
    expect(cards).toHaveLength(TOOLS.length);
    for (const card of cards) {
      expect(card.style.transform).not.toBe("");
      expect(card.style.transform).toMatch(
        /translate.*rotate|rotate.*translate/
      );
    }
  });
});
```

- [ ] **Step 2: Run the test — confirm it fails**

Run: `pnpm -C packages/skrebe-web test:web -- --run src/components/marketing/__tests__/ToolGrid.test.tsx`
Expected: FAIL. Either the file `ToolGrid` doesn't render `data-tool-card` yet, or the cards have empty `style.transform` (the current bug).

### Step 3: Implement the fix

- [ ] **Step 3: Replace `ToolGrid.tsx` contents**

Overwrite `packages/skrebe-web/src/components/marketing/ToolGrid.tsx` with:

```tsx
import { TOOLS } from "./tools";
import { ToolCard } from "./ToolCard";

// Per-card transforms — emitted as inline style because Tailwind 4's JIT
// scanner only reads class names from literal JSX, not JS array strings.
const SCATTERED = [
  "translate(-12px, -8px) rotate(-3deg)",
  "translate(8px, -12px) rotate(2deg)",
  "translate(12px, 4px) rotate(-2deg)",
  "translate(-8px, 12px) rotate(3deg)",
  "translate(4px, 8px) rotate(-1deg)",
  "translate(12px, -4px) rotate(2deg)",
] as const;

export function ToolGrid() {
  return (
    <div className="group mx-auto grid max-w-5xl grid-cols-1 gap-6 px-6 py-12 md:grid-cols-2 lg:grid-cols-3">
      {TOOLS.map((tool, i) => (
        <div
          key={tool.id}
          data-tool-card
          style={{ transform: SCATTERED[i % SCATTERED.length] }}
          className="transition-transform duration-200 ease-in-out group-hover:[transform:none]! group-focus-within:[transform:none]! motion-reduce:[transform:none]! motion-reduce:transition-none max-md:[transform:none]!"
        >
          <ToolCard
            name={tool.name}
            description={tool.description}
            audiences={tool.audiences}
            cta={tool.cta}
            install={tool.install}
            Mark={tool.Mark}
          />
        </div>
      ))}
    </div>
  );
}
```

A few notes on the className list:

- `group-hover:[transform:none]!` and `group-focus-within:[transform:none]!` — Tailwind 4 arbitrary-value utility with the important suffix; the `!` makes it override inline `style`.
- `motion-reduce:[transform:none]!` — respects `prefers-reduced-motion`.
- `max-md:[transform:none]!` — on mobile the cards align (no scatter under 768px), per the original behaviour.

### Step 4: Verify the test now passes

- [ ] **Step 4: Re-run the test**

Run: `pnpm -C packages/skrebe-web test:web -- --run src/components/marketing/__tests__/ToolGrid.test.tsx`
Expected: PASS — all 6 cards have non-empty `style.transform` matching the translate/rotate pattern.

- [ ] **Step 5: Run typecheck**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: PASS. (Tasks 7–9 should now all be consistent — `tools.ts` exports `Mark`, `ToolCard` accepts it, `ToolGrid` passes it.)

- [ ] **Step 6: Run the full web test suite**

Run: `pnpm -C packages/skrebe-web test:web`
Expected: all tests pass, including the new `ToolGrid.test.tsx`.

- [ ] **Step 7: Commit Tasks 7+8+9 together**

Tasks 7, 8, and 9 together form one logical change ("wire the new mark family into the landing-page cards and fix scatter") — single commit:

```bash
git add \
  packages/skrebe-web/src/components/marketing/tools.ts \
  packages/skrebe-web/src/components/marketing/ToolCard.tsx \
  packages/skrebe-web/src/components/marketing/ToolGrid.tsx \
  packages/skrebe-web/src/components/marketing/__tests__/ToolGrid.test.tsx
git commit -m "feat(landing): wire product marks into ToolCard, fix scatter via inline transform"
```

---

## Task 10: Add Skrebe-K tile to `MarketingHeader`

**Files:**

- Modify: `packages/skrebe-web/src/components/marketing/MarketingHeader.tsx`

Per decision D8, the marketing header gains a 28×28 Skrebe-K tile to the left of the "Papia Studio" wordmark. The GitHub icon link and "Open Skrebe" CTA stay untouched.

- [ ] **Step 1: Replace `MarketingHeader.tsx` contents**

Overwrite `packages/skrebe-web/src/components/marketing/MarketingHeader.tsx` with:

```tsx
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { SkrebeIcon } from "@/components/icons/SkrebeIcon";
import { GithubIcon } from "./GithubIcon";

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
        <div className="flex items-center gap-2.5">
          <SkrebeIcon className="h-7 w-7 shrink-0 shadow-sm" />
          <span className="font-semibold tracking-tight text-foreground">
            Papia Studio
          </span>
        </div>
        <div className="flex items-center gap-3">
          <a
            href="https://github.com/deznode/papia-studio"
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground-muted hover:text-foreground"
            aria-label="Papia Studio on GitHub"
          >
            <GithubIcon className="h-5 w-5" />
          </a>
          <Button asChild size="sm" variant="secondary">
            <Link href="/skrebe">Open Skrebe</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
```

- [ ] **Step 2: Verify typecheck**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/components/marketing/MarketingHeader.tsx
git commit -m "feat(landing): add Skrebe-K tile to marketing header"
```

---

## Task 11: Wire `DictionaryIcon` into the `/dictionary` AppHeader

**Files:**

- Modify: `packages/skrebe-web/src/app/(app)/dictionary/page.tsx`

Bring `/dictionary` to parity with `/papia` — both routes now render their product mark in the `AppHeader`. `/dictionary` currently has no header at all, so we add an `AppHeader` matching `/papia`'s pattern. Per the spec, the `AppHeader` shape itself is not changed; only the `icon` prop value is wired here.

Read the current `/dictionary/page.tsx` first: it renders `<DictionaryPage />` wrapped in `<Suspense>`. `DictionaryPage` likely owns its own header — but per the spec, "the `/dictionary` AppHeader renders the new DictionaryIcon". So either (a) the existing AppHeader inside `DictionaryPage` needs the prop, or (b) the page-level wrapper does.

**Investigation required at execution time:** open `packages/skrebe-web/src/components/Dictionary/DictionaryPage.tsx` and find whether it renders `<AppHeader />`. The spec implies it does. Pass `icon={<DictionaryIcon className="h-5 w-5" />}` to it there. If it doesn't render `AppHeader`, fall back to adding one in `page.tsx` matching `/papia`'s shape:

```tsx
<AppHeader title="Dictionary" icon={<DictionaryIcon className="h-5 w-5" />} />
```

- [ ] **Step 1: Locate the `AppHeader` usage in the Dictionary surface**

Run: `grep -rn "AppHeader" packages/skrebe-web/src/components/Dictionary/ packages/skrebe-web/src/app/\(app\)/dictionary/`
Expected output: a line referencing `<AppHeader ...>` in one of those files. Note the file path.

- [ ] **Step 2: Modify the located file**

Add `import { DictionaryIcon } from "@/components/icons/DictionaryIcon";` to the imports, then add `icon={<DictionaryIcon className="h-5 w-5" />}` to the existing `<AppHeader ...>` props. Keep the `title` prop as it already is.

If no `AppHeader` exists in either file, treat `packages/skrebe-web/src/app/(app)/dictionary/page.tsx` as the target and replace its contents with:

```tsx
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { DictionaryPage } from "@/components/Dictionary/DictionaryPage";
import { DictionaryIcon } from "@/components/icons/DictionaryIcon";
import { AppHeader } from "@/components/AppHeader";

export const metadata: Metadata = {
  title: "Dictionary",
  description: "Browse and correct ALUPEC dictionary entries.",
};

export default function Dictionary(): ReactNode {
  return (
    <div className="min-h-dvh bg-background-secondary">
      <AppHeader
        title="Dictionary"
        icon={<DictionaryIcon className="h-5 w-5" />}
      />
      <main className="flex flex-col items-center">
        <div className="mx-auto w-full max-w-5xl">
          <Suspense>
            <DictionaryPage />
          </Suspense>
        </div>
      </main>
    </div>
  );
}
```

Only take the fallback path if Step 1 returns no hits. Wrapping a component that already renders its own header would produce a double header.

- [ ] **Step 3: Verify typecheck**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: PASS.

- [ ] **Step 4: Verify the route renders**

Start the dev server in the background:

```bash
pnpm -C packages/skrebe-web dev
```

Wait for the "Ready in" line, then visit `http://localhost:3001/dictionary` in a browser (or via the `playwright:playwright-cli` skill). Confirm the new pencil-tip Skrebe icon appears in the sidebar tile and the new DictionaryIcon appears in the header. Stop the dev server.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/app/\(app\)/dictionary/page.tsx
# also add any DictionaryPage.tsx if you modified it in Step 2
git commit -m "feat(dictionary): render DictionaryIcon in AppHeader"
```

---

## Task 12: Apple-touch-icon (180×180 PNG)

**Files:**

- Create: `packages/skrebe-web/src/app/apple-touch-icon.png`

Next.js 16's Metadata API picks up `apple-touch-icon.png` placed in the app directory and serves it at `/apple-touch-icon.png`. iOS uses it for home-screen icons.

We render the PNG from the updated `src/app/icon.svg` (pencil-tip K) at 360×360 and downsample to 180×180 to avoid fuzzy strokes (per the spec's "Risks & open questions" mitigation).

- [ ] **Step 1: Render the PNG using `sharp` (one-off CLI invocation)**

From the repo root, run:

```bash
pnpm dlx -p sharp-cli@5 sharp \
  -i packages/skrebe-web/src/app/icon.svg \
  -o packages/skrebe-web/src/app/apple-touch-icon.png \
  --width 180 --height 180 \
  resize --background "#ffffff" --fit contain
```

If `sharp-cli` is not available, use Node directly:

```bash
node -e "import('sharp').then(({default:s})=>s('packages/skrebe-web/src/app/icon.svg',{density:600}).resize(180,180,{fit:'contain',background:'#ffffff'}).flatten({background:'#ffffff'}).png().toFile('packages/skrebe-web/src/app/apple-touch-icon.png').then(()=>console.log('ok')))"
```

(`sharp` ships transitively with several Next.js / image-tooling deps in the workspace; if it's not resolvable, `pnpm add -DW sharp` once at the workspace root, render, then drop the dev-dep if you prefer.)

- [ ] **Step 2: Verify the file exists and is a valid 180×180 PNG**

Run:

```bash
file packages/skrebe-web/src/app/apple-touch-icon.png
```

Expected: `PNG image data, 180 x 180, ...`

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/app/apple-touch-icon.png
git commit -m "feat(brand): add apple-touch-icon (180x180 pencil-tip K)"
```

---

## Task 13: Web manifest

**Files:**

- Create: `packages/skrebe-web/src/app/manifest.webmanifest`

Next.js 16's Metadata API serves `manifest.webmanifest` from the app directory and injects the `<link rel="manifest">` tag automatically.

- [ ] **Step 1: Create `manifest.webmanifest`**

Create `packages/skrebe-web/src/app/manifest.webmanifest` with:

```json
{
  "name": "Papia Studio",
  "short_name": "Papia Studio",
  "description": "Tools for Cape Verdean Kriolu — speech, writing, and code.",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#2B4ACB",
  "icons": [
    {
      "src": "/icon.svg",
      "sizes": "any",
      "type": "image/svg+xml",
      "purpose": "any"
    },
    {
      "src": "/apple-touch-icon.png",
      "sizes": "180x180",
      "type": "image/png",
      "purpose": "any"
    }
  ]
}
```

Note: `icon.svg` and `apple-touch-icon.png` are served at the root by Next.js (it strips the `src/app/` prefix). No 192/512 maskable PNGs are produced in this pass — the SVG is `purpose: "any"` and scales. If a Lighthouse PWA audit later flags "maskable icon missing", a follow-up task can add `512.png` and `512-maskable.png`. Out of scope per the spec ceiling.

- [ ] **Step 2: Verify the JSON is valid**

Run: `node -e "JSON.parse(require('fs').readFileSync('packages/skrebe-web/src/app/manifest.webmanifest','utf8'));console.log('ok')"`
Expected: `ok`

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/app/manifest.webmanifest
git commit -m "feat(brand): add web manifest (theme color, icons)"
```

---

## Task 14: Open-Graph image

**Files:**

- Create: `packages/skrebe-web/src/app/opengraph-image.tsx`

Next.js 16 builds an OG image from any `opengraph-image.tsx` placed in the app directory using the `ImageResponse` API. The component renders to 1200×630. Per the spec's open question, default to the "Skrebe tile + Papia Studio wordmark + tagline" lockup; fall back to tile-only if it doesn't fit cleanly.

- [ ] **Step 1: Create `opengraph-image.tsx`**

Create `packages/skrebe-web/src/app/opengraph-image.tsx` with:

```tsx
import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Papia Studio — tools for Cape Verdean Kriolu";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 32,
        background: "#ffffff",
        fontFamily: "Inter, system-ui, -apple-system, Segoe UI, sans-serif",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 28,
        }}
      >
        {/* Skrebe pencil-tip K tile, 128×128 */}
        <svg width={128} height={128} viewBox="0 0 32 32" fill="none">
          <rect width="32" height="32" rx="7" fill="#2B4ACB" />
          <path
            d="M10 6V26"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M11 16L22 7"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M11 16L20 25"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M22 7L25 4L26 7L23 8Z" fill="#E5A83B" />
        </svg>
        <span
          style={{
            fontSize: 96,
            fontWeight: 700,
            letterSpacing: "-0.035em",
            color: "#0d0f12",
          }}
        >
          Papia Studio
        </span>
      </div>
      <span
        style={{
          fontSize: 36,
          color: "#6c6c70",
          letterSpacing: "-0.01em",
        }}
      >
        Bu ta papia. Nu ta skrebe.
      </span>
    </div>,
    size
  );
}
```

- [ ] **Step 2: Verify the build picks up the file**

Run: `pnpm -C packages/skrebe-web build`
Expected: build succeeds. The build output should list `/opengraph-image` as a generated route.

If the build fails with `next/og` resolution errors, that import path is correct for Next.js 14+; if the workspace pins an older Next, switch the import to `next/server` and use `ImageResponse` from there.

- [ ] **Step 3: Visual smoke check (deferred to verification phase)**

The spec notes the OG image can render blank on first dev-server hit (cold-start issue). Verification is "second visit renders correctly" — that lives in Task 15.

- [ ] **Step 4: Commit**

```bash
git add packages/skrebe-web/src/app/opengraph-image.tsx
git commit -m "feat(brand): add OG image (1200x630 Skrebe tile + wordmark)"
```

---

## Task 15: Full verification pass

**Files:** none modified — this task is checks only.

Follow the spec's "Verification" section. Document each result; if any check fails, treat it as a regression and return to the failing task.

- [ ] **Step 1: Type check**

Run: `pnpm -C packages/skrebe-web typecheck`
Expected: PASS, no errors.

- [ ] **Step 2: Lint**

Run: `pnpm lint`
Expected: PASS. (Runs ESLint across all JS/TS packages and Ruff on Python.)

- [ ] **Step 3: Unit tests**

Run: `pnpm test:web`
Expected: all tests pass, including the new `ToolGrid.test.tsx`.

- [ ] **Step 4: Production build**

Run: `pnpm build:web`
Expected: build succeeds with no errors. Confirm `/opengraph-image` and the manifest/icon endpoints appear in the build output.

- [ ] **Step 5: Visual verification — start dev server**

Run in background: `pnpm -C packages/skrebe-web dev`
Wait for the "Ready in" log line, then proceed.

- [ ] **Step 6: Visual verification — landing page**

Using the `playwright:playwright-cli` skill, capture screenshots:

```bash
# Desktop, light
playwright-cli screenshot http://localhost:3001/ \
  --viewport-size 1280,800 \
  --output .playwright-cli/landing-desktop-light.png

# Desktop, dark
playwright-cli screenshot http://localhost:3001/ \
  --viewport-size 1280,800 \
  --color-scheme dark \
  --output .playwright-cli/landing-desktop-dark.png

# Mobile
playwright-cli screenshot http://localhost:3001/ \
  --viewport-size 375,667 \
  --output .playwright-cli/landing-mobile.png
```

Expected on the desktop screenshots:

- Marketing header shows a Skrebe pencil-tip K tile + "Papia Studio" wordmark.
- Hero copy unchanged.
- Tool grid: cards visibly scattered at rest (±12px translate, ±3° rotation). All 6 cards show their product mark to the left of the heading.

Expected on mobile: cards are aligned (no scatter under 768px), all marks still render.

- [ ] **Step 7: Visual verification — hover-to-settle**

Capture a hover-state screenshot of the grid:

```bash
playwright-cli screenshot http://localhost:3001/ \
  --viewport-size 1280,800 \
  --hover ".group" \
  --output .playwright-cli/landing-desktop-hover.png
```

If `playwright-cli` doesn't expose `--hover`, use a small inline script:

```bash
playwright-cli eval http://localhost:3001/ \
  --viewport-size 1280,800 \
  --script "await page.locator('.group').first().hover(); await page.waitForTimeout(400); await page.screenshot({ path: '.playwright-cli/landing-desktop-hover.png' });"
```

Expected: cards aligned to a clean grid (no translate, no rotation) while the cursor is anywhere over the grid. This confirms the `group-hover:[transform:none]!` override wins over inline `style`.

- [ ] **Step 8: Visual verification — app routes**

Capture the three app-route headers (these routes require auth via Clerk — log in via the dev server first, or if Clerk dev keys allow anonymous access, skip auth):

```bash
playwright-cli screenshot http://localhost:3001/skrebe \
  --output .playwright-cli/skrebe-header.png
playwright-cli screenshot http://localhost:3001/dictionary \
  --output .playwright-cli/dictionary-header.png
playwright-cli screenshot http://localhost:3001/papia \
  --output .playwright-cli/papia-header.png
```

Expected:

- Sidebar shows the new pencil-tip K tile on all three routes.
- `/papia` AppHeader still shows the new waveform PapiaIcon (geometry changed in Task 2).
- `/dictionary` AppHeader shows the new DictionaryIcon — previously had no icon.
- `/skrebe` AppHeader is unchanged.

- [ ] **Step 9: Favicon check**

In a headed browser, open `http://localhost:3001/` and look at the tab strip. The favicon must be the pencil-tip K (not the old junction K).

If using `playwright-cli` headed mode:

```bash
playwright-cli screenshot http://localhost:3001/ \
  --headed \
  --viewport-size 1280,800 \
  --output .playwright-cli/favicon-tab.png
```

Expected: tab icon matches the new `app/icon.svg` geometry.

- [ ] **Step 10: OG image check**

Visit `http://localhost:3001/opengraph-image` directly (Next.js serves it as a route). The first request may render blank — refresh once.

```bash
playwright-cli screenshot http://localhost:3001/opengraph-image \
  --viewport-size 1200,630 \
  --output .playwright-cli/og.png
playwright-cli screenshot http://localhost:3001/opengraph-image \
  --viewport-size 1200,630 \
  --output .playwright-cli/og-2.png
```

Expected on the second screenshot: 1200×630 PNG showing Skrebe tile + "Papia Studio" wordmark + tagline "Bu ta papia. Nu ta skrebe.", white background, no server errors.

- [ ] **Step 11: Reduced-motion check**

Set `prefers-reduced-motion: reduce` via Playwright emulation, reload `/`, confirm cards stay aligned with no transform:

```bash
playwright-cli eval http://localhost:3001/ \
  --viewport-size 1280,800 \
  --script "await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await page.waitForLoadState('networkidle'); await page.screenshot({ path: '.playwright-cli/landing-reduced-motion.png' });"
```

Expected: cards aligned, no scatter, no transition shimmer. The `motion-reduce:[transform:none]!` class is doing its job.

- [ ] **Step 12: Console-warning check**

While on `/`, open DevTools console (Playwright `--devtools` or eval):

```bash
playwright-cli eval http://localhost:3001/ \
  --script "const msgs = []; page.on('console', m => msgs.push(\`\${m.type()}: \${m.text()}\`)); await page.goto('http://localhost:3001/'); await page.waitForLoadState('networkidle'); console.log(JSON.stringify(msgs, null, 2));"
```

Expected: no new errors or warnings beyond the 1 pre-existing warning the spec acknowledges.

- [ ] **Step 13: Diff size sanity check**

Run: `git diff --stat main...HEAD`
Expected: 12 modified files or fewer, ~400 lines or fewer in total diff. If significantly over, audit for accidental changes.

- [ ] **Step 14: Stop the dev server**

If you started it with `run_in_background`, kill the background process. If it was foregrounded, just `Ctrl-C`.

- [ ] **Step 15: Final commit (optional)**

If any screenshots were saved into `.playwright-cli/` and you want them archived for PR review, add a `.gitignore` rule instead of committing them — the directory is for transient artifacts. No commit needed for Task 15 unless a regression fix was applied.

---

## Acceptance checklist (mirrors the spec)

- [ ] All four automated checks green (`typecheck`, `lint`, `test:web`, `build:web`).
- [ ] All five visual-verification screenshot bundles captured and reviewed against the spec's wording.
- [ ] No new console errors or warnings on any touched route (1 pre-existing warning on `/` is allowed).
- [ ] `git diff --stat main...HEAD` ≤ 12 modified files / ~400 lines.
- [ ] Each of the six product marks renders on its landing-page card.
- [ ] Scatter visible at rest on desktop, hover settles to aligned, mobile and reduced-motion stay aligned.
- [ ] Favicon in browser tab = pencil-tip K.
- [ ] OG image renders 1200×630 with tile + wordmark + tagline.
- [ ] `/dictionary` AppHeader renders DictionaryIcon (previously had none).
- [ ] Sidebar tile across all `/skrebe`, `/dictionary`, `/papia` routes shows pencil-tip K.

---

## Risks recap

| Risk                                                            | Mitigation in plan                                                                                                             |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `group-hover:[transform:none]!` doesn't override inline `style` | Tailwind 4 important-suffix emits `transform: none !important` which wins over inline style. Task 15 Step 7 verifies visually. |
| `apple-touch-icon.png` looks fuzzy                              | Task 12 renders at 360×360 and downsamples to 180×180 via `sharp` with `density: 600` for SVG raster fidelity.                 |
| OG image renders blank on first hit                             | Task 15 Step 10 captures two screenshots and acknowledges the second is authoritative. Documented in the spec.                 |
| `tools.ts` `Mark` field breaks consumers I missed               | `grep -rn "TOOLS\b" packages/skrebe-web/src/` after Task 7 to confirm only `ToolGrid` reads it.                                |
| `DictionaryPage` already renders its own header                 | Task 11 Step 1 greps before modifying — wraps logic is conditional on what's already there.                                    |

---

## Out of scope (do not touch)

Per the spec's "Non-goals" and "Out of scope, intentionally":

- No copy edits anywhere (taglines, descriptions, button labels, audience chips).
- No edits to `globals.css` or design tokens.
- No new pages or routes.
- No edits to `Hero.tsx`, `Footer.tsx`, `PanuDiTerra.tsx`, `FlagBar.tsx`, `Sidebar.tsx`, `AppHeader.tsx`, `NavLinks.tsx`, `Card.tsx`, `Button.tsx`, `Badge.tsx`, or `GithubIcon.tsx`.
- No edits inside `(app)/skrebe/`, `(app)/settings/`, or anywhere in `(app)/papia/` other than what Task 2 changes implicitly via the `PapiaIcon` rewrite.
- No new motion language (no fade-up, no stagger, no breathing waveform).
- No Studio umbrella mark — the Skrebe K does double duty.
- No skill-side asset edits — `.claude/skills/papia-studio-design/assets/*` already match the locked directions.
