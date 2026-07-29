# Skrebe Execution Plan

This is the implementation plan for Skrebe MVP, generated from the product specs and architecture docs.

## Context

**Decisions made:**

- **Schema:** Evolve `DocumentBundle` now (breaking change is fine - no production data)
- **LLM:** Provider-agnostic abstraction (Claude + OpenAI adapters)
- **ALUPEC:** Build word list from scratch using `30-research/kriolu-resources.md`

---

## 1) Execution Plan (12 weeks)

### Weeks 0–2: Foundation (Phase 0)

| Week | Focus                          | Deliverable                                                |
| ---- | ------------------------------ | ---------------------------------------------------------- |
| 0    | Schema evolution + Dexie setup | `text-core` bundle v2 with source/target/reviewLog         |
| 1    | Storage layer + Drafts UI      | Create/save/load/list bundles, import/export `.papia.json` |
| 2    | CodeMirror editor              | Split-view editor with autosave wired to bundle            |

**Exit criteria:** User can create a bundle, type in editor, close browser, reopen, see their text.

### Weeks 3–6: Intelligence (Phase 1)

| Week | Focus                              | Deliverable                                                 |
| ---- | ---------------------------------- | ----------------------------------------------------------- |
| 3    | LLM abstraction + translate button | Provider interface + Claude/OpenAI adapters + API route     |
| 4    | Checks pipeline v0                 | Preservation checks (numbers, URLs) + annotation generation |
| 5    | ALUPEC lint v0                     | Basic orthography rules + house word list (100-200 terms)   |
| 6    | Highlights + issues list           | Render annotations in CodeMirror + sidebar issues panel     |

**Exit criteria:** User can translate, see violations highlighted, review issues list.

### Weeks 7–12: Polish (Phase 2-3)

| Week | Focus                 | Deliverable                                            |
| ---- | --------------------- | ------------------------------------------------------ |
| 7-8  | Suggestions v0        | Inline suggestion popover with 2-3 candidates + Apply  |
| 9    | Review log + versions | Log all edits/accepts/rejects, basic version snapshots |
| 10   | Segment status        | Draft/edited/approved states per segment               |
| 11   | Glossary enforcement  | Must/avoid/should rules integrated into checks         |
| 12   | Stabilization + docs  | Bug fixes, user guide, regression test suite           |

