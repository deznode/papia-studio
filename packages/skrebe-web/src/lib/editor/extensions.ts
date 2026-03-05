import { EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdown } from '@codemirror/lang-markdown';
import { syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language';
import { lintField, annotationsField, lintTooltip, lintKeymap } from './lint-decorations';
import { segmentField } from './segment-decorations';

interface EditorExtensionOptions {
  /** Make editor read-only */
  readOnly?: boolean;
  /** Enable lint decorations for quality highlights */
  linting?: boolean;
  /** Enable segment approval decorations */
  segments?: boolean;
}

export function createEditorExtensions(options: EditorExtensionOptions = {}) {
  const extensions = [
    lineNumbers(),
    highlightActiveLine(),
    drawSelection(),
    history(),
    markdown(),
    syntaxHighlighting(defaultHighlightStyle),
    keymap.of([
      ...defaultKeymap,
      ...historyKeymap,
    ]),
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({
      spellcheck: 'true',
      autocorrect: 'off',
      autocapitalize: 'off',
    }),
    EditorView.theme({
      '&': {
        fontSize: '16px',
        height: '100%',
        backgroundColor: 'var(--background)',
        color: 'var(--foreground)',
      },
      '.cm-scroller': {
        fontFamily: 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
        overflow: 'auto',
        overscrollBehavior: 'contain',
      },
      '.cm-content': {
        padding: '12px 0',
      },
      '.cm-line': {
        padding: '0 12px',
      },
      '.cm-gutters': {
        backgroundColor: 'var(--background-secondary)',
        borderRight: '1px solid var(--border)',
        color: 'var(--foreground-muted)',
      },
      '.cm-activeLineGutter': {
        backgroundColor: 'var(--background-tertiary)',
      },
      '.cm-activeLine': {
        backgroundColor: 'transparent',
      },
      '&.cm-focused': {
        outline: 'none',
      },
    }),
  ];

  if (options.readOnly) {
    extensions.push(EditorView.editable.of(false));
    extensions.push(EditorState.readOnly.of(true));
  }

  if (options.linting) {
    // Lint decorations (underlines/highlights)
    extensions.push(lintField);
    // Annotations storage for position lookup
    extensions.push(annotationsField);
    // Hover tooltips showing annotation details
    extensions.push(lintTooltip);
    // Keyboard shortcut (Cmd/Ctrl+.) to apply fix at cursor (Phase 5: T029)
    extensions.push(lintKeymap);
  }

  if (options.segments) {
    extensions.push(segmentField);
  }

  return extensions;
}
