# ADR-0002: CodeMirror 6 for Skrebe Editor

## Status

Accepted

## Context

Skrebe requires a Markdown-aware text editor with:

- Split-view editing (source English left, target Kriolu right)
- Syntax highlighting for Markdown
- Custom linting (ALUPEC orthography checks)
- Segment-level annotations
- High performance with large documents

Options considered:

1. **Monaco Editor** (VS Code's editor)
2. **CodeMirror 6**
3. **ProseMirror** (structured WYSIWYG)
4. **Textarea with custom overlays**

## Decision

Use **CodeMirror 6** for both source and target editor panes.

Key factors:

- Modular architecture allows custom extensions (ALUPEC linter, glossary hints)
- First-class Markdown support via `@codemirror/lang-markdown`
- Lightweight compared to Monaco (better for web-first app)
- Excellent accessibility and keyboard navigation
- Active development and modern API

## Consequences

### Positive

- Easy to add custom lint rules via `linter()` extension
- State management integrates well with React via `@uiw/react-codemirror`
- Bundle size much smaller than Monaco
- Line-level decorations for segment annotations

### Negative

- Less "out of the box" than Monaco (requires more extension setup)
- Smaller community than Monaco

### Neutral

- Learning curve for CodeMirror 6's extension system
- No WYSIWYG mode (which we don't need for translation workflow)
