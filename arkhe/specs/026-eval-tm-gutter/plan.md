# Phase 4 Closure: Eval Harness + TM Gutter Implementation Plan

**Spec:** 026-eval-tm-gutter
**Created:** 2026-04-27
**Architecture:** Option B — Pattern-Aligned

---

## Overview

Two parallel-deliverable subsystems that together close Phase 4 (TM + Eval):

1. **Eval harness** — Standalone vitest-based batch runner with isolated config (`vitest.eval.config.ts`), shared scoring module reused by Playwright, and per-model JSON baselines + diff reports under `arkhe/eval/`.
2. **TM gutter** — A new `tm-gutter.ts` editor extension that mirrors the `segment-decorations.ts` pattern exactly, fed by an additive `segmentBands` field on `TMTranslationResult`, opt-in via `Editor` props.

**Why Option B:** Test isolation prevents real-LLM eval calls from running with the main `pnpm test:web` suite; mirroring `segment-decorations.ts` makes review mechanical (the gutter is structurally identical to a known-good pattern). Option A bloats the main test surface; Option C's workspace ceremony is premature for three source files.

---

## Technical Architecture

### Component Structure

```
packages/skrebe-web/
├── src/
│   ├── eval/                          ← NEW
│   │   ├── runner.ts                  CLI entry — fetches /api/translate, scores, writes snapshots
│   │   ├── score.ts                   Pure scoring functions (extracted from llm-regression.spec.ts)
│   │   ├── score.test.ts              Unit tests for score functions (vitest.eval)
│   │   ├── types.ts                   PairResult, EvalSummary, BaselineDiff types
│   │   ├── baseline.ts                Load/compare/write baseline JSON
│   │   ├── diff.ts                    Render markdown diff report
│   │   └── snapshot.ts                Read/write run snapshots
│   ├── lib/editor/
│   │   └── tm-gutter.ts               ← NEW (mirrors segment-decorations.ts)
│   ├── lib/editor/extensions.ts       ← ENHANCE (add tmGutter? option)
│   ├── components/Editor.tsx          ← ENHANCE (add tmGutter + tmGutterData props)
│   ├── components/EditorView.tsx      ← ENHANCE (wire segmentBands → gutter)
│   ├── services/translateWithTM.ts    ← ENHANCE (return segmentBands in result)
│   └── services/translateWithTM.test.ts  ← ENHANCE (band-population tests)
├── e2e/llm-regression.spec.ts         ← ENHANCE (import from src/eval/score)
├── vitest.config.ts                   (existing, untouched)
├── vitest.eval.config.ts              ← NEW (separate config; *.eval.test.ts)
└── package.json                       ← ENHANCE (pnpm eval, pnpm test:eval scripts)

arkhe/eval/                            ← NEW
├── README.md                          Layout, baseline workflow
├── __fixtures__/
│   └── example-baseline.json          Reference shape
├── <model>-baseline.json              Per-model committed baselines
└── runs/
    ├── <model>-<ts>.json              Snapshot
    └── <model>-<ts>.diff.md           Diff report (only when regressions)

packages/skrebe-web/src/app/globals.css  ← ENHANCE (add cm-tm-* marker classes)
README.md / CLAUDE.md                    ← ENHANCE (eval command docs)
```

### Data Flow — Eval Harness

```
pnpm eval (= tsx src/eval/runner.ts)
   │
   ▼
runner.ts: load golden-pairs.json
   │
   ▼ for each pair:
   fetch http://localhost:3001/api/translate
   ▼
score.ts: scoreGoldenPair(pair, translation)
   │      ├── checkKeywords / checkAcceptable / checkForbidden
   │      └── scoreALUPECCompliance (from @papia/text-core)
   ▼
Aggregate → EvalSummary
   │
   ▼
baseline.ts:
   ├── if no baseline: prompt to write current as baseline
   └── if baseline: diff.ts → markdown report
   │
   ▼
snapshot.ts: write arkhe/eval/runs/<model>-<ts>.json (+ .diff.md if regressions)
   │
   ▼
exit 0 (no regressions) | exit 1 (regressions detected)
```

### Data Flow — TM Gutter

```
EditorView.tsx
   │
   ▼ user clicks "Translate"
translateWithTM(source, target, options)
   │      ├── tmLookup per source paragraph → bands
   │      ├── LLM fallback for misses
   │      └── return { translation, tmHits, llmHits, segmentBands ★ NEW }
   ▼
EditorView.tsx: derive TMGutterDecoration[] from
   ├── result.segmentBands (one entry per source paragraph)
   └── deriveSegments(target.text)  → target paragraph offsets
   ▼
<Editor tmGutter tmGutterData={decorations} />
   │
   ▼
Editor.tsx useEffect: updateTMGutterDecorations(view, data)
   │
   ▼
tm-gutter.ts: dispatches setTMGutterDecorations StateEffect
   │
   ▼
tmGutterField (StateField) → gutter() renders GutterMarker per decoration
   │
   ▼ on user edit:
StateField.update remaps ranges via Transaction.changes
   (Markers attached to deleted ranges drop; preserved otherwise — no TM re-lookup)
```

