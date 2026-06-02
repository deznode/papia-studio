/**
 * Spec 050 T-19/T-20/T-21/T-22/T-25 — CodeMirror proofread overlay.
 *
 * One file owns the in-editor inline-diff surface:
 *
 * - **StateField + effects (T-19)** — `proposalField` holds at most one
 *   active proposal at a time (`{ paragraphId, startOffset, before, after,
 *   hunks, focusedHunkIndex, ... }`). `setProposalEffect` activates one;
 *   `clearProposalEffect` removes it; `focusHunkEffect` moves the visual
 *   focus across hunks for the Two-Tab idiom.
 * - **Decoration ViewPlugin (T-19)** — translates the active proposal into
 *   CM6 marks + widgets. `.cm-proofread-del` blocks style on each del span;
 *   `.cm-proofread-ins` widget injection for each ins span. All spans
 *   clipped to `[startOffset, startOffset + before.length)` so nothing
 *   bleeds across paragraph boundaries.
 * - **Two-Tab idiom keymap at `Prec.highest` (T-21)** — Tab/Enter cycle
 *   through hunks; Esc closes. Honors `cm6_keymap_collision_window_handler`
 *   from auto memory: bound at highest precedence so the default
 *   `indentMore` doesn't fire. The keymap is gated by the proposalField,
 *   so when no overlay is mounted it returns `false` and CM6 falls through
 *   to the default Tab behavior (no autocomplete or default-keymap break).
 * - **Gutter ✦ (T-22)** — per-paragraph spark button anchored to the first
 *   line of each paragraph (anchor list published via
 *   `setParagraphAnchorsEffect`). Click dispatches `bridge.onRunParagraph`.
 *   "Looks good." transient pill (1.5s) for empty-result paragraphs is
 *   shown via `setLooksGoodEffect`.
 * - **Single-overlay enforcement (T-25)** — `setProposalEffect` on a new
 *   paragraph implicitly clears the previous proposal. The page's
 *   `runParagraph(b)` handler always dispatches the new effect, so the
 *   "open ✦ on B while A is active → A closes" contract is enforced here,
 *   not in React state.
 *
 * The popover UI (T-20, `ProofreadPopover.tsx`) is rendered by the page
 * via a portal anchored to `bridge.getPopoverAnchorRect()`, not via CM6
 * tooltips. Rationale: the popover needs the full React tree (chips +
 * rationale text from useProofread state); CM6 tooltips run inside a
 * vanilla-DOM lifecycle that would force a `createRoot` per show.
 */

"use client";

import {
  Prec,
  RangeSet,
  RangeSetBuilder,
  StateEffect,
  StateField,
  type Extension,
} from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  gutter,
  GutterMarker,
  keymap,
  ViewPlugin,
  WidgetType,
  type ViewUpdate,
} from "@codemirror/view";
import diff from "fast-diff";

// ---------- types ----------

export interface ProofreadHunk {
  /** Offset within `before` (paragraph-relative). */
  beforeStart: number;
  /** Exclusive offset within `before`. `beforeStart === beforeEnd` → pure insert. */
  beforeEnd: number;
  /** Text to insert after deleting `[beforeStart, beforeEnd)`. */
  insText: string;
}

export interface ActiveProposal {
  paragraphId: string;
  /** Document offset of `before`'s first char at request time. */
  startOffset: number;
  before: string;
  after: string;
  rationale: string;
  ruleIds: string[];
  /** Pre-truncated to 3 max (popover header). */
  ruleChips: string[];
  /** Coalesced del+ins atomic accept units, in document order. */
  hunks: ProofreadHunk[];
  /**
   * Index into `hunks` for the currently-focused span (Two-Tab idiom).
   * `-1` = no hunk focused yet; first Tab moves to 0. The decoration
   * ViewPlugin highlights the focused span with `.is-hover` chrome.
   */
  focusedHunkIndex: number;
}

export interface ParagraphAnchor {
  paragraphId: string;
  /** 1-based CM6 line number where the paragraph starts. */
  line: number;
}

export interface ProofreadOverlayBridge {
  /** ✦ click → page-level handler that calls `useProofread.runParagraph`. */
  onRunParagraph(paragraphId: string): void;
  /** Single-hunk accept (Two-Tab idiom second press / Enter / ✓ mini-button). */
  onAcceptHunk(paragraphId: string, hunkIndex: number): void;
  /** Single-hunk reject (✕ mini-button). */
  onRejectHunk(paragraphId: string, hunkIndex: number): void;
  /** Whole-paragraph accept-all (popover [Accept all] button). */
  onAcceptAll(paragraphId: string): void;
  /** Whole-paragraph reject (Esc / popover [Reject] button). */
  onRejectAll(paragraphId: string): void;
}

