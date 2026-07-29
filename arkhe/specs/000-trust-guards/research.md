# Research: Trust Guards

Research findings for CodeMirror decorations, ALUPEC orthography rules, and quality check patterns.

## 1. CodeMirror 6 Decorations

### Decision: Use StateField + DecorationSet

**Rationale:** CodeMirror 6 uses a functional state model where decorations are computed from state fields. The `StateField` approach allows decorations to be recalculated when annotations change without blocking the editor.

### Implementation Pattern

```typescript
import { StateField, StateEffect } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView } from "@codemirror/view";

// Effect to update annotations
const setAnnotations = StateEffect.define<Annotation[]>();

// Decoration marks by severity
const errorMark = Decoration.mark({ class: "cm-lint-error" });
const warningMark = Decoration.mark({ class: "cm-lint-warning" });
const infoMark = Decoration.mark({ class: "cm-lint-info" });

// State field tracking decorations
const annotationField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setAnnotations)) {
        const builder = new RangeSetBuilder<Decoration>();
        for (const ann of effect.value.sort((a, b) => a.start - b.start)) {
          const mark =
            ann.severity === "error"
              ? errorMark
              : ann.severity === "warning"
                ? warningMark
                : infoMark;
          builder.add(ann.start, ann.end, mark);
        }
        return builder.finish();
      }
    }
    return decorations.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});
```

### Alternatives Considered

1. **Direct DOM manipulation** — Rejected: breaks CodeMirror's state model
2. **Built-in lint extension** — Rejected: designed for diagnostics with gutter markers, not inline highlights
3. **Plugin with decorations** — Considered: works but StateField is more idiomatic for CM6

### References