### Key Files

| File                                                   | Purpose                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------ |
| `packages/skrebe-web/src/eval/runner.ts`               | NEW — CLI entry. Fetches, scores, persists                         |
| `packages/skrebe-web/src/eval/score.ts`                | NEW — Pure scoring (extracted from Playwright spec)                |
| `packages/skrebe-web/src/eval/baseline.ts`             | NEW — Load/compare/write baselines                                 |
| `packages/skrebe-web/src/eval/diff.ts`                 | NEW — Render markdown regression reports                           |
| `packages/skrebe-web/src/eval/snapshot.ts`             | NEW — Read/write JSON run files                                    |
| `packages/skrebe-web/src/eval/types.ts`                | NEW — Shared types (PairResult, EvalSummary, BaselineDiff)         |
| `packages/skrebe-web/src/eval/score.test.ts`           | NEW — Unit tests for scoring                                       |
| `packages/skrebe-web/vitest.eval.config.ts`            | NEW — Eval-only vitest config                                      |
| `packages/skrebe-web/src/lib/editor/tm-gutter.ts`      | NEW — Mirrors `segment-decorations.ts`                             |
| `packages/skrebe-web/src/lib/editor/tm-gutter.test.ts` | NEW — StateField + dispatcher tests                                |
| `arkhe/eval/README.md`                                 | NEW — Directory layout docs                                        |
| `arkhe/eval/__fixtures__/example-baseline.json`        | NEW — Reference snapshot shape                                     |
| `packages/skrebe-web/src/services/translateWithTM.ts`  | ENHANCE — Return `segmentBands`                                    |
| `packages/skrebe-web/src/lib/editor/extensions.ts`     | ENHANCE — `tmGutter?: boolean` option                              |
| `packages/skrebe-web/src/components/Editor.tsx`        | ENHANCE — `tmGutter` + `tmGutterData` props                        |
| `packages/skrebe-web/src/components/EditorView.tsx`    | ENHANCE — Wire `segmentBands` → gutter                             |
| `packages/skrebe-web/e2e/llm-regression.spec.ts`       | ENHANCE — Import from `src/eval/score`                             |
| `packages/skrebe-web/src/app/globals.css`              | ENHANCE — Add `cm-tm-exact`, `cm-tm-high-fuzzy`, `cm-tm-low-fuzzy` |
| `packages/skrebe-web/package.json`                     | ENHANCE — `pnpm eval`, `pnpm test:eval` scripts                    |

---

## Implementation Phases

### Phase 1: Foundation (parallel-safe)

Independent foundational changes that don't depend on each other.

- **Wave 1A — Eval scoring module:** Extract scoring logic from `llm-regression.spec.ts` into `src/eval/score.ts` with unit tests. Update `llm-regression.spec.ts` to import the extracted module. Verify `pnpm test:llm-regression` still passes.
- **Wave 1B — TM band exposure:** Add `segmentBands?: (TMBand | null)[]` to `TMTranslationResult`. Populate in `translateWithTM`. Add unit tests for band population. No UI changes yet.

### Phase 2: Core Functionality (depends on Phase 1)

- **Wave 2A — Eval runner + snapshot:** Build `runner.ts`, `types.ts`, `snapshot.ts`. Add `vitest.eval.config.ts` and `pnpm eval` script. Smoke test against the live dev server.
- **Wave 2B — Eval baseline + diff:** Add `baseline.ts`, `diff.ts`, regression-driven exit codes. Write `arkhe/eval/__fixtures__/example-baseline.json` and `arkhe/eval/README.md`.
- **Wave 2C — TM gutter extension:** Build `tm-gutter.ts` mirroring `segment-decorations.ts`. Wire into `extensions.ts` and `Editor.tsx`. Add CSS classes. Unit tests for state dispatch. Editor reflects gutter when `tmGutterData` is supplied.

### Phase 3: Integration + Polish

- **Wave 3A — EditorView integration:** Wire `translateWithTM` result → `tmGutterData`; verify edit-time sync via `Transaction.changes` mapping; add hover tooltip per FR-010.
- **Wave 3B — Documentation:** Update `packages/skrebe-web/README.md`, top-level `CLAUDE.md`, and `arkhe/eval/README.md`. Update `docs/PROJECT-STATUS.md` to mark Phase 4 done.

---

## Dependencies & Risks

### Dependencies

- `@codemirror/view` v6.39.9 — already installed (provides `gutter()`, `GutterMarker`)
- `@papia/text-core` — already a workspace dep (provides `scoreALUPECCompliance`, `tmLookup`, `TMBand`)
- `tsx` — verify it's a dev dep before Wave 2A; if not, add it
- Live `pnpm dev:web` on port 3001 for `pnpm eval` (documented pre-flight, not enforced)

### Risks

