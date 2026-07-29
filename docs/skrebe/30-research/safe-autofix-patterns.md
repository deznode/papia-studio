---
slug: safe-autofix-patterns
title: Safe Autofix Patterns for Code Editors and Linters
aliases: [autofix-safety, text-replacement-safety, linter-autofix]
tags:
  [
    codemirror,
    eslint,
    autofix,
    text-editing,
    linter,
    code-quality,
    transaction-based-editing,
    position-based-replacement,
  ]
researched_at: 2026-02-02T00:00:00.000Z
expires_at: 2026-03-04T00:00:00.000Z
promoted_at: 2026-02-02
sources:
  - url: https://codemirror.net/examples/lint/
    title: CodeMirror 6 Lint Example
  - url: https://eslint.org/docs/latest/extend/custom-rules
    title: ESLint Custom Rules Documentation
  - url: https://github.com/xi-editor/xi-editor/blob/master/docs/docs/crdt.md
    title: Xi Editor CRDT Approach
  - url: https://discuss.codemirror.net/t/document-changes-in-cm6/3284
    title: CodeMirror 6 Document Changes Discussion
---

<!-- AUTO-GENERATED SECTION: Do not edit manually. Use `/research refresh safe-autofix-patterns` to update. -->

# Safe Autofix Patterns for Code Editors and Linters

## Overview

Autofix features in code editors and linters face a critical challenge: **how to apply text replacements without corrupting the document**. The danger lies in using naive string replacement approaches (like regex on matched text) that can inadvertently modify unintended parts of the document.

This research examines battle-tested patterns from CodeMirror 6, ESLint, ProseMirror, and other text editing systems to identify safe autofix strategies, with particular focus on preventing text corruption and handling edge cases like overlapping fixes, multi-byte characters, and concurrent edits.

## Key Concepts

### The Danger of Regex-Based Replacement

**Anti-pattern: Regex on Matched Text**

```typescript
// DANGEROUS - This will replace ALL occurrences of "i" in the word
const annotation = {
  range: { start: 10, end: 15 }, // "parti"
  autofix: { search: /i/gi, replace: "í" },
};

const matchedText = doc.slice(annotation.range.start, annotation.range.end);
const fixed = matchedText.replace(
  annotation.autofix.search,
  annotation.autofix.replace
);
// Problem: If the word is "início", this replaces BOTH i's → "ínícío"
```

**Why It Fails:**

1. **Loss of context**: Once you extract the matched text, you lose information about which specific character needs replacement
2. **Global replacements**: Regex with `g` flag replaces all occurrences, not just the intended one
3. **Character position ambiguity**: In "Kriolu" vs "kriolu", /i/gi can't distinguish between positions
4. **Multi-byte character issues**: Unicode characters can have varying byte lengths

### The Solution: Position-Based Replacement

The core principle used by all modern editors:

**Store the complete corrected text, apply it to exact positions.**

```typescript
// SAFE - Replace the entire range with the corrected text
const annotation = {
  range: { start: 10, end: 15 }, // "parti" at positions 10-15
  autofix: { replacement: "partí" }, // Store the COMPLETE corrected word
};

// Apply using position-based replacement
view.dispatch({
  changes: {
    from: annotation.range.start, // 10
    to: annotation.range.end, // 15
    insert: annotation.autofix.replacement, // "partí"
  },
});
```

## CodeMirror 6 Lint Autofix Patterns

### Action Interface

CodeMirror 6's lint extension uses an `Action` interface for fixes:

```typescript
interface Diagnostic {
  from: number;
  to: number;
  severity: "info" | "warning" | "error";
  message: string;
  actions?: readonly Action[];
}

interface Action {
  name: string;
  apply(view: EditorView, from: number, to: number): void;
}
```

### Example: Regex Linter with Autofix