const noopBridge: ProofreadOverlayBridge = {
  onRunParagraph: () => undefined,
  onAcceptHunk: () => undefined,
  onRejectHunk: () => undefined,
  onAcceptAll: () => undefined,
  onRejectAll: () => undefined,
};

// ---------- effects ----------

export const setProposalEffect = StateEffect.define<ActiveProposal>();
export const clearProposalEffect = StateEffect.define<void>();
export const focusHunkEffect = StateEffect.define<number>();
export const setParagraphAnchorsEffect =
  StateEffect.define<ParagraphAnchor[]>();
export const setLooksGoodEffect = StateEffect.define<{
  paragraphId: string;
  line: number;
  /** Epoch-ms timestamp after which the pill should auto-dismiss. */
  until: number;
}>();
export const clearLooksGoodEffect = StateEffect.define<void>();
export const setOverlayBridgeEffect =
  StateEffect.define<ProofreadOverlayBridge>();

// ---------- pure helpers ----------

/**
 * Walk the fast-diff output and coalesce adjacent del/ins ops into atomic
 * accept hunks. Each hunk is one Tab press in the Two-Tab idiom: del+ins
 * pairs become one replace; standalone dels become a pure delete; standalone
 * ins become a pure insert at the previous boundary.
 */
export function buildHunks(before: string, after: string): ProofreadHunk[] {
  const segments = diff(before, after);
  const hunks: ProofreadHunk[] = [];
  let bCursor = 0;
  let pendingDelStart = -1;
  let pendingDelEnd = -1;
  let pendingIns = "";

  function flush() {
    if (pendingDelStart >= 0 || pendingIns.length > 0) {
      const start = pendingDelStart >= 0 ? pendingDelStart : bCursor;
      const end = pendingDelEnd >= 0 ? pendingDelEnd : start;
      hunks.push({ beforeStart: start, beforeEnd: end, insText: pendingIns });
    }
    pendingDelStart = -1;
    pendingDelEnd = -1;
    pendingIns = "";
  }

  for (const [type, text] of segments) {
    if (type === 0) {
      flush();
      bCursor += text.length;
    } else if (type === -1) {
      if (pendingDelStart < 0) pendingDelStart = bCursor;
      pendingDelEnd = bCursor + text.length;
      bCursor += text.length;
    } else {
      pendingIns += text;
    }
  }
  flush();
  return hunks;
}

// ---------- state field ----------

export const proposalField = StateField.define<ActiveProposal | null>({
  create() {
    return null;
  },
  update(value, tx) {
    let next = value;
    for (const effect of tx.effects) {
      if (effect.is(setProposalEffect)) {
        next = { ...effect.value, focusedHunkIndex: -1 };
      } else if (effect.is(clearProposalEffect)) {
        next = null;
      } else if (effect.is(focusHunkEffect) && next) {
        next = { ...next, focusedHunkIndex: effect.value };
      }
    }
    return next;
  },
});

interface LooksGoodPill {
  paragraphId: string;
  line: number;
  until: number;
}

export const looksGoodField = StateField.define<LooksGoodPill | null>({
  create() {
    return null;
  },
  update(value, tx) {
    let next = value;
    for (const effect of tx.effects) {
      if (effect.is(setLooksGoodEffect)) next = effect.value;
      else if (effect.is(clearLooksGoodEffect)) next = null;
    }
    if (next && Date.now() > next.until) return null;
    return next;
  },
});

export const paragraphAnchorsField = StateField.define<ParagraphAnchor[]>({
  create() {
    return [];
  },
  update(value, tx) {
    let next = value;
    for (const effect of tx.effects) {
      if (effect.is(setParagraphAnchorsEffect)) next = effect.value;
    }
    return next;
  },
});

const bridgeField = StateField.define<ProofreadOverlayBridge>({
  create() {
    return noopBridge;
  },
  update(value, tx) {
    let next = value;
    for (const effect of tx.effects) {
      if (effect.is(setOverlayBridgeEffect)) next = effect.value;
    }
    return next;
  },
});

// ---------- decorations ----------