| Risk                                                                                                            | Mitigation                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `tsx` not in deps blocks Wave 2A                                                                                | Verify in package.json before starting; add as devDependency if missing                                                          |
| `Transaction.changes` mapping doesn't preserve marker positions correctly under multi-paragraph deletes         | Cover with explicit unit tests in `tm-gutter.test.ts`: delete one paragraph, split paragraph, merge two paragraphs               |
| Target-side `deriveSegments` produces different paragraph counts than source if user has manually edited target | Document: gutter only meaningful right after `translateWithTM`; on mismatch, skip decorations for unmappable indexes (defensive) |
| LLM API rate limits during eval runs                                                                            | 18 pairs × 1 call × Gemini 2.5 Flash is well under limits; add 200ms delay between calls if rate-limit responses observed        |
| Snapshots leak source/target text into git                                                                      | Golden pairs are public test data; baseline files will be committed; `runs/` directory in `.gitignore`                           |
| Hover tooltip primitive doesn't exist or is too heavy                                                           | Fallback path documented in FR-010 — minimal `title` attribute. Investigate during Wave 3A; choose path then                     |

---

## Decision Rationale

**Selected Approach:** Option B — Pattern-Aligned

**Alternatives Considered:**

1. **Option A (minimal extension)** — rejected: eval tests would mix with `pnpm test:web` and call real LLMs in normal CI runs; gutter without dedicated extension file makes future evolution harder.
2. **Option C (eval workspace package)** — rejected: workspace ceremony (`pnpm-workspace.yaml`, package.json, tsconfig.json, separate publish lifecycle) is premature for 3 source files of a developer-only tool.

**Key Factors:**

- **Pattern consistency** — `segment-decorations.ts` is the canonical decorations pattern; the gutter mirroring it makes review mechanical and reduces cognitive load for future maintainers.
- **Test isolation** — eval calls real LLMs; isolating it via `vitest.eval.config.ts` keeps `pnpm test:web` deterministic and free.
- **Additive API surface** — `segmentBands?` and `tmGutter?` are both optional, so the change is backward-compatible by construction; no migration burden.
- **Zero new runtime deps** — `gutter()` from `@codemirror/view` is already installed; only `tsx` (already widely used in the repo) needs verification.

---

## Public Type Contracts

These types define the parallel-wave seams. Each wave depends on these shapes; once agreed, waves can land in any order without coordination.

### `TMBand` (already exists in `@papia/text-core`)

```ts
type TMBand = "100%" | "95-99%" | "85-94%" | "75-84%";
```

### `TMTranslationResult` extension (FR-006)

```ts
interface TMTranslationResult {
  translation: string;
  tmHits: number;
  llmHits: number;
  segmentBands?: (TMBand | null)[]; // ★ NEW — parallel to deriveSegments(source)
}
```

### `TMGutterDecoration` (FR-007)

```ts
interface TMGutterDecoration {
  start: number; // char offset in target document
  end: number; // char offset in target document
  band: TMBand;
  matchedSource?: string; // for FR-010 tooltip
  matchedTarget?: string; // for FR-010 tooltip
}
```

### Eval scoring types (FR-001, FR-003)

```ts
interface PairResult {
  id: string;
  description: string;
  sourceText: string;
  translation: string;
  keywordHits: { found: string[]; missing: string[] };
  acceptableHits: { matched: boolean; firstMatch: string | null }; // null when no acceptableKeywords
  forbiddenHits: { found: string[] };
  alupecScore: number; // 0-100
  alupecViolations: number;
  pass: boolean; // all checks passed
}

interface EvalSummary {
  schemaVersion: "1";
  generatedAt: string; // ISO timestamp
  commit: string; // short SHA
  branch: string;
  model: string; // e.g., 'gemini-2.5-flash'
  totalPairs: number;
  passCount: number;
  failCount: number;
  pairs: PairResult[];
}

interface BaselineDiff {
  newlyPassing: string[]; // pair IDs
  newlyFailing: string[];
  alupecRegressions: {
    id: string;
    before: number;
    after: number;
    delta: number;
  }[];
  hasRegressions: boolean;
}
```

### Score module surface (FR-001)

```ts
// src/eval/score.ts
function checkKeywords(
  translation: string,
  expected: string[]
): { found: string[]; missing: string[] };
function checkAcceptable(
  translation: string,
  acceptable: string[] | undefined
): { matched: boolean; firstMatch: string | null };
function checkForbidden(
  translation: string,
  forbidden: string[] | undefined
): { found: string[] };
function scoreGoldenPair(pair: GoldenPair, translation: string): PairResult;
```

### TM gutter module surface (FR-007)

```ts
// src/lib/editor/tm-gutter.ts (mirrors segment-decorations.ts API)
const setTMGutterDecorations: StateEffectType<TMGutterDecoration[]>;
const tmGutterField: StateField<DecorationSet>;
function updateTMGutterDecorations(
  view: EditorView,
  decorations: TMGutterDecoration[]
): void;
```

---

## Research References

**Topic:** N/A — research skipped (Step 2a-res not invoked)
**Cache:** N/A
**Rationale:** Both subsystems follow well-established in-repo patterns (`segment-decorations.ts` for the gutter; existing vitest config + tsx scripts for the runner). External research would not change the design.

**Source:** Skipped