```typescript
import { syntaxTree } from "@codemirror/language";
import { linter, Diagnostic } from "@codemirror/lint";

const regexpLinter = linter((view) => {
  let diagnostics: Diagnostic[] = [];

  syntaxTree(view.state)
    .cursor()
    .iterate((node) => {
      if (node.name == "RegExp") {
        diagnostics.push({
          from: node.from,
          to: node.to,
          severity: "warning",
          message: "Regular expressions are FORBIDDEN",
          actions: [
            {
              name: "Remove",
              apply(view, from, to) {
                view.dispatch({
                  changes: { from, to }, // Delete by providing no 'insert'
                });
              },
            },
          ],
        });
      }
    });

  return diagnostics;
});
```

### Transaction-Based Changes

CodeMirror 6 uses **transactions** for all document modifications:

```typescript
// Single change
view.dispatch({
  changes: { from: 0, to: 5, insert: "Hello" },
});

// Multiple changes in one transaction
view.dispatch({
  changes: [
    { from: 0, to: 5, insert: "Hello" },
    { from: 10, to: 15, insert: "World" },
  ],
});

// With selection update
view.dispatch({
  changes: { from: cursor, insert: text },
  selection: { anchor: cursor + text.length },
  scrollIntoView: true,
});
```

**Key properties:**