> **Note (2026-02):** Weeks 7-11 deliverables were completed as part of Phase 2 (PRs #13-#16). Segment approvals (originally Phase 3) were also shipped in Phase 2. Phase 3 has been redefined as **"Polish + Deploy"** — UX hardening and Fly.io deployment. TM derivation and eval harness are deferred to Phase 4. See `roadmap.md` and `next-steps.md` for updated scope.

**Exit criteria:** Full MVP acceptance criteria met (see section 5).

---

## 2) Next 10 Engineering Tasks

### Task 1: Evolve DocumentBundle schema

**Goal:** Add source/target split, reviewLog, versions to canonical bundle type

**Reference:** See [Appendix F](#appendix-f-text-core-internal-structure) for package organization.

**Files:**

- `packages/text-core/src/bundle/types.ts` (new structure per Appendix F)
- `packages/text-core/src/bundle/index.ts`
- `packages/text-core/src/index.ts`
- `packages/skrebe-web/src/app/page.tsx` (update usage)

**Definition of Done:**

- [x] `DocumentBundle` has `source: { text: string }` and `target: { text: string }`
- [x] `reviewLog: ReviewEvent[]` array added
- [x] `versions: Version[]` array added
- [x] `BUNDLE_VERSION = "0.2"` constant exported
- [x] Types compile, skrebe-web still runs

---

### Task 2: Add Dexie storage layer

**Goal:** IndexedDB persistence for bundles via Dexie

**Files:**

- `packages/skrebe-web/src/lib/storage/db.ts` (new)
- `packages/skrebe-web/src/lib/storage/bundles.ts` (new)
- `packages/skrebe-web/package.json` (add dexie)

**Definition of Done:**

- [x] `createBundle(title)` → returns new bundle with generated ID
- [x] `saveBundle(bundle)` → persists to IndexedDB
- [x] `loadBundle(id)` → retrieves by ID
- [x] `listBundles()` → returns all bundles (id, title, updatedAt)
- [ ] Unit tests pass (use fake-indexeddb) _(deferred — storage tested via integration)_

---

### Task 3: Build Drafts screen (home page)

**Goal:** Landing page with bundle list + New/Import actions

**Files:**

- `packages/skrebe-web/src/app/page.tsx` (replace scaffold)
- `packages/skrebe-web/src/components/BundleList.tsx` (new)
- `packages/skrebe-web/src/components/ImportButton.tsx` (new)

**Definition of Done:**

- [x] Shows list of saved bundles (title, last updated)
- [x] "New" button creates bundle and navigates to editor
- [x] "Import" button accepts `.papia.json` file upload
- [x] Click bundle row navigates to `/editor/[id]`

---

### Task 4: Add export functionality

**Goal:** Export bundle as downloadable `.papia.json` file

**Files:**

- `packages/skrebe-web/src/lib/storage/export.ts` (new)
- `packages/skrebe-web/src/components/ExportButton.tsx` (new)

**Definition of Done:**

- [x] `exportBundle(bundle)` → triggers browser download
- [x] Filename is `{title}-{timestamp}.papia.json`
- [x] Exported JSON matches `DocumentBundle` schema exactly
- [x] Round-trip test: export → import → data identical

---

### Task 5: Build CodeMirror editor component

**Goal:** Markdown editor with CodeMirror 6 bound to bundle target

**Reference:** See [Appendix E](#appendix-e-markdown-safety-library) for library choice (`@lezer/markdown` for MVP).

**Files:**

- `packages/skrebe-web/src/components/Editor.tsx` (new)
- `packages/skrebe-web/package.json` (add @codemirror/\*)
- `packages/skrebe-web/src/lib/editor/extensions.ts` (new)

**Definition of Done:**

- [x] CodeMirror 6 renders with Markdown syntax highlighting
- [x] Value controlled by `bundle.target.text`
- [x] `onChange` callback fires on edits
- [x] Undo/redo works (ctrl+z/ctrl+shift+z)

---

### Task 6: Build Editor page with split view

**Goal:** Route `/editor/[id]` with source (read-only) + target (editable)

**Files:**

- `packages/skrebe-web/src/app/editor/[id]/page.tsx` (new)
- `packages/skrebe-web/src/components/SplitView.tsx` (new)

**Definition of Done:**

- [x] Loads bundle from IndexedDB by ID
- [x] Left pane: read-only source text (or placeholder if empty)
- [x] Right pane: editable CodeMirror bound to target
- [x] 50/50 split with resizable divider

---

### Task 7: Wire autosave

**Goal:** Debounced auto-persistence on every edit

**Files:**

- `packages/skrebe-web/src/app/editor/[id]/page.tsx`
- `packages/skrebe-web/src/hooks/useAutosave.ts` (new)

**Definition of Done:**

- [x] Edits trigger debounced save (500ms delay)
- [x] `updatedAt` timestamp updates on save
- [x] Visual indicator: "Saving..." → "Saved" badge
- [x] No data loss on browser close during debounce

---

### Task 8: Create LLM provider abstraction

**Goal:** ~~Provider-agnostic translation interface with Claude + OpenAI adapters~~ Descoped

> **Note (2026-02):** Provider abstraction was descoped for the initial implementation. Translation uses Vercel AI SDK via a single API route (`/api/translate`). Multi-provider support (Google Gemini, Anthropic Claude, OpenAI GPT) shipped as PR #25 / Spec 016.

**Definition of Done:**

- [x] API route `/api/translate` proxies to configured provider (Vercel AI SDK + Google Gemini)
- [x] Error handling for rate limits, auth failures
- [N/A] `TranslationProvider` interface (descoped — Vercel AI SDK provides this)
- [x] Claude adapter (Vercel AI SDK + BYOK — PR #25)
- [x] OpenAI adapter (Vercel AI SDK + BYOK — PR #25)

---

### Task 9: Add Translate button to editor

**Goal:** Button that sends source to LLM and populates target

**Files:**

- `packages/skrebe-web/src/app/editor/[id]/page.tsx`
- `packages/skrebe-web/src/app/api/translate/route.ts`

**Definition of Done:**

- [x] Button visible when source has text and target is empty
- [x] Loading state during API call
- [x] Result populates `bundle.target.text`
- [x] Creates `ReviewEvent` of type `generated`
- [x] Error toast on failure

> **Note (2026-02):** Translation implemented via Vercel AI SDK + Google Gemini (server-side API route). See PR #13 (Spec 009).

---

### Task 10: Build checks pipeline foundation

**Goal:** Pluggable check system that produces annotations

**Reference:**

- See [Appendix A](#appendix-a-alupec-rules-specification) for ALUPEC rule definitions
- See [Appendix B](#appendix-b-glossary-schema--enforcement) for glossary enforcement logic
- See [Appendix F](#appendix-f-text-core-internal-structure) for `qc/` package structure

**Files:**

- `packages/text-core/src/qc/types.ts` (new, per Appendix F)
- `packages/text-core/src/qc/pipeline.ts` (new)
- `packages/text-core/src/qc/preservation.ts` (new)
- `packages/text-core/src/qc/glossary.ts` (new, per Appendix B)

**Definition of Done:**

- [x] `Check` interface: `run(text, context) → Annotation[]`
- [x] `CheckPipeline` class: registers checks, runs all, merges annotations
- [x] Preservation check: flags missing numbers/URLs from source
- [x] Unit tests for preservation check — Spec 04 Wave 2 (QC test coverage)

---

## 3) Workspace Integration Checklist

### Already done

- [x] `pnpm-workspace.yaml` uses `packages/*` glob (includes skrebe-web)
- [x] Package named `@papia/skrebe-web` (matches namespace)
- [x] Depends on `@papia/text-core` via `workspace:*`
- [x] Root scripts: `dev:web`, `build:web`

### Remaining items

- [x] Add `lint:web` to root package.json: `pnpm --filter @papia/skrebe-web lint`
- [x] Add `test:web` to root package.json (script ready, tests deferred)
- [ ] Update root README to document Skrebe dev workflow
- [x] Add `.env.example` to skrebe-web with LLM API key placeholders

### Recommended root script additions

```json
{
  "scripts": {
    "dev:all": "pnpm -r --parallel dev",
    "lint:web": "pnpm --filter @papia/skrebe-web lint",
    "test:web": "pnpm --filter @papia/skrebe-web test"
  }
}
```

---

## 4) Risk List + Mitigations

| #   | Risk                                                        | Impact  | Mitigation                                                                                                                      |
| --- | ----------------------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Markdown corruption** - edits break formatting            | High    | AST-aware editing via `@lezer/markdown` + CodeMirror transactions (see Appendix E); test structure preservation; snapshot tests |
| 2   | **ALUPEC consistency drift** - linter misses violations     | Medium  | Start with conservative rules (high precision); expand rules incrementally; log false negatives for tuning                      |
| 3   | **Quality regressions** - LLM outputs degrade over time     | High    | Version-pin prompts; regression test suite with golden outputs; review log enables A/B comparison                               |
| 4   | **Suggestion meaning drift** - alternatives change meaning  | High    | Constrain suggestions to glossary-approved terms; require user approval; never auto-apply                                       |
| 5   | **Local storage portability** - data loss on browser change | Medium  | Export reminders after N edits; bundle validation on import; checksum integrity                                                 |
| 6   | **Electron migration friction** - web-only APIs used        | Medium  | Abstract storage behind interface from day 1; avoid `localStorage`; use dependency injection                                    |
| 7   | **Scope creep** - features expand beyond MVP                | High    | Strict phase gates; no Phase 2 work until Phase 1 acceptance criteria met; defer features to backlog                            |
| 8   | **Word list quality** - ALUPEC dictionary gaps              | Medium  | Start with high-confidence terms only; flag "unknown" words rather than "wrong"; community contribution path later              |
| 9   | ~~**LLM provider lock-in**~~                                | ~~Low~~ | ✅ **Resolved** — Multi-provider shipped (PR #25, Spec 016): Google Gemini, Anthropic Claude, OpenAI GPT with BYOK              |
| 10  | **IndexedDB quota limits** - storage fills up               | Low     | Monitor usage; warn at 80% quota; export-and-delete workflow for old bundles                                                    |

---

## 5) MVP Acceptance Criteria

### Functional (all must pass)

| ID  | Criterion           | Measurement                                                     |
| --- | ------------------- | --------------------------------------------------------------- |
| F1  | Create new bundle   | User clicks "New", enters title, lands in editor                |
| F2  | Edit target text    | Changes persist after browser refresh                           |
| F3  | Import bundle       | Upload `.papia.json`, bundle appears in list                    |
| F4  | Export bundle       | Download `.papia.json`, re-import produces identical data       |
| F5  | Translate source    | Button generates Kriolu draft from English source               |
| F6  | View highlights     | ALUPEC violations and preservation issues highlighted in editor |
| F7  | View issues list    | Sidebar shows all annotations with descriptions                 |
| F8  | Apply suggestion    | Click suggestion, text updates, highlight clears                |
| F9  | Review log recorded | All generate/edit/accept events stored in bundle                |
| F10 | Multiple bundles    | Can switch between 3+ bundles without data loss                 |

### Non-Functional

| ID  | Criterion               | Target                                                     |
| --- | ----------------------- | ---------------------------------------------------------- |
| N1  | Editor responsiveness   | < 100ms input latency for documents up to 10,000 words     |
| N2  | Autosave reliability    | Zero data loss in 100 consecutive edit-close-reopen cycles |
| N3  | Export/import integrity | 100% round-trip fidelity for all schema fields             |
| N4  | Translation latency     | < 10s for 500-word source (excludes LLM variance)          |
| N5  | Offline capability      | Editor works offline after initial load (no translation)   |

---

## Source Documents

This plan was derived from:

- `docs/skrebe/00-mvp/requirements.md` — Non-negotiable constraints
- `docs/skrebe/00-mvp/phase0.md` — Immediate implementation steps
- `docs/skrebe/00-mvp/roadmap.md` — Full spec with phases
- `docs/skrebe/20-architecture/integration-strategy.md` — 4 primitives architecture
- `docs/skrebe/20-architecture/tech-stack.md` — Stack recommendations
- `packages/text-core/src/bundle.ts` — Current schema (to be evolved)
- `packages/skrebe-web/package.json` — Current dependencies

---

## Appendix A: ALUPEC Rules Specification

### Rule Categories (MVP: 30-50 rules)

#### 1. Forbidden Characters (Error)

- No Portuguese-style diacritics: `ç`, `ã`, `õ` → use ALUPEC equivalents
- No accents on wrong vowels: `é`, `ó` only where ALUPEC specifies
- No double consonants except `rr`, `ss` where standard

#### 2. Digraph Consistency (Error)

| Correct | Incorrect      | Example         |
| ------- | -------------- | --------------- |
| `dj`    | `j` (for /dʒ/) | djuda (help)    |
| `nh`    | `n` (for /ɲ/)  | nha (my)        |
| `lh`    | `li`, `ly`     | trabálhu (work) |
| `tx`    | `ch`, `tch`    | txiga (arrive)  |

#### 3. Function Word Consistency (Warning)

| Preferred | Alternatives | Usage                |
| --------- | ------------ | -------------------- |
| `e`       | `i`          | "and" conjunction    |
| `pa`      | `pra`, `p'`  | "for/to" preposition |
| `na`      | `n'`         | "in the"             |
| `ku`      | `k'`, `co`   | "with"               |
| `di`      | `d'`         | "of"                 |

#### 4. TMA Markers (Error if inconsistent within document)

| Marker     | Function              | Example                         |
| ---------- | --------------------- | ------------------------------- |
| `ta`       | Progressive/Habitual  | N ta kume (I am eating / I eat) |
| `sta`      | Progressive (variant) | N sta kume                      |
| `sa`       | Progressive (Brava)   | N sa kume                       |
| `ba`       | Past                  | N ba kume (I ate)               |
| `al` / `a` | Future                | N al kume (I will eat)          |

**Rule:** Flag if document mixes `ta`/`sta`/`sa` inconsistently.

#### 5. Negation (Error)

| Pattern          | Example      | Notes             |
| ---------------- | ------------ | ----------------- |
| `ka` before verb | N ka ta kume | Standard negation |
| `nun` / `nunka`  | Nun ka ten   | "never"           |

**Rule:** Flag `não`, `nao`, `n'` as Portuguese interference.

#### 6. Pronoun Forms (Warning for inconsistency)

| Person | Subject       | Object      | Possessive |
| ------ | ------------- | ----------- | ---------- |
| 1sg    | `N` / `mi`    | `-m` / `mi` | `nha`      |
| 2sg    | `bo` / `bu`   | `-u` / `bo` | `bo`       |
| 3sg    | `el` / `e`    | `-l` / `el` | `sel`      |
| 1pl    | `nos` / `nu`  | `nos`       | `nos`      |
| 2pl    | `nhos` / `bo` | `nhos`      | `nhos`     |
| 3pl    | `es`          | `es`        | `ses`      |

**Rule:** Flag mixing `bo`/`bu` or `nos`/`nu` within same document.

#### 7. Common Calques (Warning)

| English     | Wrong (Calque) | Correct               |
| ----------- | -------------- | --------------------- |
| "I have to" | `N ten ki`     | `N misti` (preferred) |
| "because"   | `porkê`        | `pamodi` / `pabia`    |
| "but"       | `mas`          | `ma`                  |

### Priority Levels

| Level     | Meaning          | UI               |
| --------- | ---------------- | ---------------- |
| `error`   | Blocks approval  | Red underline    |
| `warning` | Flags for review | Yellow underline |
| `info`    | Suggestion only  | Blue dot         |

### Autofix Candidates

These rules support one-click autofix:

- Forbidden characters → ALUPEC equivalent
- `não` → `ka` (with word reordering)
- `mas` → `ma`
- Digraph corrections (`ch` → `tx`)

---

## Appendix B: Glossary Schema & Enforcement

### Schema

```typescript
interface GlossaryEntry {
  id: string; // unique identifier
  source: string; // English term (case-insensitive match)
  targets: string[]; // Kriolu options, first = preferred
  policy: "must" | "should" | "avoid";
  context?: string; // when to apply (e.g., "legal", "medical")
  notes?: string; // explanation for translators
}

interface Glossary {
  version: string; // e.g., "1.0.0"
  entries: GlossaryEntry[];
}
```

### Policy Enforcement Logic

| Policy   | Trigger                                                    | Severity  | Message                                       |
| -------- | ---------------------------------------------------------- | --------- | --------------------------------------------- |
| `must`   | Source appears, none of `targets` in output                | `error`   | "Must translate '{source}' as '{targets[0]}'" |
| `should` | Source appears, `targets[0]` not used but `targets[1+]` is | `warning` | "Prefer '{targets[0]}' over '{found}'"        |
| `avoid`  | Any `targets` appears in output                            | `error`   | "Avoid '{found}', use alternative"            |

### Match Priority

1. **Exact match** (case-sensitive)
2. **Case-insensitive match**
3. **Word boundary match** (don't match "the" inside "there")

### Example Entries

```json
{
  "entries": [
    {
      "id": "g001",
      "source": "community",
      "targets": ["kumunidadi", "komunidadi"],
      "policy": "must",
      "notes": "Use kumunidadi for Brava dialect"
    },
    {
      "id": "g002",
      "source": "because",
      "targets": ["pamodi", "pabia"],
      "policy": "should",
      "notes": "pamodi is more common in Brava"
    },
    {
      "id": "g003",
      "source": "",
      "targets": ["porkê"],
      "policy": "avoid",
      "notes": "Portuguese interference, use pamodi/pabia"
    }
  ]
}
```

---

## Appendix C: Initial Word List Source

### Sources for MVP Word List (200 terms)

#### 1. Peace Corps English-Kriolu Dictionary

- Extract high-frequency terms (top 200 by usage)
- Focus on: greetings, common verbs, question words, numbers, time expressions
- PDF available at: `30-research/kriolu-resources.md`

#### 2. APiCS Brava Grammar Examples

- Function words (articles, prepositions, conjunctions)
- TMA markers with Brava-specific forms
- Pronoun paradigms

#### 3. Common Calque Traps

- English words that look like Portuguese cognates but differ in Kriolu
- False friends: "actually" ≠ "atualmente"

### File Location

```
packages/text-core/data/
  glossary-seed.json      # Initial 200 terms
  alupec-rules.json       # Rule definitions
```

### Word List Categories

| Category                                    | Count | Priority |
| ------------------------------------------- | ----- | -------- |
| Function words (prepositions, conjunctions) | 30    | High     |
| TMA markers                                 | 10    | High     |
| Pronouns                                    | 20    | High     |
| Common verbs                                | 50    | Medium   |
| Common nouns                                | 50    | Medium   |
| Calque traps                                | 20    | High     |
| Numbers/time                                | 20    | Low      |

---

## Appendix D: Segmentation Algorithm

### MVP Strategy: Paragraph-Based

#### Segmentation Rules

1. **Split on double newlines** (`\n\n`)
2. **Preserve Markdown block boundaries:**
   - Don't split inside code blocks (```)
   - Don't split inside blockquotes (>)
   - Don't split inside lists (keep list items together)
3. **Heading starts new segment**

#### Stable ID Generation

```typescript
function generateSegmentId(
  bundleId: string,
  index: number,
  text: string
): string {
  const prefix = text.slice(0, 20).replace(/\s+/g, "_");
  const hash = sha256(`${bundleId}:${index}:${prefix}`).slice(0, 8);
  return `seg_${hash}`;
}
```

**Properties:**

- Deterministic (same input → same ID)
- Survives minor text edits (first 20 chars usually stable)
- Re-segment on structural edit (paragraph merge/split creates new IDs)

#### Alignment Strategy (MVP)

| Source       | Target             | Alignment                              |
| ------------ | ------------------ | -------------------------------------- |
| Paragraph N  | Paragraph N        | 1:1 by index                           |
| N paragraphs | M paragraphs (M≠N) | Best-effort by index, extras unaligned |

**Future:** Use sentence embeddings for better alignment.

---

## Appendix E: Markdown Safety Library

### Decision for MVP

**Use `@lezer/markdown` (CodeMirror's parser) for AST-aware editing + ranges + safe inline edits.**

### Why @lezer/markdown for MVP

| Reason                                   | Benefit                                     |
| ---------------------------------------- | ------------------------------------------- |
| **Already integrated** with CodeMirror 6 | Same coordinate system for positions/ranges |
| **Highlights/suggestions simpler**       | Work directly with editor's parse tree      |
| **No AST drift**                         | Avoids "two ASTs out of sync" problems      |

### When to Add unified/remark (Later)

Add **unified/remark** only if you need:

- Canonical formatting/pretty-printing or normalization
- Markdown-to-HTML processing with plugins
- Link/reference rewriting, heading ID generation, TOC generation
- Stronger "document pipeline" transformations outside the editor

### Simple Rule

| Context                                                      | Library           |
| ------------------------------------------------------------ | ----------------- |
| **Editor-time** (positions, decorations, safe edits)         | `@lezer/markdown` |
| **Build/export-time** (optional, if plugin ecosystem needed) | `unified/remark`  |

### Safe Edit Pattern with @lezer/markdown

```typescript
import { syntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";

function applySuggestion(
  state: EditorState,
  from: number,
  to: number,
  replacement: string
) {
  // Use CodeMirror's transaction system for safe edits
  // The syntax tree stays in sync automatically
  return state.update({
    changes: { from, to, insert: replacement },
  });
}

function findTextNodes(state: EditorState) {
  const tree = syntaxTree(state);
  // Walk tree using @lezer/markdown node types
  // Positions match editor positions exactly
}
```

### Integrity Tests

Every transform must pass:

1. **Structure preservation:** Links, images, code blocks unchanged
2. **Position consistency:** Editor cursor/selection stays valid
3. **Undo safety:** All changes are undoable via CodeMirror history

---

## Appendix F: text-core Internal Structure

### Package Organization

```
packages/text-core/
├── src/
│   ├── bundle/                 # DocumentBundle schema
│   │   ├── index.ts           # Re-exports
│   │   ├── types.ts           # DocumentBundle, Segment, Version, etc.
│   │   ├── constants.ts       # BUNDLE_VERSION
│   │   └── migrate.ts         # v0.1 → v0.2 migration
│   │
│   ├── alupec/                # ALUPEC lint rules
│   │   ├── index.ts           # Re-exports
│   │   ├── types.ts           # Rule, RuleResult interfaces
│   │   ├── linter.ts          # Main linter class
│   │   ├── autofix.ts         # Autofix implementations
│   │   └── rules/             # Individual rule files
│   │       ├── forbidden-chars.ts
│   │       ├── digraphs.ts
│   │       ├── tma-consistency.ts
│   │       └── ...
│   │
│   ├── qc/                    # Quality checks
│   │   ├── index.ts           # Re-exports
│   │   ├── types.ts           # Check, CheckResult interfaces
│   │   ├── pipeline.ts        # CheckPipeline orchestrator
│   │   ├── preservation.ts    # Numbers, URLs, emails
│   │   └── glossary.ts        # Must/should/avoid enforcement
│   │
│   ├── suggest/               # Suggestion contracts
│   │   ├── index.ts           # Re-exports
│   │   └── types.ts           # Candidate, SuggestOptions interfaces
│   │
│   ├── data/                  # Static data files
│   │   ├── glossary-seed.json
│   │   └── alupec-rules.json
│   │
│   └── index.ts               # Main entry point
│
├── package.json
└── tsconfig.json
```

### Export Strategy

```typescript
// packages/text-core/src/index.ts

// Bundle types and utilities
export * from "./bundle";

// ALUPEC linting
export * from "./alupec";

// Quality checks
export * from "./qc";

// Suggestion types
export * from "./suggest";
```

### Future Extraction

When ASR needs ALUPEC lint:

1. Move `src/alupec/` → `packages/alupec/src/`
2. Update imports in `text-core` to use `@papia/alupec`
3. Both `skrebe-web` and `desktop` depend on `@papia/alupec`

**No code changes needed** — just package boundary moves.
