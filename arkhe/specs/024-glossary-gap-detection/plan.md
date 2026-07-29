# GLO-007: Glossary Gap Detection — Implementation Plan

**Spec:** 024-glossary-gap-detection
**Status:** In Progress
**Created:** 2026-03-13
**Approach:** StateEffect with Derived Coverage Set

---

## Architecture Decision

**Selected: StateEffect with Derived Coverage Set** — based on CM6 best practices research.

**How it works:**

1. React layer computes `coveredSources: Set<string>` — glossary source terms whose translations appear in target text
2. New `setTargetCoverage` StateEffect pushes the Set to source editor (minimal derived data, not raw text)
3. Extended `glossaryRenderField` holds both `entries` and `coveredSources`
4. Decoration builder reads coverage to pick CSS class per entry
5. Guard check (`setsEqual()`) prevents unnecessary dispatches

**Why this approach:**

- CM6 idiom: separate concerns into separate effects. Glossary entries change rarely; coverage changes on target edits. Two effects = independent update paths.
- `setTargetCoverage` dispatches a `Set<string>`, not raw text — minimal data crossing the boundary.
- Guard check is cheaper than debouncing and more correct — most keystrokes don't change coverage.

**Research basis:** Marijn (CM6 author) forum guidance: "store your object in a state field, have a state effect that can update it." Compartment reconfiguration explicitly discouraged for data updates.

---

## Data Flow

```
Target editor text changes
  ↓
SplitView passes bundle.target.text to source Editor as targetText prop
  ↓
Editor.tsx useEffect:
  1. computeCoveredSources(glossaryEntries, targetText) → Set<string>
  2. if (!setsEqual(prevCoverage, newCoverage)):
       view.dispatch({ effects: setTargetCoverage.of(newCoverage) })
  ↓
glossaryRenderField.update() stores coveredSources
  ↓
glossaryDecoField reads { entries, coveredSources }
  → classForEntry():
    - avoid → cm-glossary-term cm-glossary-term--avoid
    - must/should + covered → cm-glossary-term
    - must/should + NOT covered → cm-glossary-term cm-glossary-term--missing
  ↓
glossaryTooltip reads coveredSources → shows "Missing in target" for uncovered entries
```

---

## Files to Modify

| File                                                    | Action      | Change                                                                                  |
| ------------------------------------------------------- | ----------- | --------------------------------------------------------------------------------------- |
| `src/lib/editor/glossary-gaps.ts`                       | **CREATE**  | `computeCoveredSources()` + `setsEqual()`                                               |
| `src/lib/editor/glossary-decorations.ts`                | **ENHANCE** | Add `setTargetCoverage` effect, extend data field, add `--missing` mark, update tooltip |
| `src/app/globals.css`                                   | **ENHANCE** | Add `.cm-glossary-term--missing` styles                                                 |
| `src/components/Editor.tsx`                             | **ENHANCE** | Add `targetText` prop, dispatch `setTargetCoverage` with guard                          |
| `src/components/SplitView.tsx`                          | **ENHANCE** | Pass `bundle.target.text` to source Editor                                              |
| `src/app/editor/[id]/page.tsx`                          | **ENHANCE** | No code changes needed — target text already in SplitView props                         |
| `src/lib/editor/__tests__/glossary-gaps.test.ts`        | **CREATE**  | Coverage computation tests                                                              |
| `src/lib/editor/__tests__/glossary-decorations.test.ts` | **ENHANCE** | Gap decoration tests                                                                    |

All paths relative to `packages/skrebe-web/`.

---

## Implementation Waves

### Wave 1: Core (T-01 to T-05)

**T-01: `glossary-gaps.ts`** — Coverage computation + guard (CREATE)

- `computeCoveredSources(entries, targetText) → Set<string>`
  - `must`: covered if ANY target found (whole-word, case-insensitive)
  - `should`: covered if preferred (`targets[0]`) found
  - `avoid`: skip
- `setsEqual(a, b) → boolean` — guard for dispatch

**T-02: CSS `.cm-glossary-term--missing`** (globals.css)

- Yellow dotted underline: `var(--warning)`
- Amber background: `oklch(from var(--warning) l c h / 0.06)`
- Dark mode: `0.10` opacity

**T-03: Enhance `glossary-decorations.ts`**

- Add `setTargetCoverage = StateEffect.define<Set<string>>()`
- Extend `glossaryDataField` → store `{ entries, coveredSources }`
- Add `glossaryMissingMark` with class `cm-glossary-term cm-glossary-term--missing`
- Update `buildGlossaryDecorations` to accept + use `coveredSources`
- Update tooltip: "Missing in target" for uncovered entries
- Export `updateTargetCoverage(view, coverage)` helper

**T-04: Enhance `Editor.tsx`**

- Add `targetText?: string` prop
- useEffect: compute coverage, guard with setsEqual, dispatch setTargetCoverage
- Store previous coverage in ref

**T-05: Enhance `SplitView.tsx`**

- Pass `targetText={bundle.target.text}` to source Editor (desktop + mobile layouts)

### Wave 2: Tests (T-06 to T-07)

**T-06: `glossary-gaps.test.ts`** (CREATE)

- must covered/uncovered, should covered/uncovered, avoid skip
- Empty target, case-insensitive, whole-word, setsEqual

**T-07: Decoration gap tests** (ENHANCE existing)

- Covered → `cm-glossary-term`, uncovered → `cm-glossary-term--missing`

---

## Key Integration Points

| Point                      | File                    | Lines                               |
| -------------------------- | ----------------------- | ----------------------------------- |
| Existing glossary dispatch | Editor.tsx              | 144-150                             |
| Source editor wiring       | SplitView.tsx           | 200-207 (desktop), 138-139 (mobile) |
| buildGlossaryDecorations   | glossary-decorations.ts | 61-104                              |
| glossaryDecoField          | glossary-decorations.ts | 113-154                             |
| glossaryTooltip            | glossary-decorations.ts | 189-258                             |
| Glossary CSS               | globals.css             | 240-329                             |

---

## Verification

1. `pnpm test:web` — all pass including new tests
2. `pnpm build:web` — no regressions
3. Manual: glossary "hello"→"oi" (must). Yellow when target empty. Blue when "oi" present. Yellow when "oi" deleted.
4. Hover yellow → "Missing in target" in tooltip
5. Guard: typing non-glossary text → no source editor dispatch
