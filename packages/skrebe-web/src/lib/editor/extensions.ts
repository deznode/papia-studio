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
import { alternativesExtension } from "./alternatives";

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
   * Enable the KG "Alternatives" popover keymap (Mod-.) on this editor.
   * Target/Kriolu editor only. Fires below the lint Quick-Fix keymap.
   */
  alternatives?: boolean;
  /**
   * Stale callback for the proofread paragraph-hash detector. Wired only
   * when `proofreadOverlay` is true. Use a ref-closure on the caller side
   * so React-state changes don't require an editor remount.
   */
  onProofreadStale?: (paragraphId: string) => void;
  /**
   * Spec 050 refactor / W4 — manuscript editor surface. When `true`, swaps
   * the CM6 theme to Inter 17px / 1.72 line-height / 36×40px content padding
   * (matches the centered card SplitView wraps the editor in). Also drops
   * the default `lineNumbers()` gutter unless `lineNumbers` is explicitly
   * `true`. Bilingual mode (omit / `false`) keeps the existing 16px
   * monospace theme + gutter unchanged.
   */
  monolingual?: boolean;
  /**
   * Spec 050 refactor / W4 — user-controlled line-numbers toggle (default
   * off in monolingual). Only consulted when `monolingual === true`; in
   * bilingual mode the gutter is always on. Set via the Settings → Editor
   * surface.
   */
  lineNumbers?: boolean;
  /**
   * Spec 050 refactor / W7 §9 — IDE / raw-source view. Only consulted
   * when `monolingual === true`. When `true`, swaps the manuscript theme
   * for the bilingual-like monospace surface (edge-to-edge, JetBrains
   * Mono / SF Mono fallback) and forces the line-number gutter on. The
   * proofread inline overlay is **suppressed** here so the gutter belongs
   * to the line numbers — proofreading stays reachable via the
   * `Proofread ▾` menu and the docked review rail. Toggles the editor
   * surface only; the consolidated header chrome stays unchanged.
   */
  sourceView?: boolean;
}

// Bilingual / source editor theme — 16px monospace, edge-to-edge gutter,
// shared since spec 050 W1. Untouched by the W4 refactor.
const bilingualTheme = EditorView.theme({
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
});

// Spec 050 refactor / W4 — manuscript surface. Inter 17px / 1.72 line-height,
// generous content padding so the editor sits cleanly inside the centered
// card SplitView wraps it in. Gutter loses the secondary-bg / border-right
// because the card itself provides the chrome; line-numbers (when opted in)
// render in `--foreground-faint` so they don't compete with the ✦ button.
const monolingualTheme = EditorView.theme({
  "&": {
    fontSize: "17px",
    height: "100%",
    backgroundColor: "transparent",
    color: "var(--foreground)",
  },
  ".cm-scroller": {
    fontFamily: "var(--font-sans), Inter, ui-sans-serif, system-ui, sans-serif",
    lineHeight: "1.72",
    overflow: "auto",
    overscrollBehavior: "contain",
  },
  ".cm-content": {
    padding: "36px 40px",
  },
  ".cm-line": {
    padding: "0",
  },
  ".cm-gutters": {
    backgroundColor: "transparent",
    borderRight: "none",
    color: "var(--foreground-faint)",
  },
  ".cm-lineNumbers .cm-gutterElement": {
    color: "var(--foreground-faint)",
    fontFamily:
      'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace',
    fontSize: "12px",
    padding: "0 8px 0 4px",
    transition: "opacity 120ms ease",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "transparent",
    color: "var(--foreground-muted)",
  },
  ".cm-activeLine": {
    backgroundColor: "transparent",
  },
  "&.cm-focused": {
    outline: "none",
  },
  // Suppress the global `:focus-visible` ring (globals.css:367) on the
  // contenteditable surface. The manuscript card's `overflow-hidden`
  // clips the top/right/bottom of the ring but leaves a 4px blue strip
  // visible inside the gutter column on the left. CM6 already owns the
  // caret/selection affordances; the global ring just bleeds chrome.
  ".cm-content:focus-visible, .cm-content:focus": {
    outline: "none",
    boxShadow: "none",
  },
});

export function createEditorExtensions(options: EditorExtensionOptions = {}) {
  // W7 §9 — Source view re-uses the bilingual monospace + edge-to-edge
  // surface treatment for IDE-style reading. The flag is only meaningful
  // when the editor is monolingual; bilingual mode ignores it.
  const inSourceView =
    options.monolingual === true && options.sourceView === true;

  // In monolingual mode the line-number gutter is opt-in (W4 §9). In bilingual
  // mode it stays on — the manuscript surface is mono-only. Source view forces
  // the gutter on (line numbers are inherent to IDE mode).
  const showLineNumbers = inSourceView
    ? true
    : options.monolingual
      ? options.lineNumbers === true
      : true;

  const theme = inSourceView
    ? bilingualTheme
    : options.monolingual
      ? monolingualTheme
      : bilingualTheme;

  const extensions = [
    ...(showLineNumbers ? [lineNumbers()] : []),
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
    theme,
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

  // KG Alternatives popover (Mod-.), registered AFTER lintKeymap so the lint
  // "Quick Fix" wins when a fix exists and this falls through otherwise.
  if (options.alternatives) {
    extensions.push(alternativesExtension());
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

  // W7 §9 — in Source view the gutter belongs to line numbers, so the
  // inline ✦ trigger is suppressed. The Proofread ▾ menu + docked review
  // rail are still wired and remain the primary proofreading affordances
  // in source view (the rail mutates editor text directly without needing
  // the inline overlay), so curators don't lose proofreading; they lose
  // the gutter shortcut. The stale detector follows the overlay — it's a
  // companion to the inline workflow, not the rail.
  if (options.proofreadOverlay && !inSourceView) {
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
