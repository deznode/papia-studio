# Quickstart: Trust Guards

Developer guide for implementing and extending Trust Guards quality checks.

## Prerequisites

- Node.js 18+
- pnpm 9.0.0+
- Familiarity with CodeMirror 6 concepts

## Getting Started

### 1. Build text-core

Trust Guards types and checks live in the shared `text-core` package:

```bash
cd packages/text-core
pnpm build
```

### 2. Import Types

```typescript
import type {
  Annotation,
  Severity,
  AnnotationType,
  AnnotationRange,
} from "@papia/text-core";

import {
  CheckPipeline,
  PreservationCheck,
  GlossaryCheck,
  ALUPECLinter,
} from "@papia/text-core";
```

## Running Quality Checks

### Basic Usage

```typescript
import {
  CheckPipeline,
  PreservationCheck,
  ALUPECLinter,
} from "@papia/text-core";
import {
  forbiddenCharRules,
  digraphRules,
  calqueRules,
} from "@papia/text-core/alupec";

// Create linter with rules
const linter = new ALUPECLinter();
linter.registerAll([...forbiddenCharRules, ...digraphRules, ...calqueRules]);

// Create pipeline
const pipeline = new CheckPipeline();
pipeline.register(new PreservationCheck());
pipeline.register({
  id: "alupec",
  name: "ALUPEC Linter",
  run: (ctx) => linter.lint(ctx.target),
});

// Run checks
const result = pipeline.run({
  source: "The meeting is at 10:30 AM.",
  target: "Reunião e na 10:30.",
});

console.log(result);
// {
//   total: 1,
//   errors: 0,
//   warnings: 0,
//   info: 1,
//   annotations: [{ message: "Missing number: 10:30 AM", ... }]
// }
```

### With Glossary

```typescript
const glossary = [
  {
    id: "hello",
    source: "hello",
    targets: ["oi", "olá"],
    policy: "must" as const,
  },
];

pipeline.register(new GlossaryCheck());

const result = pipeline.run({
  source: "Hello, welcome to the meeting.",
  target: "Bem-vindo pa reunião.",
  glossary,
});
// Annotation: "Must translate 'hello' as 'oi'"
```

## Phase 1b: Word List and Advanced Rules

Phase 1b added advanced ALUPEC rules powered by a word list extracted from the Peace Corps Dictionary.

### Word List

The ALUPEC word list contains **3653 entries** with:

- Verified Kriolu spellings
- Portuguese/English variants
- Part-of-speech tags
- Dialect information (Badiu/Sotavento)

The word list enables context-aware rules that reduce false positives.

### New Digraph Rules (Phase 1b)

These rules use word list validation to only flag words with known correct forms:

#### `ALUPEC_DIGRAPH_DJ` - j → dj

Flags Portuguese-influenced "j" that should be "dj" for /dʒ/ sound.

Examples:

- `janta` → `djanta` (dinner)
- `jinela` → `djinela` (window)
- `ja` stays `ja` (already - no dj form in word list)

#### `ALUPEC_DIGRAPH_LH` - li/ly → lh

Flags "li" or "ly" patterns that should be "lh" for /ʎ/ sound.

Examples:

- `familia` → `familha` (family)
- `filio` → `filhu` (son)
- `lista` stays `lista` (list - no lh form in word list)

#### `ALUPEC_DIGRAPH_NH` - ni/ny → nh

Flags patterns that should use "nh" for /ɲ/ sound.

### New Function Word Rule (Phase 1b)

#### `ALUPEC_FUNC_I_TO_E` - i → e (conjunction)

Flags standalone "i" used as "and" conjunction (should be "e").

Examples:

- `pai i mae` → `pai e mae` (father and mother)
- `mininu` not flagged (i is inside word)

Uses word boundary heuristics to avoid false positives.

## Adding ALUPEC Rules

### Rule Structure

```typescript
import type { ALUPECRule } from "@papia/text-core/alupec";

const myRule: ALUPECRule = {
  id: "ALUPEC_CALQUE_EXAMPLE",
  name: "Example Calque Rule",
  category: "calque",
  severity: "warning",
  message: "Use 'djuntu' instead of 'junto'",
  pattern: /\bjunto\b/gi,
  autofix: {
    search: /junto/gi,
    replace: "djuntu",
  },
};
```

### Rule Categories

| Category         | Description                          | Severity             |
| ---------------- | ------------------------------------ | -------------------- |
| `forbidden-char` | Disallowed characters (ç, ã, õ)      | `error`              |
| `digraph`        | Digraph consistency (dj, nh, lh, tx) | `error` or `warning` |
| `calque`         | Portuguese/English calques           | `warning`            |
| `function-word`  | Function word corrections            | `warning`            |
| `tma`            | Tense-mood-aspect markers            | `error`              |
| `negation`       | Negation patterns                    | `error`              |

### Registering Rules

```typescript
const linter = new ALUPECLinter();

// Register one rule
linter.register(myRule);

// Register multiple rules
linter.registerAll([rule1, rule2, rule3]);
```

## CodeMirror Integration

### Decoration Extension

```typescript
// packages/skrebe-web/src/lib/editor/lint-decorations.ts
import { StateField, StateEffect } from "@codemirror/state";
import { Decoration, DecorationSet, EditorView } from "@codemirror/view";
import type { Annotation } from "@papia/text-core";

// Effect to update annotations
export const setAnnotations = StateEffect.define<Annotation[]>();

// Decoration marks
const errorMark = Decoration.mark({ class: "cm-lint-error" });
const warningMark = Decoration.mark({ class: "cm-lint-warning" });
const infoMark = Decoration.mark({ class: "cm-lint-info" });

// State field
export const lintField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decorations, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setAnnotations)) {
        const builder = new RangeSetBuilder<Decoration>();
        const sorted = [...effect.value].sort(
          (a, b) => a.range.start - b.range.start
        );
        for (const ann of sorted) {
          const mark =
            ann.severity === "error"
              ? errorMark
              : ann.severity === "warning"
                ? warningMark
                : infoMark;
          builder.add(ann.range.start, ann.range.end, mark);
        }
        return builder.finish();
      }
    }
    return decorations.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});
```