class InsWidget extends WidgetType {
  constructor(
    readonly text: string,
    readonly hunkIndex: number,
    readonly focused: boolean
  ) {
    super();
  }
  toDOM() {
    const span = document.createElement("span");
    span.className = "cm-proofread-ins";
    if (this.focused) span.classList.add("is-focused");
    span.dataset.hunkIndex = String(this.hunkIndex);
    span.textContent = this.text;
    return span;
  }
  eq(other: InsWidget) {
    return (
      other.text === this.text &&
      other.hunkIndex === this.hunkIndex &&
      other.focused === this.focused
    );
  }
}

function buildDecorationSet(
  proposal: ActiveProposal | null,
  docLength: number
): DecorationSet {
  if (!proposal) return Decoration.none;
  const { startOffset, before, hunks, focusedHunkIndex } = proposal;
  const paragraphEnd = startOffset + before.length;
  if (startOffset < 0 || paragraphEnd > docLength) return Decoration.none;

  const builder = new RangeSetBuilder<Decoration>();
  hunks.forEach((hunk, index) => {
    const isFocused = index === focusedHunkIndex;
    const delFrom = startOffset + hunk.beforeStart;
    const delTo = startOffset + hunk.beforeEnd;
    // Clip defensively — paragraph boundary is the absolute floor.
    if (delFrom < startOffset || delTo > paragraphEnd) return;
    if (delFrom < delTo) {
      builder.add(
        delFrom,
        delTo,
        Decoration.mark({
          class: isFocused ? "cm-proofread-del is-focused" : "cm-proofread-del",
          attributes: { "data-hunk-index": String(index) },
        })
      );
    }
    if (hunk.insText.length > 0) {
      builder.add(
        delTo,
        delTo,
        Decoration.widget({
          widget: new InsWidget(hunk.insText, index, isFocused),
          side: 1,
        })
      );
    }
  });
  return builder.finish();
}

const decorationsField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(deco, tx) {
    const proposal = tx.state.field(proposalField);
    // Rebuild whenever the proposal field changed in this transaction OR
    // when the document changed (lengths may shift the clip).
    const proposalEffectFired = tx.effects.some(
      (e) =>
        e.is(setProposalEffect) ||
        e.is(clearProposalEffect) ||
        e.is(focusHunkEffect)
    );
    if (proposalEffectFired || tx.docChanged) {
      return buildDecorationSet(proposal, tx.state.doc.length);
    }
    return deco.map(tx.changes);
  },
  provide: (field) => EditorView.decorations.from(field),
});

// ---------- keymap ----------

function isAutocompleteOpen(view: EditorView): boolean {
  // CM6 autocomplete renders a `.cm-tooltip-autocomplete` element below the
  // editor root when active. Cheap DOM check beats pulling in
  // `@codemirror/autocomplete` for the import side-effects.
  return !!view.dom.querySelector(".cm-tooltip-autocomplete");
}

function acceptFocusedHunk(view: EditorView): boolean {
  const proposal = view.state.field(proposalField);
  if (!proposal) return false;
  const { focusedHunkIndex, paragraphId, hunks, startOffset } = proposal;
  if (focusedHunkIndex < 0 || focusedHunkIndex >= hunks.length) return false;

  // For multi-hunk proposals, applying only the focused hunk would orphan
  // the remaining hunks in the document while the rail flips the whole
  // proposal to `applied` (via the bridge's `onAcceptHunk` → reducer
  // dispatch), and Accept-all / `pendingIds` would skip the leftover
  // fixes. Apply the FULL before→after replacement instead — matches the
  // popover [Accept all] semantics and the schema's one-proposal-one-
  // event model.
  if (hunks.length > 1) {
    return acceptAllHunks(view);
  }

  const hunk = hunks[focusedHunkIndex]!;
  const from = startOffset + hunk.beforeStart;
  const to = startOffset + hunk.beforeEnd;

  // Notify React first so the rail (if mounted) syncs its accepted count
  // BEFORE the CM6 change shifts offsets.
  const bridge = view.state.field(bridgeField);
  bridge.onAcceptHunk(paragraphId, focusedHunkIndex);

  view.dispatch({
    changes: { from, to, insert: hunk.insText },
  });
  view.dispatch({ effects: clearProposalEffect.of() });
  return true;
}

function focusNextHunk(view: EditorView): boolean {
  const proposal = view.state.field(proposalField);
  if (!proposal) return false;
  if (proposal.hunks.length === 0) return false;

  const next = Math.min(
    proposal.focusedHunkIndex + 1,
    proposal.hunks.length - 1
  );
  if (next === proposal.focusedHunkIndex) return false;

  const targetHunk = proposal.hunks[next]!;
  const cursorAt = proposal.startOffset + targetHunk.beforeStart;
  view.dispatch({
    effects: focusHunkEffect.of(next),
    selection: { anchor: cursorAt },
  });
  return true;
}

