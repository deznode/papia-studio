# Data Model: Trust Guards

Type definitions for annotations, quality checks, and ALUPEC linting.

## Entity Relationship

```
┌─────────────────┐         ┌─────────────────┐
│   CheckContext  │────────▶│     Check       │
│  (source/target)│         │  (id, run())    │
└─────────────────┘         └────────┬────────┘
                                     │ produces
                                     ▼
                            ┌─────────────────┐
                            │   Annotation    │
                            │ (range, message)│
                            └─────────────────┘
                                     ▲
┌─────────────────┐                  │ produces
│   ALUPECRule    │──────────────────┘
│ (pattern, fix)  │
└─────────────────┘
```

## Core Types

### Annotation (Extended)

Location: `packages/text-core/src/annotations.ts`

```typescript
/**
 * Severity levels for quality annotations
 */
export type Severity = 'error' | 'warning' | 'info';

/**
 * Types of quality checks that produce annotations
 */
export type AnnotationType =
  | 'alupec'       // ALUPEC orthography violation
  | 'glossary'     // Glossary policy violation
  | 'preservation' // Missing preserved content
  | 'comment'      // User comment (existing)
  | 'correction'   // Suggested correction (existing)
  | 'highlight'    // Manual highlight (existing)
  | 'link';        // External link (existing)

/**
 * Extended annotation data for autofix support
 */
export interface AnnotationData {
  comment?: string;
  suggestion?: string;
  href?: string;
  /** The expected/correct value (for autofix) */
  expected?: string;
  /** The found/incorrect value */
  found?: string;
  /** Alternative suggestions (beyond primary autofix) */
  candidates?: string[];
  [key: string]: unknown;
}

/**
 * Range specification for annotation position
 */
export interface AnnotationRange {
  /** Which text pane the annotation applies to */
  side: 'source' | 'target';
  /** Start character offset (0-indexed) */
  start: number;
  /** End character offset (exclusive) */
  end: number;
}

/**
 * A quality issue identified in the document
 *
 * Annotations are ephemeral - regenerated on document load, not persisted.
 * They represent linting results, not user-created content.
 */
export interface Annotation {
  /** Unique identifier (nanoid) */
  id: string;
  /** Category of the annotation */
  type: AnnotationType;
  /** Severity level for visual styling and filtering */
  severity: Severity;
  /** Position in the document */
  range: AnnotationRange;
  /** Human-readable explanation */
  message: string;
  /** Rule identifier for tracing (e.g., "ALUPEC_DIGRAPH_DJ") */
  rule_id: string;
  /** Additional data for autofix and display */
  data?: AnnotationData;
  /** ISO 8601 timestamp when annotation was created */
  createdAt: string;
}
```

### Check Interface

Location: `packages/text-core/src/qc/types.ts`

```typescript
import type { Annotation, Severity } from '../annotations';
import type { GlossaryEntry } from '../glossary';

/**
 * Context provided to quality checks
 */
export interface CheckContext {
  /** Source text (typically English) */
  source: string;
  /** Target text (Kriolu) being validated */
  target: string;
  /** Optional glossary for terminology enforcement */
  glossary?: GlossaryEntry[];
}

/**
 * A quality check that validates text and produces annotations
 */
export interface Check {
  /** Unique identifier for this check */
  id: string;
  /** Human-readable name */
  name: string;
  /** Run the check and return any issues found */
  run(context: CheckContext): Annotation[];
}

/**
 * Result summary from running multiple checks
 */
export interface CheckSummary {
  /** Total annotations produced */
  total: number;
  /** Count by severity */
  errors: number;
  warnings: number;
  info: number;
  /** All annotations sorted by position */
  annotations: Annotation[];
}
```

### CheckPipeline

Location: `packages/text-core/src/qc/pipeline.ts`

```typescript
import type { Check, CheckContext, CheckSummary } from './types';
import type { Annotation, Severity } from '../annotations';

/**
 * Orchestrates multiple quality checks
 *
 * Handles running checks, aggregating results, and resolving
 * overlapping annotations (highest severity wins).
 */
export class CheckPipeline {
  private checks: Check[] = [];

  /**
   * Register a check to run
   */
  register(check: Check): void {
    this.checks.push(check);
  }

  /**
   * Run all registered checks and aggregate results
   */
  run(context: CheckContext): CheckSummary {
    const allAnnotations: Annotation[] = [];

    for (const check of this.checks) {
      const results = check.run(context);
      allAnnotations.push(...results);
    }

    // Resolve overlapping annotations
    const resolved = this.resolveOverlaps(allAnnotations);

    // Sort by position
    resolved.sort((a, b) => a.range.start - b.range.start);

    return {
      total: resolved.length,
      errors: resolved.filter(a => a.severity === 'error').length,
      warnings: resolved.filter(a => a.severity === 'warning').length,
      info: resolved.filter(a => a.severity === 'info').length,
      annotations: resolved,
    };
  }

  /**
   * When annotations overlap, keep the highest severity
   */
  private resolveOverlaps(annotations: Annotation[]): Annotation[] {
    // Implementation: for overlapping ranges, merge and use highest severity
    // Simplified: return all for MVP, can optimize later
    return annotations;
  }
}
```

### ALUPEC Rule Interface

Location: `packages/text-core/src/alupec/types.ts`

