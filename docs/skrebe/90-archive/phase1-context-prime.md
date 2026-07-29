# Phase 1 Context Prime: Trust Guards

Context document consolidating all research and specifications for Phase 1 implementation (ALUPEC linter, glossary enforcement, preservation checks, annotation display).

---

## Executive Summary

**Goal:** Add quality enforcement to the editor via lint-driven highlights and annotations.

**Deliverables:**

1. ALUPEC linter (orthography checks)
2. Glossary enforcement (term consistency)
3. Preservation checks (numbers, URLs, formatting)
4. Annotation display (highlights in CodeMirror)

**Status:** Documentation and specifications complete. Implementation not started.

---

## 1. Existing Documentation Inventory

### Core Specifications

| Document           | Location                               | Content                                                                                                            |
| ------------------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| **Execution Plan** | `docs/skrebe/00-mvp/execution-plan.md` | Task 10 (checks pipeline), Appendix A (ALUPEC rules), Appendix B (glossary schema), Appendix C (word list sources) |
| **Roadmap**        | `docs/skrebe/00-mvp/roadmap.md`        | Phase 1 spec: Checks v0 (ALUPEC lint, glossary, preservation)                                                      |
| **Requirements**   | `docs/skrebe/00-mvp/requirements.md`   | Non-negotiables: ALUPEC consistency (#8), Glossary enforcement (#9)                                                |

### Research & Resources

| Document             | Location                                            | Content                                                                                                    |
| -------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Kriolu Resources** | `docs/skrebe/30-research/kriolu-resources.md`       | ALUPEC grounding, APiCS Brava references, Peace Corps dictionary, FLORES eval                              |
| **ASR Research**     | `docs/papia-asr/30-research/kriolu-asr-research.md` | Deep linguistic analysis: phonology, orthography (ALUPEC vs etymological), TMA markers, dialectal features |
| **Editor Features**  | `docs/skrebe/10-product/editor-features.md`         | Quality overlay vision: heatmap highlighting, orthography linter, glossary enforcement, dialect warnings   |

### Implementation References

| Document              | Location                                           | Content                                                           |
| --------------------- | -------------------------------------------------- | ----------------------------------------------------------------- |
| **Design System**     | `docs/skrebe/10-product/design-system.md`          | Visual tokens for semantic states (success, warning, destructive) |
| **Project Structure** | `docs/skrebe/20-architecture/project-structure.md` | Package organization for `text-core`                              |
| **Annotations Type**  | `packages/text-core/src/annotations.ts`            | Placeholder annotation interface (needs expansion)                |

---

## 2. ALUPEC Rules Specification

_Source: `execution-plan.md` Appendix A_

### Rule Categories (MVP: 30-50 rules)

#### 2.1 Forbidden Characters (Error)

- No Portuguese-style diacritics: `ç`, `ã`, `õ` -> use ALUPEC equivalents
- No accents on wrong vowels: `é`, `ó` only where ALUPEC specifies
- No double consonants except `rr`, `ss` where standard

#### 2.2 Digraph Consistency (Error)

| Correct | Incorrect      | Example         |
| ------- | -------------- | --------------- |
| `dj`    | `j` (for /dʒ/) | djuda (help)    |
| `nh`    | `n` (for /ɲ/)  | nha (my)        |
| `lh`    | `li`, `ly`     | trabálhu (work) |
| `tx`    | `ch`, `tch`    | txiga (arrive)  |

#### 2.3 Function Word Consistency (Warning)

| Preferred | Alternatives | Usage                |
| --------- | ------------ | -------------------- |
| `e`       | `i`          | "and" conjunction    |
| `pa`      | `pra`, `p'`  | "for/to" preposition |
| `na`      | `n'`         | "in the"             |
| `ku`      | `k'`, `co`   | "with"               |
| `di`      | `d'`         | "of"                 |

#### 2.4 TMA Markers (Error if inconsistent)

| Marker     | Function              | Example                 |
| ---------- | --------------------- | ----------------------- |
| `ta`       | Progressive/Habitual  | N ta kume (I am eating) |
| `sta`      | Progressive (variant) | N sta kume              |
| `sa`       | Progressive (Brava)   | N sa kume               |
| `ba`       | Past                  | N ba kume (I ate)       |
| `al` / `a` | Future                | N al kume (I will eat)  |

**Rule:** Flag if document mixes `ta`/`sta`/`sa` inconsistently.

#### 2.5 Negation (Error)

| Pattern          | Example      | Notes             |
| ---------------- | ------------ | ----------------- |
| `ka` before verb | N ka ta kume | Standard negation |
| `nun` / `nunka`  | Nun ka ten   | "never"           |

**Rule:** Flag `não`, `nao`, `n'` as Portuguese interference.

#### 2.6 Common Calques (Warning)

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

- Forbidden characters -> ALUPEC equivalent
- `não` -> `ka` (with word reordering)
- `mas` -> `ma`
- Digraph corrections (`ch` -> `tx`)

---

## 3. Glossary Schema & Enforcement

_Source: `execution-plan.md` Appendix B_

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

---

## 4. Preservation Checks

_Source: `execution-plan.md` Task 10_

### What to Preserve

| Type     | Pattern                    | Example             |
| -------- | -------------------------- | ------------------- |
| Numbers  | `\d+`                      | 123, 45.67          |
| URLs     | `https?://...`             | https://example.com |
| Emails   | `\S+@\S+\.\S+`             | user@example.com    |
| @handles | `@\w+`                     | @username           |
| Dates    | Various formats            | 2025-01-10, Jan 10  |
| IDs      | Alphanumeric with prefixes | ABC-123, #456       |

### Check Logic

1. Extract all preservable tokens from source
2. Verify each token exists in target
3. Flag missing tokens as `error` with "Missing: {token}"

---

## 5. Annotation System

### Current State

The `packages/text-core/src/annotations.ts` file has a placeholder:

```typescript
export interface Annotation {
  id: string;
  type: AnnotationType;
  start: number;
  end: number;
  data?: AnnotationData;
  createdAt: string;
}

export type AnnotationType =
  | "comment"
  | "correction"
  | "highlight"
  | "link"
  | string;
```

### Required Extension (per roadmap spec)

```typescript
// From execution-plan.md - full annotation schema
interface Annotation {
  id: string; // "ann_001"
  type: AnnotationType; // "alupec" | "glossary" | "preservation" | "risk" | "style"
  severity: Severity; // "info" | "warn" | "error"
  range: {
    side: "source" | "target";
    start: number;
    end: number;
  };
  message: string;
  rule_id: string; // e.g., "ALUPEC_DIGRAPH_DJ"
  data?: {
    expected?: string;
    found?: string;
    candidates?: string[]; // Suggestions for autofix
  };
}

type AnnotationType = "alupec" | "glossary" | "preservation" | "risk" | "style";
type Severity = "info" | "warn" | "error";
```

---

## 6. Checks Pipeline Architecture

_Source: `execution-plan.md` Appendix F_

### Package Structure

```
packages/text-core/src/
├── qc/                          # Quality checks
│   ├── index.ts                 # Re-exports
│   ├── types.ts                 # Check, CheckResult interfaces
│   ├── pipeline.ts              # CheckPipeline orchestrator
│   ├── preservation.ts          # Numbers, URLs, emails
│   └── glossary.ts              # Must/should/avoid enforcement
│
├── alupec/                      # ALUPEC lint rules
│   ├── index.ts                 # Re-exports
│   ├── types.ts                 # Rule, RuleResult interfaces
│   ├── linter.ts                # Main linter class
│   ├── autofix.ts               # Autofix implementations
│   └── rules/                   # Individual rule files
│       ├── forbidden-chars.ts
│       ├── digraphs.ts
│       ├── tma-consistency.ts
│       └── ...
│
└── data/                        # Static data files
    ├── glossary-seed.json
    └── alupec-rules.json
```

### Check Interface

```typescript
interface Check {
  id: string;
  name: string;
  run(text: string, context: CheckContext): Annotation[];
}

interface CheckContext {
  source: string;
  target: string;
  glossary?: Glossary;
  houseStyle?: HouseStyle;
}

class CheckPipeline {
  checks: Check[] = [];

  register(check: Check): void;
  run(context: CheckContext): Annotation[];
}
```

---

## 7. CodeMirror Integration

### Highlight Implementation

CodeMirror 6 uses **Decorations** for visual markup:

```typescript
import { Decoration, DecorationSet, EditorView } from '@codemirror/view';
import { StateField, StateEffect } from '@codemirror/state';

// Define decoration marks
const errorMark = Decoration.mark({ class: 'cm-lint-error' });
const warningMark = Decoration.mark({ class: 'cm-lint-warning' });
const infoMark = Decoration.mark({ class: 'cm-lint-info' });

// CSS classes (add to globals.css)
.cm-lint-error {
  text-decoration: underline wavy var(--destructive);
  background: oklch(0.577 0.245 27 / 0.1);
}
.cm-lint-warning {
  text-decoration: underline wavy var(--warning);
  background: oklch(0.679 0.181 68 / 0.1);
}
.cm-lint-info {
  border-bottom: 2px dotted var(--primary);
}
```

### Tooltip/Popover for Annotations

Use `@codemirror/view` hoverTooltip:

```typescript
import { hoverTooltip } from "@codemirror/view";

const annotationTooltip = hoverTooltip((view, pos, side) => {
  // Find annotation at position
  // Return tooltip content with message + suggestions
});
```

---

## 8. Research Gaps

### Needed Before Implementation

| Gap                        | Action Required                                                | Priority |
| -------------------------- | -------------------------------------------------------------- | -------- |
| **ALUPEC word list**       | Create `data/alupec-wordlist.json` from Peace Corps dictionary | High     |
| **CodeMirror decorations** | Research/prototype decoration API                              | High     |
| **Tooltip component**      | Design annotation popover UI                                   | Medium   |
| **Rule priority**          | Decide which 10-15 rules for MVP                               | Medium   |
| **Test fixtures**          | Create sample texts with known violations                      | Medium   |

### External Resources to Process

| Resource               | URL                                        | Use                       |
| ---------------------- | ------------------------------------------ | ------------------------- |
| Peace Corps Dictionary | PDF in `30-research/` references           | Seed glossary + word list |
| APiCS Brava            | https://apics-online.info/surveys/31       | Dialect preference rules  |
| ALUPEC Wikipedia       | https://en.wikipedia.org/wiki/ALUPEC       | Orthography reference     |
| Omniglot               | https://www.omniglot.com/writing/kriol.php | Quick reference           |

---

## 9. Implementation Order

### Recommended Sequence

1. **Extend Annotation types** (`text-core/src/annotations.ts`)
   - Add severity, rule_id, range with side
   - Define AnnotationType enum

2. **Create Check interface** (`text-core/src/qc/types.ts`)
   - Check interface
   - CheckPipeline class
   - CheckContext type

3. **Implement Preservation check** (`text-core/src/qc/preservation.ts`)
   - Simplest check - good proof of concept
   - Extract numbers/URLs from source
   - Verify presence in target

4. **CodeMirror decorations** (`skrebe-web/src/lib/editor/`)
   - Create decoration extension
   - Wire annotations to decorations
   - Add CSS classes

5. **ALUPEC linter v0** (`text-core/src/alupec/`)
   - Start with 10-15 high-impact rules
   - Forbidden chars, basic digraphs, calques

6. **Issues sidebar** (`skrebe-web/src/components/`)
   - List all annotations
   - Click to navigate to position
   - Show message + suggestions

---

## 10. Acceptance Criteria

_Source: `execution-plan.md` Section 5_

| ID  | Criterion        | Test                                                            |
| --- | ---------------- | --------------------------------------------------------------- |
| F6  | View highlights  | ALUPEC violations and preservation issues highlighted in editor |
| F7  | View issues list | Sidebar shows all annotations with descriptions                 |
| F8  | Apply suggestion | Click suggestion, text updates, highlight clears                |

### Non-Functional

| ID  | Criterion             | Target                                    |
| --- | --------------------- | ----------------------------------------- |
| N1  | Editor responsiveness | < 100ms input latency with checks running |
| N5  | Offline capability    | All checks run locally (no API calls)     |

---

## 11. Related Documents

| Document                                                  | Purpose                   |
| --------------------------------------------------------- | ------------------------- |
| [execution-plan.md](./execution-plan.md)                  | Full spec with appendices |
| [roadmap.md](./roadmap.md)                                | Phase definitions         |
| [requirements.md](./requirements.md)                      | Non-negotiables           |
| [kriolu-resources.md](../30-research/kriolu-resources.md) | Language references       |
| [design-system.md](../10-product/design-system.md)        | Visual tokens             |
| [editor-features.md](../10-product/editor-features.md)    | Feature vision            |

---

## 12. Quick Reference: Key Files to Create

```
packages/text-core/src/
├── qc/
│   ├── index.ts                 # NEW
│   ├── types.ts                 # NEW
│   ├── pipeline.ts              # NEW
│   ├── preservation.ts          # NEW
│   └── glossary.ts              # NEW (Phase 1b)
├── alupec/
│   ├── index.ts                 # NEW
│   ├── types.ts                 # NEW
│   ├── linter.ts                # NEW
│   └── rules/
│       └── forbidden-chars.ts   # NEW (first rule)
└── data/
    ├── alupec-wordlist.json     # NEW
    └── glossary-seed.json       # NEW

packages/skrebe-web/src/
├── lib/editor/
│   └── lint-decorations.ts      # NEW
└── components/
    └── IssuesSidebar.tsx        # NEW
```