- `from`: Start position (number, 0-indexed)
- `to`: End position (number)
- `insert`: Replacement text (string)
- Positions are in the **original document** (don't adjust for previous changes in the same array)

### Annotations and History

```typescript
view.dispatch({
  changes: [{ from: 0, to: doc.length, insert: newText }],
  annotations: [
    Transaction.remote.of(remote), // Mark as remote change
    Transaction.addToHistory.of(!remote), // Control undo history
  ],
});
```

## ESLint Autofix Architecture

### Fix Object Structure

ESLint uses a simple `{range, text}` structure:

```typescript
interface Fix {
  range: [number, number]; // [start, end] character positions
  text: string; // Replacement text
}
```

### Fixer API

The `fixer` object provides methods that return Fix objects:

```typescript
context.report({
  node,
  message: "Use strict equality",
  fix(fixer) {
    return fixer.replaceText(node, "===");
  },
});

// Available methods:
fixer.insertTextBefore(node, text);
fixer.insertTextAfter(node, text);
fixer.remove(node);
fixer.replaceText(node, text);
fixer.replaceTextRange([start, end], text);
```

### Multi-Fix Application (Generator Pattern)

For applying multiple fixes, ESLint uses generators:

```typescript
context.report({
  node,
  message,
  *fix(fixer) {
    yield fixer.replaceText(node, replacementText);

    // Extend range of the fix to parent
    yield fixer.insertTextBefore(node.parent, "");
    yield fixer.insertTextAfter(node.parent, "");
  },
});
```

### Overlapping Fix Prevention

ESLint has built-in protection against overlapping fixes:

```typescript
// ESLint will throw this warning:
"Circular fixes detected while fixing path/to/file.
It is likely that you have conflicting rules in your configuration."
```

**How it works:**

1. Sort all fixes by range start position
2. Check if any fix's end position overlaps with the next fix's start
3. If overlap detected, abort the fix operation
4. Report the conflict to the user

### Fix Validation

ESLint validates fix ranges:

```typescript
// Invalid range throws error
function validateFix(fix) {
  const [start, end] = fix.range;

  if (start === undefined || end === undefined) {
    throw new Error("Fix range is invalid");
  }

  if (start < 0 || end < start) {
    throw new Error(`Invalid range: [${start}, ${end}]`);
  }
}
```

## Regex-Based Autofix Safety

### When Regex is Dangerous

Regex replacement on extracted text is dangerous when:

1. **Multiple occurrences in matched text**: `/i/g` in "início" replaces both i's
2. **Pattern ambiguity**: `/ca/` in "caçador" - which "ca"?
3. **Global flags**: `/.../gi` loses position specificity
4. **Multi-byte characters**: Unicode normalization issues

### Safe Regex Usage

Regex can be safe when used for **detection only**, not replacement:

```typescript
// GOOD: Use regex to FIND issues
const pattern = /\bi\b/g; // Find standalone "i"
let match;
const annotations = [];

while ((match = pattern.exec(text)) !== null) {
  annotations.push({
    range: { start: match.index, end: match.index + match[0].length },
    message: "Should be 'í' in ALUPEC",
    autofix: { replacement: "í" }, // Store complete replacement
  });
}

// GOOD: Apply using position-based replacement
annotations.forEach((ann) => {
  view.dispatch({
    changes: {
      from: ann.range.start,
      to: ann.range.end,
      insert: ann.autofix.replacement,
    },
  });
});
```

### Scoping Replacement to Position

If you MUST use regex for replacement logic:

```typescript
// Extract the matched text
const matchedText = doc.slice(start, end);

// Apply regex replacement to build the corrected text
const correctedText = matchedText.replace(/pattern/, "replacement");

// BUT: Apply the corrected text using position-based replacement
view.dispatch({
  changes: { from: start, to: end, insert: correctedText },
});
```

**This works because:**

- Regex operates on the isolated matched text
- The corrected text is applied to exact positions
- No ambiguity about where the change occurs

## Translation Editor Fix Patterns

### LanguageTool Architecture

LanguageTool (open-source grammar checker) uses XML-based rules:

```xml
<rule id="EXAMPLE_RULE" name="My example rule">
  <pattern>
    <token>bad</token>
    <token>English</token>
  </pattern>
  <message>Did you mean <suggestion>good English</suggestion>?</message>
</rule>
```

**Fix application:**

- Rules match patterns in text
- Suggestions stored as complete replacement strings
- Applied to matched positions, not via regex on matched text

### Grammarly/LanguageTool Fix Pattern

While internal implementation details aren't public, observable behavior suggests:

```typescript
interface GrammarFix {
  range: { start: number; end: number };
  original: string; // What was matched
  suggestions: string[]; // Complete replacement options
  category: string; // Error type
}

// Apply fix
function applyFix(doc: Text, fix: GrammarFix, chosenSuggestion: string) {
  return doc.replace(fix.range.start, fix.range.end, chosenSuggestion);
}
```

### CAT Tool Terminology Fixes

Computer-Assisted Translation tools handle terminology consistency:

**Pattern:**

1. Maintain glossary: `{ source: "dog", target: "perro" }`
2. Detect terminology in source: Find "dog" at position [10, 13]
3. Check if target uses approved term
4. Suggest fix: Replace [25, 30] with "perro"

**Key insight:** Store the complete target term, apply to exact position.

## Safe Replacement Strategies

### 1. Position-Based Replacement (Preferred)

**Principle:** Use absolute character positions from the original document.

```typescript
interface PositionBasedFix {
  from: number; // Absolute position in document
  to: number; // Absolute position in document
  insert: string; // Complete replacement text
}

function applyFix(view: EditorView, fix: PositionBasedFix) {
  view.dispatch({
    changes: { from: fix.from, to: fix.to, insert: fix.insert },
  });
}
```

**Advantages:**

- No ambiguity about what gets replaced
- Works with multi-byte characters
- Compatible with undo/redo
- Can be batched safely

### 2. Transaction-Based Editing

**Principle:** Apply all changes in a single atomic transaction.

```typescript
function applyAllFixes(view: EditorView, fixes: PositionBasedFix[]) {
  // Sort fixes by position (descending) to maintain position stability
  const sorted = [...fixes].sort((a, b) => b.from - a.from);

  view.dispatch({
    changes: sorted.map((fix) => ({
      from: fix.from,
      to: fix.to,
      insert: fix.insert,
    })),
  });
}
```

**Advantages:**

- Single undo/redo entry
- Atomic operation (all or nothing)
- Automatic position adjustment for multiple changes

### 3. Change Tracking and Position Mapping

When applying fixes sequentially, track position changes:

```typescript
class PositionMapper {
  private changes: Array<{ from: number; to: number; insert: string }> = [];

  map(pos: number): number {
    let mapped = pos;

    for (const change of this.changes) {
      if (pos >= change.to) {
        // Position is after the change
        mapped += change.insert.length - (change.to - change.from);
      } else if (pos > change.from) {
        // Position is inside the changed range
        mapped = change.from + change.insert.length;
      }
    }

    return mapped;
  }

  addChange(from: number, to: number, insert: string) {
    this.changes.push({ from, to, insert });
  }
}
```

### 4. Conflict Detection

Detect overlapping fixes before application:

```typescript
function detectOverlaps(fixes: Array<{ from: number; to: number }>): boolean {
  const sorted = [...fixes].sort((a, b) => a.from - b.from);

  for (let i = 0; i < sorted.length - 1; i++) {
    if (sorted[i].to > sorted[i + 1].from) {
      console.warn(
        `Overlap detected: [${sorted[i].from}, ${sorted[i].to}] and [${sorted[i + 1].from}, ${sorted[i + 1].to}]`
      );
      return true;
    }
  }

  return false;
}

function applyFixesSafely(view: EditorView, fixes: PositionBasedFix[]) {
  if (detectOverlaps(fixes)) {
    throw new Error("Cannot apply overlapping fixes");
  }

  applyAllFixes(view, fixes);
}
```

### 5. Undo Integration

Integrate fixes with editor's undo stack:

```typescript
// CodeMirror 6
view.dispatch({
  changes: fixes.map((fix) => ({
    from: fix.from,
    to: fix.to,
    insert: fix.insert,
  })),
  annotations: Transaction.addToHistory.of(true), // Add to undo history
});

// ProseMirror
const tr = state.tr;
fixes.forEach((fix) => {
  tr.replaceWith(fix.from, fix.to, schema.text(fix.insert));
});
dispatch(tr); // Automatically added to history
```

### 6. Batch Fix Application

Apply multiple fixes efficiently:

```typescript
function batchApplyFixes(view: EditorView, annotations: Annotation[]) {
  // Filter annotations with fixes
  const fixable = annotations.filter((ann) => ann.autofix);

  // Detect conflicts
  if (detectOverlaps(fixable.map((a) => a.range))) {
    return { success: false, error: "Overlapping fixes detected" };
  }

  // Sort in reverse order (end to start) to maintain position stability
  const sorted = [...fixable].sort((a, b) => b.range.start - a.range.start);

  // Build changes array
  const changes = sorted.map((ann) => ({
    from: ann.range.start,
    to: ann.range.end,
    insert: ann.autofix.replacement,
  }));

  // Apply all at once
  view.dispatch({ changes });

  return { success: true, count: changes.length };
}
```

## Trade-offs & Considerations

### Position-Based vs. Pattern-Based

**Position-Based (Recommended):**

- ✅ Precise and unambiguous
- ✅ Works with all character types
- ✅ No false positives
- ❌ Requires annotation storage
- ❌ Positions invalidated when document changes

**Pattern-Based (Regex):**

- ✅ No position tracking needed
- ✅ Can adapt to document changes
- ❌ Risk of wrong replacements
- ❌ Complex edge cases
- ❌ Debugging difficulty

### Single vs. Batch Application

**Single Fix:**

- ✅ Simpler implementation
- ✅ Easier error handling
- ❌ Multiple undo entries
- ❌ Performance cost for many fixes

**Batch Fix:**

- ✅ Single undo entry
- ✅ Better performance
- ❌ All-or-nothing (one bad fix blocks all)
- ❌ Need overlap detection

### When to Use Each Pattern

**Use Position-Based Replacement when:**

- Editing structured text (code, Markdown)
- Fixing linter errors
- Applying grammar corrections
- You have annotation ranges available

**Use Regex Detection + Position Replacement when:**

- Finding patterns to fix
- Initial error detection
- Building annotation ranges
- Validating fixes before application

**Avoid Pure Regex Replacement when:**

- Multiple occurrences possible in match
- Multi-byte characters involved
- Pattern has global flag
- Position matters (it always does!)

## Implementation Guidance

### For ALUPEC Linter (Skrebe)

**Current (Problematic) Pattern:**

```typescript
{
  range: { start: 10, end: 15 },
  autofix: { search: /i/gi, replace: 'í' }
}
```

**Recommended Pattern:**

```typescript
{
  range: { start: 10, end: 15 },
  message: "ALUPEC: 'i' should be 'í'",
  autofix: {
    replacement: 'partí'  // Complete corrected word
  }
}
```

**Application Function:**

```typescript
function applyAlupecFix(view: EditorView, annotation: AlupecAnnotation): void {
  if (!annotation.autofix) return;

  view.dispatch({
    changes: {
      from: annotation.range.start,
      to: annotation.range.end,
      insert: annotation.autofix.replacement,
    },
  });
}
```

**Batch Application:**

```typescript
function applyAllAlupecFixes(
  view: EditorView,
  annotations: AlupecAnnotation[]
): { success: boolean; count: number; errors?: string[] } {
  const fixable = annotations.filter((a) => a.autofix);

  // Detect overlaps
  if (detectOverlaps(fixable.map((a) => a.range))) {
    return {
      success: false,
      count: 0,
      errors: ["Overlapping fixes detected - cannot apply safely"],
    };
  }

  // Sort by position (descending)
  const sorted = [...fixable].sort((a, b) => b.range.start - a.range.start);

  // Build changes
  const changes = sorted.map((ann) => ({
    from: ann.range.start,
    to: ann.range.end,
    insert: ann.autofix.replacement,
  }));

  // Apply transaction
  try {
    view.dispatch({
      changes,
      annotations: Transaction.userEvent.of("alupec.fixAll"),
    });

    return { success: true, count: changes.length };
  } catch (error) {
    return {
      success: false,
      count: 0,
      errors: [error.message],
    };
  }
}
```

### Building the Replacement String

When creating the autofix, compute the complete corrected word:

```typescript
function createAlupecFix(
  text: string,
  start: number,
  end: number,
  rule: AlupecRule
): AlupecAnnotation {
  // Extract the matched word
  const matchedWord = text.slice(start, end);

  // Apply the correction logic to build the complete replacement
  const replacement = rule.correct(matchedWord);

  return {
    range: { start, end },
    message: rule.message,
    severity: "warning",
    autofix: {
      replacement, // Store the COMPLETE corrected word
    },
  };
}

// Example rule
const alupecIRule: AlupecRule = {
  pattern: /\bi\b/g,
  message: "ALUPEC: Use 'í' instead of 'i'",
  correct: (word: string) => {
    // Simple case: standalone "i" → "í"
    return "í";
  },
};

// More complex rule with context
const alupecCaRule: AlupecRule = {
  pattern: /\bca(?=[aeiou])/g, // "ca" before vowel
  message: "ALUPEC: Use 'ka' before vowels",
  correct: (word: string) => {
    return word.replace(/^ca/, "ka");
  },
};
```

## References

### CodeMirror 6

- [Lint Example](https://codemirror.net/examples/lint/) - Official autofix example
- [Document Changes Discussion](https://discuss.codemirror.net/t/document-changes-in-cm6/3284)
- [Transaction API](https://codemirror.net/docs/ref/#state.Transaction)

### ESLint

- [Custom Rules Guide](https://eslint.org/docs/latest/extend/custom-rules) - Fixer API documentation
- [Working with Rules](https://archive.eslint.org/docs/developer-guide/working-with-rules)
- [Circular Fixes](https://eslint.org/docs/latest/use/troubleshooting/circular-fixes)

### Text Editor Architecture

- [Xi Editor CRDT](https://github.com/xi-editor/xi-editor/blob/master/docs/docs/crdt.md) - Async editing approach
- [ProseMirror Transform](https://prosemirror.net/docs/guide/#transform) - Transaction system
- [Automerge Text](https://automerge.org/docs/reference/documents/text) - CRDT text editing

### Language Tools

- [LanguageTool Development](https://dev.languagetool.org/development-overview.html) - Rule-based grammar checking
- [Semgrep Autofix](https://semgrep.dev/blog/2022/autofixing-code-with-semgrep) - AST-based code fixes

### Related Tools

- [Markdownlint](https://github.com/DavidAnson/markdownlint) - Markdown linting with autofix
- [Stylelint](https://stylelint.io/) - CSS linting with autofix
- [Ruff](https://docs.astral.sh/ruff/) - Python linter with autofix

<!-- END AUTO-GENERATED SECTION -->

<!-- TEAM-NOTES SECTION: Add project-specific notes, decisions, and customizations below. This section is preserved during refresh. -->

## Team Notes

_Add project-specific notes, implementation decisions, and customizations here. This section will be preserved when the research is refreshed._