const overlayKeymap = Prec.highest(
  keymap.of([
    {
      key: "Tab",
      run: (view) => {
        const proposal = view.state.field(proposalField);
        if (!proposal) return false;
        if (isAutocompleteOpen(view)) return false;
        if (proposal.focusedHunkIndex < 0) {
          // First Tab → focus first hunk.
          if (proposal.hunks.length === 0) return false;
          const first = proposal.hunks[0]!;
          view.dispatch({
            effects: focusHunkEffect.of(0),
            selection: {
              anchor: proposal.startOffset + first.beforeStart,
            },
          });
          return true;
        }
        // Second (or later) Tab → accept the focused hunk.
        return acceptFocusedHunk(view);
      },
    },
    {
      key: "Enter",
      run: (view) => {
        const proposal = view.state.field(proposalField);
        if (!proposal) return false;
        if (proposal.focusedHunkIndex < 0) return false;
        return acceptFocusedHunk(view);
      },
    },
    {
      key: "Escape",
      run: (view) => {
        const proposal = view.state.field(proposalField);
        if (!proposal) return false;
        const bridge = view.state.field(bridgeField);
        bridge.onRejectAll(proposal.paragraphId);
        view.dispatch({ effects: clearProposalEffect.of() });
        return true;
      },
    },
  ])
);

// Public helper for non-keymap accept paths (popover [Accept all] button).
export function acceptAllHunks(view: EditorView): boolean {
  const proposal = view.state.field(proposalField);
  if (!proposal) return false;
  const from = proposal.startOffset;
  const to = proposal.startOffset + proposal.before.length;
  const bridge = view.state.field(bridgeField);
  bridge.onAcceptAll(proposal.paragraphId);
  view.dispatch({ changes: { from, to, insert: proposal.after } });
  view.dispatch({ effects: clearProposalEffect.of() });
  return true;
}

// Public helper for next-hunk navigation (popover keyboard hint).
export { focusNextHunk };

// ---------- gutter ----------

class SparkMarker extends GutterMarker {
  constructor(readonly paragraphId: string) {
    super();
  }
  eq(other: SparkMarker) {
    return other.paragraphId === this.paragraphId;
  }
  toDOM() {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cm-proofread-spark";
    btn.dataset.paragraphId = this.paragraphId;
    btn.setAttribute("aria-label", "Quick-Polish paragraph (Proofread)");
    btn.textContent = "✦"; // ✦
    return btn;
  }
}

class LooksGoodMarker extends GutterMarker {
  constructor(readonly paragraphId: string) {
    super();
  }
  eq(other: LooksGoodMarker) {
    return other.paragraphId === this.paragraphId;
  }
  toDOM() {
    const pill = document.createElement("span");
    pill.className = "cm-proofread-looksgood";
    pill.textContent = "Looks good.";
    return pill;
  }
}

function buildGutterMarkers(
  anchors: ParagraphAnchor[],
  pill: LooksGoodPill | null,
  doc: { line: (n: number) => { from: number }; lines: number }
): RangeSet<GutterMarker> {
  if (anchors.length === 0) return RangeSet.empty;
  // Build sorted (pos, marker) pairs first so we can feed RangeSetBuilder
  // monotonically.
  const entries: Array<{ pos: number; marker: GutterMarker }> = [];
  for (const anchor of anchors) {
    if (anchor.line < 1 || anchor.line > doc.lines) continue;
    const pos = doc.line(anchor.line).from;
    const marker =
      pill && pill.paragraphId === anchor.paragraphId
        ? new LooksGoodMarker(anchor.paragraphId)
        : new SparkMarker(anchor.paragraphId);
    entries.push({ pos, marker });
  }
  entries.sort((a, b) => a.pos - b.pos);
  const builder = new RangeSetBuilder<GutterMarker>();
  for (const { pos, marker } of entries) {
    builder.add(pos, pos, marker);
  }
  return builder.finish();
}

