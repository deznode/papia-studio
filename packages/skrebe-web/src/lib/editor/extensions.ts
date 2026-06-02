import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  drawSelection,
} from "@codemirror/view";
import { EditorState, Prec } from "@codemirror/state";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import {
  syntaxHighlighting,
  defaultHighlightStyle,
} from "@codemirror/language";
import {
  autocompletion,
  type CompletionSource,
} from "@codemirror/autocomplete";
import {
  lintField,
  annotationsField,
  lintTooltip,
  lintKeymap,
} from "./lint-decorations";
import { segmentField } from "./segment-decorations";
import { tmGutterField } from "./tm-gutter";
import {
  glossaryRenderField,
  glossaryDecoField,
  glossaryTooltip,
} from "./glossary-decorations";
import { proofreadOverlay } from "./proofread-overlay";
import { createProofreadStaleDetector } from "../proofread/stale-detector";

interface EditorExtensionOptions {
  /** Make editor read-only */
  readOnly?: boolean;
  /** Enable lint decorations for quality highlights */
  linting?: boolean;
  /** Enable segment approval decorations */
  segments?: boolean;
  /** Enable glossary term highlighting in source editor */
  glossaryHighlighting?: boolean;
  /** Glossary autocomplete source (ref-closure pattern) */
  glossarySource?: CompletionSource;
  /** Enable TM match gutter (target editor only) */
  tmGutter?: boolean;
  /**
   * Callback invoked on Cmd/Ctrl+Shift+K with the trimmed selection text
   * (empty string if no selection). Bound at `Prec.highest` so it overrides
   * CodeMirror's default `deleteLine` binding for this chord.
   */
  onAddToGlossary?: (selection: string) => void;
  /**
   * Enable the spec-050 proofread inline overlay + stale detector
   * (monolingual target editor only). When set, the gutter ✦ button +
   * Tab/Enter/Esc keymap + decoration ViewPlugin are mounted. The page
   * dispatches `setOverlayBridgeEffect.of(bridge)` once after mount to
   * wire React callbacks.
   */
  proofreadOverlay?: boolean;
  /**
   * Stale callback for the proofread paragraph-hash detector. Wired only
   * when `proofreadOverlay` is true. Use a ref-closure on the caller side
   * so React-state changes don't require an editor remount.
   */
  onProofreadStale?: (paragraphId: string) => void;
}

export function createEditorExtensions(options: EditorExtensionOptions = {}) {
  const extensions = [
    lineNumbers(),
    highlightActiveLine(),
    drawSelection(),
    history(),
    markdown(),
    syntaxHighlighting(defaultHighlightStyle),
    keymap.of([...defaultKeymap, ...historyKeymap]),
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({
      spellcheck: "true",
      autocorrect: "off",
      autocapitalize: "off",
    }),
    EditorView.theme({
      "&": {
        fontSize: "16px",
        height: "100%",
        backgroundColor: "var(--background)",
        color: "var(--foreground)",
      },
      ".cm-scroller": {
        fontFamily:
          'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
        overflow: "auto",
        overscrollBehavior: "contain",
      },
      ".cm-content": {
        padding: "12px 0",
      },
      ".cm-line": {
        padding: "0 12px",
      },
      ".cm-gutters": {
        backgroundColor: "var(--background-secondary)",
        borderRight: "1px solid var(--border)",
        color: "var(--foreground-muted)",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "var(--background-tertiary)",
      },
      ".cm-activeLine": {
        backgroundColor: "transparent",
      },
      "&.cm-focused": {
        outline: "none",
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

  if (options.tmGutter) {
    extensions.push(tmGutterField);
  }

  if (options.glossaryHighlighting) {
    extensions.push(glossaryRenderField);
    extensions.push(glossaryDecoField);
    extensions.push(glossaryTooltip);
  }

  if (options.glossarySource) {
    extensions.push(
      markdownLanguage.data.of({ autocomplete: options.glossarySource })
    );
    extensions.push(autocompletion({ activateOnTyping: true }));
  }

  if (options.onAddToGlossary) {
    const onAddToGlossary = options.onAddToGlossary;
    extensions.push(
      Prec.highest(
        keymap.of([
          {
            key: "Mod-Shift-k",
            run: (view) => {
              const { from, to } = view.state.selection.main;
              onAddToGlossary(view.state.sliceDoc(from, to).trim());
              return true;
            },
          },
        ])
      )
    );
  }

  if (options.proofreadOverlay) {
    extensions.push(proofreadOverlay());
    const onStale = options.onProofreadStale;
    if (onStale) {
      extensions.push(
        createProofreadStaleDetector({
          onStale: (id) => onStale(id),
        })
      );
    }
  }

  return extensions;
}