- [CodeMirror 6 Decorations](https://codemirror.net/docs/ref/#view.Decoration)
- [StateField API](https://codemirror.net/docs/ref/#state.StateField)

---

## 2. Hover Tooltips

### Decision: Use hoverTooltip Extension

**Rationale:** CodeMirror 6 provides `hoverTooltip` for position-aware tooltips. It handles hover events, positioning, and dismissal automatically.

### Implementation Pattern

```typescript
import { hoverTooltip, Tooltip } from "@codemirror/view";

const annotationTooltip = hoverTooltip((view, pos) => {
  // Find annotation at position
  const annotations = view.state.field(annotationField);
  let found: Annotation | null = null;
  annotations.between(pos, pos, (from, to, value) => {
    // Match decoration to annotation by position
    found = findAnnotationAt(pos);
  });

  if (!found) return null;

  return {
    pos: found.start,
    end: found.end,
    above: true,
    create(view) {
      const dom = document.createElement("div");
      dom.className = "annotation-tooltip";
      // Render tooltip content
      return { dom };
    },
  };
});
```

### Alternatives Considered

1. **React portals** — Rejected: requires manual positioning, doesn't integrate with CM selection
2. **Floating UI library** — Rejected: adds dependency, CM's hoverTooltip is sufficient

---

## 3. ALUPEC Orthography Rules

### Source Documentation

- **Phase 1 Context Prime**: `docs/skrebe/90-archive/phase1-context-prime.md` (Section 2)
- **Wikipedia ALUPEC**: Standard orthographic reference
- **Peace Corps Dictionary**: Practical usage examples

### Priority Rules for MVP (10-15 rules)

#### Category 1: Forbidden Characters (Error)

| Rule ID               | Pattern | Message                                  | Autofix    |
| --------------------- | ------- | ---------------------------------------- | ---------- |
| `ALUPEC_CHAR_CEDILLA` | `ç`     | "Use 's' instead of 'ç' in ALUPEC"       | `ç` → `s`  |
| `ALUPEC_CHAR_TILDE_A` | `ã`     | "Use 'an' or 'ã' only in approved words" | contextual |
| `ALUPEC_CHAR_TILDE_O` | `õ`     | "Use 'on' instead of 'õ' in ALUPEC"      | `õ` → `on` |

#### Category 2: Digraph Consistency (Error)

| Rule ID             | Wrong          | Correct | Example            |
| ------------------- | -------------- | ------- | ------------------ |
| `ALUPEC_DIGRAPH_DJ` | `j` (for /dʒ/) | `dj`    | juda → djuda       |
| `ALUPEC_DIGRAPH_NH` | `n` (for /ɲ/)  | `nh`    | nha (correct)      |
| `ALUPEC_DIGRAPH_LH` | `li`, `ly`     | `lh`    | trabalho (correct) |
| `ALUPEC_DIGRAPH_TX` | `ch`, `tch`    | `tx`    | chiga → txiga      |

**Implementation note:** Digraph rules require word-boundary matching to avoid false positives.

#### Category 3: Common Calques (Warning)

| Rule ID               | Found             | Preferred         | Context           |
| --------------------- | ----------------- | ----------------- | ----------------- |
| `ALUPEC_CALQUE_MAS`   | `mas`             | `ma`              | "but" conjunction |
| `ALUPEC_CALQUE_PORKE` | `porkê`, `porque` | `pamodi`, `pabia` | "because"         |
| `ALUPEC_CALQUE_NAO`   | `não`, `nao`      | `ka`              | negation marker   |

#### Category 4: Function Words (Warning)

_Source: `phase1-context-prime.md` Section 2.3_

| Rule ID                    | Found       | Preferred | Usage                |
| -------------------------- | ----------- | --------- | -------------------- |
| `ALUPEC_FUNC_I`            | `i`         | `e`       | "and" conjunction    |
| `ALUPEC_FUNC_PRA`          | `pra`, `p'` | `pa`      | "for/to" preposition |
| `ALUPEC_FUNC_N_APOSTROPHE` | `n'`        | `na`      | "in the"             |
| `ALUPEC_FUNC_K_APOSTROPHE` | `k'`, `co`  | `ku`      | "with"               |
| `ALUPEC_FUNC_D_APOSTROPHE` | `d'`        | `di`      | "of"                 |

**Implementation note:** These rules flag Portuguese-influenced contractions and alternative spellings. Word-boundary matching required.

### Rule Data Structure

```typescript
interface ALUPECRule {
  id: string;
  category: "forbidden-char" | "digraph" | "calque" | "function-word" | "tma";
  severity: "error" | "warning";
  pattern: RegExp;
  message: string;
  autofix?: {
    search: string | RegExp;
    replace: string;
  };
}
```

### Alternatives Considered

1. **Word list lookup** — Rejected for MVP: requires comprehensive dictionary, pattern-based is faster
2. **ML-based suggestions** — Rejected: out of scope, adds complexity
3. **Phonological rules** — Rejected: too complex, save for future iteration

---

## 4. Preservation Checks

### Decision: Regex Extraction + Set Comparison

**Rationale:** Simple pattern matching for numbers, URLs, and emails. Compare extracted sets from source and target.

### Patterns

```typescript
const PATTERNS = {
  number: /\b\d+(?:[.,]\d+)*\b/g,
  url: /https?:\/\/[^\s)]+/g,
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  handle: /@\w+/g,
  date: /\d{4}-\d{2}-\d{2}|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\b/gi,
  id: /\b[A-Z]+-\d+\b|#\d+/g,
};
```

### Check Logic

```typescript
function checkPreservation(source: string, target: string): Annotation[] {
  const annotations: Annotation[] = [];

  for (const [type, pattern] of Object.entries(PATTERNS)) {
    const sourceMatches = new Set(source.match(pattern) ?? []);
    const targetMatches = new Set(target.match(pattern) ?? []);

    for (const match of sourceMatches) {
      if (!targetMatches.has(match)) {
        annotations.push({
          type: "preservation",
          severity: "info",
          message: `Missing ${type}: ${match}`,
          // Position: end of target text (can't determine exact location)
          start: target.length,
          end: target.length,
        });
      }
    }
  }

  return annotations;
}
```

### Alternatives Considered

1. **AST-based extraction** — Rejected: overkill for simple patterns
2. **Position tracking** — Deferred: would require segment alignment, adds complexity

---

## 5. Glossary Enforcement

### Decision: Word Boundary Matching with Policy Enforcement

**Rationale:** Glossary entries match whole words in source text. Policy determines severity.

### Enforcement Logic

| Policy   | Condition                                      | Severity  |
| -------- | ---------------------------------------------- | --------- |
| `must`   | Source term present, no target term found      | `error`   |
| `should` | Source term present, non-preferred target used | `warning` |
| `avoid`  | Avoided term found in target                   | `error`   |

### Implementation

```typescript
function checkGlossary(
  source: string,
  target: string,
  glossary: GlossaryEntry[]
): Annotation[] {
  const annotations: Annotation[] = [];

  for (const entry of glossary) {
    const sourceRegex = new RegExp(`\\b${escapeRegex(entry.source)}\\b`, "gi");

    if (sourceRegex.test(source)) {
      // Source term is present, check target
      const targetLower = target.toLowerCase();
      const hasPreferred =
        entry.targets[0] &&
        new RegExp(`\\b${escapeRegex(entry.targets[0])}\\b`, "i").test(target);
      const hasAny = entry.targets.some((t) =>
        new RegExp(`\\b${escapeRegex(t)}\\b`, "i").test(target)
      );

      if (entry.policy === "must" && !hasAny) {
        // Error: required translation missing
        annotations.push({
          type: "glossary",
          severity: "error",
          message: `Must translate '${entry.source}' as '${entry.targets[0]}'`,
          rule_id: `GLOSSARY_MUST_${entry.id}`,
          // Position: entire target (can't determine exact location)
          start: 0,
          end: target.length,
        });
      } else if (entry.policy === "should" && hasAny && !hasPreferred) {
        // Warning: non-preferred translation used
        annotations.push({
          type: "glossary",
          severity: "warning",
          message: `Prefer '${entry.targets[0]}' for '${entry.source}'`,
          rule_id: `GLOSSARY_SHOULD_${entry.id}`,
          start: 0,
          end: target.length,
        });
      }
    }

    if (entry.policy === "avoid") {
      // Check if avoided terms appear in target
      for (const avoided of entry.targets) {
        const avoidRegex = new RegExp(`\\b${escapeRegex(avoided)}\\b`, "gi");
        let match;
        while ((match = avoidRegex.exec(target)) !== null) {
          annotations.push({
            type: "glossary",
            severity: "error",
            message: `Avoid '${avoided}', use alternative`,
            rule_id: `GLOSSARY_AVOID_${entry.id}`,
            start: match.index,
            end: match.index + match[0].length,
          });
        }
      }
    }
  }

  return annotations;
}
```

---

## 6. Performance Strategy

### Decision: Debounced Async Checks

**Rationale:** Never block keyboard input. Run checks after typing pauses.

### Implementation

```typescript
function useAnnotations(target: string, source: string) {
  const [annotations, setAnnotations] = useState<Annotation[]>([]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      // Run checks in idle callback to avoid blocking
      requestIdleCallback(() => {
        const results = pipeline.run({ source, target });
        setAnnotations(results);
      });
    }, 300); // 300ms debounce

    return () => clearTimeout(timeout);
  }, [target, source]);

  return annotations;
}
```

### Alternatives Considered

1. **Web Worker** — Deferred: adds complexity, not needed for MVP scale
2. **Incremental checking** — Deferred: would require diff tracking, save for optimization
3. **On-demand only** — Rejected: users expect real-time feedback

---

## Summary of Decisions

| Area         | Decision                             | Rationale                            |
| ------------ | ------------------------------------ | ------------------------------------ |
| Decorations  | StateField + DecorationSet           | Idiomatic CM6, reactive updates      |
| Tooltips     | hoverTooltip extension               | Built-in positioning, CM integration |
| ALUPEC rules | Pattern-based (regex)                | Simple, fast, no dictionary needed   |
| Preservation | Set comparison                       | Simple logic, covers common cases    |
| Glossary     | Word boundary matching               | Avoids false positives               |
| Performance  | 300ms debounce + requestIdleCallback | Never blocks input                   |