### Applying Annotations

```typescript
// In your editor component
import { setAnnotations, lintField } from '@/lib/editor/lint-decorations';

function Editor({ value, annotations, onChange }) {
  const viewRef = useRef<EditorView | null>(null);

  // Update decorations when annotations change
  useEffect(() => {
    if (viewRef.current && annotations.length > 0) {
      viewRef.current.dispatch({
        effects: setAnnotations.of(annotations),
      });
    }
  }, [annotations]);

  // Include lintField in extensions
  const extensions = useMemo(() => [
    lintField,
    // ... other extensions
  ], []);

  return <CodeMirror ref={viewRef} extensions={extensions} />;
}
```

## React Hook

### useAnnotations

```typescript
// packages/skrebe-web/src/hooks/useAnnotations.ts
import { useState, useEffect, useRef } from "react";
import { CheckPipeline } from "@papia/text-core";
import type { Annotation } from "@papia/text-core";

export function useAnnotations(
  source: string,
  target: string,
  pipeline: CheckPipeline,
  debounceMs = 300
) {
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [isChecking, setIsChecking] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    // Clear previous timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Debounce check
    timeoutRef.current = setTimeout(() => {
      setIsChecking(true);

      // Run in idle callback to avoid blocking
      requestIdleCallback(() => {
        const result = pipeline.run({ source, target });
        setAnnotations(result.annotations);
        setIsChecking(false);
      });
    }, debounceMs);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [source, target, pipeline, debounceMs]);

  return { annotations, isChecking };
}
```

### Usage

```typescript
function EditorPage() {
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const pipeline = useMemo(() => createPipeline(), []);

  const { annotations, isChecking } = useAnnotations(source, target, pipeline);

  return (
    <SplitView
      source={source}
      target={target}
      annotations={annotations}
      onTargetChange={setTarget}
    />
  );
}
```

## CSS Styling

Add to `globals.css`:

```css
/* Lint decoration styles */
.cm-lint-error {
  text-decoration: underline wavy var(--destructive);
  background: oklch(0.577 0.245 27 / 0.05);
}

.cm-lint-warning {
  text-decoration: underline wavy var(--warning);
  background: oklch(0.679 0.181 68 / 0.05);
}

.cm-lint-info {
  border-bottom: 2px dotted var(--primary);
}

/* Tooltip styles */
.annotation-tooltip {
  background: var(--background);
  border: 1px solid var(--border);
  border-radius: 6px;
  padding: 8px 12px;
  max-width: 280px;
  box-shadow: 0 2px 8px oklch(0 0 0 / 0.1);
}

.annotation-tooltip-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.annotation-tooltip-message {
  font-size: 14px;
  color: var(--foreground);
}

.annotation-tooltip-fix {
  margin-top: 8px;
  color: var(--primary);
  font-size: 13px;
  cursor: pointer;
}

.annotation-tooltip-fix:hover {
  text-decoration: underline;
}
```

## Testing

### Manual Testing Scenarios

1. **ALUPEC violations**: Type "txiga" (correct) vs "chiga" (error)
2. **Warnings**: Type "mas" (warning, prefer "ma")
3. **Preservation**: Add "10:30" in source, omit in target
4. **Glossary**: Configure "hello" → "oi" (must), type alternative

### Debug Mode

```typescript
// Enable verbose logging
const pipeline = new CheckPipeline({ debug: true });
```

## Extending

### Custom Check

```typescript
import type { Check, CheckContext } from "@papia/text-core";
import type { Annotation } from "@papia/text-core";
import { nanoid } from "nanoid";

const myCustomCheck: Check = {
  id: "custom-check",
  name: "My Custom Check",
  run(ctx: CheckContext): Annotation[] {
    const annotations: Annotation[] = [];

    // Your validation logic here
    if (ctx.target.includes("TODO")) {
      annotations.push({
        id: nanoid(),
        type: "comment",
        severity: "info",
        range: {
          side: "target",
          start: ctx.target.indexOf("TODO"),
          end: ctx.target.indexOf("TODO") + 4,
        },
        message: "Unfinished translation marker",
        rule_id: "CUSTOM_TODO",
        createdAt: new Date().toISOString(),
      });
    }

    return annotations;
  },
};

pipeline.register(myCustomCheck);
```

## Troubleshooting

### Annotations not appearing

1. Check that `lintField` is included in CodeMirror extensions
2. Verify `setAnnotations` effect is being dispatched
3. Ensure annotation ranges are within text bounds

### Performance issues

1. Increase debounce time (default 300ms)
2. Check rule patterns for catastrophic backtracking
3. Consider running checks in Web Worker for large documents

### Autofix not working

1. Verify rule has `autofix` defined
2. Check that `expected` is set in annotation data
3. Ensure range.start/end are accurate

## Keyboard Shortcuts

| Action              | Shortcut           | Description                      |
| ------------------- | ------------------ | -------------------------------- |
| Check my Kriolu     | `Cmd/Ctrl+Shift+K` | Run quality checks on demand     |
| Apply Fix           | `Cmd/Ctrl+.`       | Apply autofix at cursor position |
| Next Issue          | `F8`               | Navigate to next issue           |
| Previous Issue      | `Shift+F8`         | Navigate to previous issue       |
| Toggle Issues Panel | `Cmd/Ctrl+Shift+M` | Show/hide the issues sidebar     |