```typescript
import type { Severity } from '../annotations';

/**
 * Categories of ALUPEC rules
 */
export type RuleCategory =
  | 'forbidden-char'  // Disallowed characters (ç, ã, õ)
  | 'digraph'         // Digraph consistency (dj, nh, lh, tx)
  | 'calque'          // Portuguese/English calques
  | 'tma'             // Tense-mood-aspect markers
  | 'negation';       // Negation patterns

/**
 * Result from checking a single rule
 */
export interface RuleMatch {
  /** Start character offset */
  start: number;
  /** End character offset */
  end: number;
  /** The matched text */
  found: string;
  /** Suggested replacement (if autofix available) */
  expected?: string;
}

/**
 * An ALUPEC orthography rule
 */
export interface ALUPECRule {
  /** Unique rule identifier (e.g., "ALUPEC_DIGRAPH_DJ") */
  id: string;
  /** Human-readable rule name */
  name: string;
  /** Rule category for grouping */
  category: RuleCategory;
  /** Severity of violations */
  severity: Severity;
  /** Explanation shown in tooltip */
  message: string;
  /** Pattern to match (executed against target text) */
  pattern: RegExp;
  /** Optional autofix definition */
  autofix?: {
    /** Pattern to search (can differ from detection pattern) */
    search: RegExp;
    /** Replacement string (supports $1, $2, etc.) */
    replace: string;
  };
}

/**
 * Result from running a rule against text
 */
export interface RuleResult {
  /** The rule that produced this result */
  rule: ALUPECRule;
  /** All matches found */
  matches: RuleMatch[];
}
```

### Linter Class

Location: `packages/text-core/src/alupec/linter.ts`

```typescript
import { nanoid } from 'nanoid';
import type { ALUPECRule, RuleResult, RuleMatch } from './types';
import type { Annotation } from '../annotations';

/**
 * ALUPEC orthography linter
 *
 * Validates Kriolu text against ALUPEC rules and produces annotations.
 */
export class ALUPECLinter {
  private rules: ALUPECRule[] = [];

  /**
   * Register a rule
   */
  register(rule: ALUPECRule): void {
    this.rules.push(rule);
  }

  /**
   * Register multiple rules
   */
  registerAll(rules: ALUPECRule[]): void {
    this.rules.push(...rules);
  }

  /**
   * Run all rules against text
   */
  lint(text: string): Annotation[] {
    const annotations: Annotation[] = [];

    for (const rule of this.rules) {
      const results = this.runRule(rule, text);
      for (const match of results.matches) {
        annotations.push({
          id: nanoid(),
          type: 'alupec',
          severity: rule.severity,
          range: {
            side: 'target',
            start: match.start,
            end: match.end,
          },
          message: rule.message,
          rule_id: rule.id,
          data: {
            found: match.found,
            expected: match.expected,
          },
          createdAt: new Date().toISOString(),
        });
      }
    }

    return annotations;
  }

  /**
   * Apply autofix for a specific annotation
   */
  applyFix(text: string, annotation: Annotation): string {
    const rule = this.rules.find(r => r.id === annotation.rule_id);
    if (!rule?.autofix || !annotation.data?.expected) {
      return text;
    }

    const before = text.slice(0, annotation.range.start);
    const after = text.slice(annotation.range.end);
    return before + annotation.data.expected + after;
  }

  /**
   * Run a single rule against text
   */
  private runRule(rule: ALUPECRule, text: string): RuleResult {
    const matches: RuleMatch[] = [];
    let match;

    // Reset regex state
    const pattern = new RegExp(rule.pattern.source, rule.pattern.flags);

    while ((match = pattern.exec(text)) !== null) {
      const ruleMatch: RuleMatch = {
        start: match.index,
        end: match.index + match[0].length,
        found: match[0],
      };

      // Calculate expected value if autofix is available
      if (rule.autofix) {
        ruleMatch.expected = match[0].replace(
          rule.autofix.search,
          rule.autofix.replace
        );
      }

      matches.push(ruleMatch);
    }

    return { rule, matches };
  }
}
```

## Glossary Types (Existing)

Location: `packages/text-core/src/glossary.ts`

```typescript
/**
 * Glossary entry for terminology enforcement
 * (Already defined in text-core)
 */
export interface GlossaryEntry {
  /** Unique identifier */
  id: string;
  /** Source term (English) - case-insensitive match */
  source: string;
  /** Target translations (Kriolu), first is preferred */
  targets: string[];
  /** Enforcement policy */
  policy: 'must' | 'should' | 'avoid';
  /** Optional context (e.g., "legal", "medical") */
  context?: string;
  /** Notes for translators */
  notes?: string;
}
```

## State Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        User Types Text                          │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                 onChange → Debounce (300ms)                     │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                requestIdleCallback → Run Pipeline               │
│                                                                 │
│   ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│   │ Preservation │  │   Glossary   │  │    ALUPEC    │         │
│   │    Check     │  │    Check     │  │    Linter    │         │
│   └──────────────┘  └──────────────┘  └──────────────┘         │
│           │                │                 │                  │
│           └────────────────┼─────────────────┘                  │
│                            ▼                                    │
│                    Annotation[]                                 │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│              setAnnotations → StateEffect                       │
└─────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│                DecorationSet → Visual Highlights                │
│                IssuesPanel → Sidebar List                       │
└─────────────────────────────────────────────────────────────────┘
```

## Validation Rules

### Annotation

- `id` must be unique (use nanoid)
- `range.start` must be ≤ `range.end`
- `range.start` and `range.end` must be within text bounds
- `severity` must be one of: `'error'`, `'warning'`, `'info'`
- `type` must be a valid AnnotationType
- `rule_id` should follow pattern: `{TYPE}_{CATEGORY}_{NAME}`

### GlossaryEntry

- `id` must be unique
- `source` must be non-empty
- `targets` must have at least one entry
- `policy` must be one of: `'must'`, `'should'`, `'avoid'`

### ALUPECRule

- `id` must be unique, format: `ALUPEC_{CATEGORY}_{NAME}`
- `pattern` must be a valid RegExp with global flag
- `autofix.search` must match what `pattern` captures