const sparkGutter = gutter({
  class: "cm-proofread-gutter",
  markers(view) {
    return buildGutterMarkers(
      view.state.field(paragraphAnchorsField),
      view.state.field(looksGoodField),
      view.state.doc
    );
  },
  domEventHandlers: {
    click(view, _line, event) {
      const target = event.target as HTMLElement | null;
      const btn = target?.closest<HTMLButtonElement>(".cm-proofread-spark");
      if (!btn) return false;
      const paragraphId = btn.dataset.paragraphId;
      if (!paragraphId) return false;
      const bridge = view.state.field(bridgeField);
      bridge.onRunParagraph(paragraphId);
      return true;
    },
  },
});

// ---------- "Looks good." auto-dismiss ----------

const looksGoodDismisser = ViewPlugin.define((view) => {
  let timer: ReturnType<typeof setTimeout> | null = null;

  function rescheduleFromState() {
    const pill = view.state.field(looksGoodField);
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!pill) return;
    const wait = Math.max(0, pill.until - Date.now());
    timer = setTimeout(() => {
      view.dispatch({ effects: clearLooksGoodEffect.of() });
      timer = null;
    }, wait);
  }

  return {
    update(update: ViewUpdate) {
      const pillChanged = update.transactions.some((tx) =>
        tx.effects.some(
          (e) => e.is(setLooksGoodEffect) || e.is(clearLooksGoodEffect)
        )
      );
      if (pillChanged) rescheduleFromState();
    },
    destroy() {
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
});

// ---------- public extension ----------

/**
 * Mount the proofread overlay onto a CM6 editor. The caller dispatches
 * `setOverlayBridgeEffect.of(bridge)` once after mount to wire the
 * react-side callbacks.
 */
export function proofreadOverlay(): Extension {
  return [
    proposalField,
    looksGoodField,
    paragraphAnchorsField,
    bridgeField,
    decorationsField,
    sparkGutter,
    looksGoodDismisser,
    overlayKeymap,
    EditorView.baseTheme({
      ".cm-proofread-del": {
        textDecoration: "line-through",
        textDecorationColor: "oklch(from var(--destructive) l c h / 0.7)",
        backgroundColor: "oklch(from var(--destructive) l c h / 0.12)",
        borderRadius: "4px",
        padding: "1px 4px",
      },
      ".cm-proofread-del.is-focused": {
        boxShadow: "0 0 0 2px oklch(from var(--primary) l c h / 0.18)",
      },
      ".cm-proofread-ins": {
        backgroundColor: "oklch(from var(--success) l c h / 0.16)",
        color: "var(--success)",
        borderRadius: "4px",
        padding: "1px 4px",
        marginLeft: "2px",
      },
      ".cm-proofread-ins.is-focused": {
        boxShadow: "0 0 0 2px oklch(from var(--primary) l c h / 0.18)",
      },
      ".cm-proofread-gutter": {
        width: "34px",
        backgroundColor: "transparent",
        border: "none",
      },
      ".cm-proofread-gutter .cm-gutterElement": {
        display: "flex",
        justifyContent: "center",
        paddingTop: "4px",
      },
      ".cm-proofread-spark": {
        width: "26px",
        height: "26px",
        borderRadius: "var(--radius-md)",
        border: "1px solid transparent",
        background: "transparent",
        color: "var(--foreground-faint)",
        opacity: "0",
        cursor: "pointer",
        transition: "opacity 150ms ease, background 150ms ease",
        fontSize: "14px",
        lineHeight: "1",
      },
      ".cm-proofread-gutter .cm-gutterElement:hover .cm-proofread-spark": {
        opacity: "1",
      },
      ".cm-proofread-spark:hover": {
        background: "oklch(from var(--primary) l c h / 0.10)",
        color: "var(--primary)",
        borderColor: "oklch(from var(--primary) l c h / 0.25)",
        opacity: "1",
      },
      ".cm-proofread-spark:focus-visible": {
        // W6 T-38: visible focus ring on the gutter spark for keyboard-only
        // users. Mirrors the `--ring` + `ring-offset-2` discipline used on
        // ProposalCard (component class line 91) so the focus affordance is
        // consistent across the proofread surfaces.
        outline: "2px solid var(--ring)",
        outlineOffset: "2px",
        opacity: "1",
        color: "var(--primary)",
      },
      ".cm-proofread-looksgood": {
        whiteSpace: "nowrap",
        fontSize: "12px",
        fontWeight: "600",
        color: "var(--success)",
        backgroundColor: "oklch(from var(--success) l c h / 0.10)",
        padding: "3px 9px",
        borderRadius: "var(--radius-full)",
      },
    }),
  ];
}

// Test-only re-exports.
export const __internal = {
  buildDecorationSet,
  isAutocompleteOpen,
  acceptFocusedHunk,
};
