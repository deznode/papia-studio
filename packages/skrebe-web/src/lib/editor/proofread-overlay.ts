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
  gutterLineClass,
  keymap,
  ViewPlugin,
  WidgetType,
  type ViewUpdate,
} from "@codemirror/view";
import diff from "fast-diff";

import {
  PROOFREAD_ACCEPT_ALL_EVENT,
  PROOFREAD_ACCEPT_HUNK_EVENT,
} from "./proofread-events";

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

/**
 * W3 anchor rect: viewport coords of the first hunk's del/ins span. The page
 * uses these to position the floating popover via `position: fixed`. Null
 * means the popover should hide (no proposal active, or off-viewport).
 */
export interface SpanRect {
  /** Viewport-relative top edge of the span's line. */
  lineTop: number;
  /** Viewport-relative bottom edge of the span's line. */
  lineBottom: number;
  /** Viewport-relative left edge of the span. */
  left: number;
  /** Viewport-relative right edge of the span. */
  right: number;
}

/**
 * Copy the overlay writes imperatively into CodeMirror DOM (spec 070 FR-003).
 *
 * Resolved from the catalog by the page and carried on the bridge, so it is
 * reconfigured whenever the page dispatches a new bridge (a locale switch
 * does) rather than baked in when the extension is constructed. Read once per
 * decoration build — never per keystroke.
 */
export interface ProofreadOverlayLabels {
  /** `aria-label` of a hunk's ✓ mini-button. */
  acceptChange: string;
  /** `aria-label` of a hunk's ✕ mini-button. */
  rejectChange: string;
  /** `aria-label` of the ✦ gutter button. */
  quickPolish: string;
  /** Transient gutter pill after a paragraph comes back clean. */
  looksGood: string;
}

export interface ProofreadOverlayBridge {
  /** Catalog copy for the overlay's DOM — see {@link ProofreadOverlayLabels}. */
  labels: ProofreadOverlayLabels;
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
  /**
   * W3 (refactor) — push viewport coords of the first hunk on every
   * `view.update` so the React popover stays pinned to the diff line on
   * scroll, edit, or wrap-reflow. `null` → no proposal active (hide).
   */
  onAnchorChange(rect: SpanRect | null): void;
}

/**
 * Only ever rendered before the page has dispatched its bridge, which it does
 * on mount — before any paragraph anchor or proposal exists to decorate.
 *
 * The catalog key paths, as `suggestionBridge.labels` does: what next-intl
 * itself renders for a missing message, so an unwired overlay is visibly
 * wrong rather than silently English on a Kriolu page.
 */
const UNWIRED_LABELS: ProofreadOverlayLabels = {
  acceptChange: "proofread.overlay.acceptChange",
  rejectChange: "proofread.overlay.rejectChange",
  quickPolish: "proofread.overlay.quickPolish",
  looksGood: "proofread.overlay.looksGood",
};

const noopBridge: ProofreadOverlayBridge = {
  labels: UNWIRED_LABELS,
  onRunParagraph: () => undefined,
  onAcceptHunk: () => undefined,
  onRejectHunk: () => undefined,
  onAcceptAll: () => undefined,
  onRejectAll: () => undefined,
  onAnchorChange: () => undefined,
};

// ---------- effects ----------

export const setProposalEffect = StateEffect.define<ActiveProposal>();
export const clearProposalEffect = StateEffect.define<void>();
export const focusHunkEffect = StateEffect.define<number>();
/**
 * W3 (refactor) — drop a single hunk from the active proposal. Fired by the
 * ✕ mini-button in `HunkActionsWidget`. If the dropped hunk was the last one
 * the field clears to null (overlay dismisses); otherwise the remaining
 * hunks keep their original `beforeStart`/`beforeEnd` offsets — the
 * decoration ViewPlugin re-renders only the surviving hunks against the
 * (still-untouched) `before` text.
 */
export const removeHunkEffect = StateEffect.define<number>();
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
      } else if (effect.is(removeHunkEffect) && next) {
        const idx = effect.value;
        if (idx < 0 || idx >= next.hunks.length) continue;
        const nextHunks = next.hunks.filter((_, i) => i !== idx);
        if (nextHunks.length === 0) {
          next = null;
        } else {
          let nextFocus = next.focusedHunkIndex;
          if (nextFocus === idx) nextFocus = -1;
          else if (nextFocus > idx) nextFocus = nextFocus - 1;
          next = {
            ...next,
            hunks: nextHunks,
            focusedHunkIndex: nextFocus,
          };
        }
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

/**
 * W3 (refactor) — per-hunk floating ✓ / ✕ mini toolbar. Rendered as a
 * `side: -1` widget before the del span so it shares the `.cm-line` parent
 * for CSS-hover reveal. Click handling lives in `hunkActionsClickPlugin`
 * via event delegation (keeps the widget DOM pure and lets the same
 * delegate observe both the accept and reject buttons).
 */
class HunkActionsWidget extends WidgetType {
  constructor(
    readonly hunkIndex: number,
    readonly labels: ProofreadOverlayLabels
  ) {
    super();
  }
  toDOM() {
    // Outer wrapper sits inline (zero size) and is `position: relative` so
    // the absolutely-positioned inner toolbar floats above the line
    // regardless of whether CM6's `.cm-line` is positioned. No aria-hidden —
    // the buttons inside carry real aria-labels and must be announced by AT.
    const wrapper = document.createElement("span");
    wrapper.className = "cm-proofread-hunk-actions";
    wrapper.dataset.hunkIndex = String(this.hunkIndex);

    const inner = document.createElement("span");
    inner.className = "cm-proofread-hunk-actions-inner";

    const accept = document.createElement("button");
    accept.type = "button";
    accept.className = "cm-proofread-hunk-accept";
    accept.dataset.hunkIndex = String(this.hunkIndex);
    accept.setAttribute("aria-label", this.labels.acceptChange);
    accept.tabIndex = -1;
    accept.textContent = "✓";

    const reject = document.createElement("button");
    reject.type = "button";
    reject.className = "cm-proofread-hunk-reject";
    reject.dataset.hunkIndex = String(this.hunkIndex);
    reject.setAttribute("aria-label", this.labels.rejectChange);
    reject.tabIndex = -1;
    reject.textContent = "✕";

    inner.append(accept, reject);
    wrapper.append(inner);
    return wrapper;
  }
  eq(other: HunkActionsWidget) {
    return other.hunkIndex === this.hunkIndex && other.labels === this.labels;
  }
  ignoreEvent() {
    // Let click events bubble out to `hunkActionsClickPlugin`.
    return false;
  }
}

function buildDecorationSet(
  proposal: ActiveProposal | null,
  docLength: number,
  labels: ProofreadOverlayLabels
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
    // W3 (refactor): floating ✓ / ✕ mini-toolbar — `side: -1` so it sorts
    // before the del mark / ins widget at the same position. Hidden by
    // default; revealed via `.cm-line:hover` (see baseTheme below).
    builder.add(
      delFrom,
      delFrom,
      Decoration.widget({
        widget: new HunkActionsWidget(index, labels),
        side: -1,
      })
    );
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
        e.is(focusHunkEffect) ||
        e.is(removeHunkEffect)
    );
    // A new bridge carrying different labels (locale switch) must reach the
    // ✓ / ✕ buttons already on screen, not just the next proposal's.
    const labels = tx.state.field(bridgeField).labels;
    const labelsChanged = labels !== tx.startState.field(bridgeField).labels;
    if (proposalEffectFired || tx.docChanged || labelsChanged) {
      return buildDecorationSet(proposal, tx.state.doc.length, labels);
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

  // Review fix #10 — single dispatch (see acceptAllHunks comment).
  // PR #123 fix #4 — userEvent tag tells the stale-detector this is a
  // proofread self-edit so it doesn't fire MARK_OUTDATED on the paragraph
  // we just modified.
  view.dispatch({
    changes: { from, to, insert: hunk.insText },
    effects: clearProposalEffect.of(),
    userEvent: PROOFREAD_ACCEPT_HUNK_EVENT,
  });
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
//
// Review fix #10 — batch the doc edit and `clearProposalEffect` into a single
// `view.dispatch` so the decorations field never rebuilds against the
// post-edit doc while the proposal is still set. Two separate dispatches let
// a transient frame compute widget offsets from `proposal.startOffset +
// hunk.beforeStart` against a doc that has already shifted.
export function acceptAllHunks(view: EditorView): boolean {
  const proposal = view.state.field(proposalField);
  if (!proposal) return false;
  const from = proposal.startOffset;
  const to = proposal.startOffset + proposal.before.length;
  const bridge = view.state.field(bridgeField);
  bridge.onAcceptAll(proposal.paragraphId);
  // PR #123 fix #4 — userEvent tag for stale-detector exemption.
  view.dispatch({
    changes: { from, to, insert: proposal.after },
    effects: clearProposalEffect.of(),
    userEvent: PROOFREAD_ACCEPT_ALL_EVENT,
  });
  return true;
}

/**
 * W3 (refactor) — accept a single hunk by index. Shares the multi-hunk
 * fall-through semantics with `acceptFocusedHunk` (the keymap path):
 * applying only one hunk of a multi-hunk proposal would orphan the
 * remaining hunks against shifted offsets, so multi-hunk proposals route
 * through `acceptAllHunks` instead. Single-hunk proposals apply just the
 * one and fire `bridge.onAcceptHunk` so the rail stays in sync.
 */
export function acceptHunkAt(view: EditorView, hunkIndex: number): boolean {
  const proposal = view.state.field(proposalField);
  if (!proposal) return false;
  if (hunkIndex < 0 || hunkIndex >= proposal.hunks.length) return false;
  // PR #123 fix #4 — true per-hunk accept. The previous multi-hunk path
  // silently fell through to `acceptAllHunks`, making the per-span ✓
  // button's `aria-label="Accept this change"` a lie. Now we always apply
  // exactly the one hunk. The single-dispatch contract (review fix #10)
  // is preserved: doc change + clearProposalEffect ship in one tx. For
  // multi-hunk, the page-level effect dispatcher re-fires on the next
  // commit (proofread.acceptHunk mutated proposal.before) and dispatches
  // a fresh setProposalEffect with the remaining hunks — the overlay
  // returns within a frame.
  const hunk = proposal.hunks[hunkIndex]!;
  const from = proposal.startOffset + hunk.beforeStart;
  const to = proposal.startOffset + hunk.beforeEnd;
  const bridge = view.state.field(bridgeField);
  bridge.onAcceptHunk(proposal.paragraphId, hunkIndex);
  view.dispatch({
    changes: { from, to, insert: hunk.insText },
    effects: clearProposalEffect.of(),
    userEvent: PROOFREAD_ACCEPT_HUNK_EVENT,
  });
  return true;
}

/**
 * W3 (refactor) — reject a single hunk by index. Fires
 * `bridge.onRejectHunk` either way; for a single-hunk proposal this is
 * effectively reject-all (overlay clears), for multi-hunk proposals just
 * the indexed hunk drops via `removeHunkEffect` and the overlay stays open
 * on the remaining hunks. No document edit either way — reject only
 * mutates the overlay state.
 */
export function rejectHunkAt(view: EditorView, hunkIndex: number): boolean {
  const proposal = view.state.field(proposalField);
  if (!proposal) return false;
  if (hunkIndex < 0 || hunkIndex >= proposal.hunks.length) return false;
  const bridge = view.state.field(bridgeField);
  bridge.onRejectHunk(proposal.paragraphId, hunkIndex);
  if (proposal.hunks.length === 1) {
    bridge.onRejectAll(proposal.paragraphId);
    view.dispatch({ effects: clearProposalEffect.of() });
    return true;
  }
  view.dispatch({ effects: removeHunkEffect.of(hunkIndex) });
  return true;
}

/**
 * W3 (refactor) — return viewport-relative coords of the hunk's del/ins
 * span. Used by the popover anchor plugin to position the floating
 * popover under the first changed line. Returns null when:
 * - the proposal is gone or the paragraph id mismatches (re-issued
 *   overlay during async transition),
 * - `coordsAtPos` returns null (off-viewport / un-laid-out — happy-dom
 *   returns {top:0,…} which the caller treats as "no anchor"),
 * - the hunk index is out of range.
 */
export function getSpanCoords(
  view: EditorView,
  paragraphId: string,
  hunkIndex: number
): SpanRect | null {
  const proposal = view.state.field(proposalField);
  if (!proposal || proposal.paragraphId !== paragraphId) return null;
  if (hunkIndex < 0 || hunkIndex >= proposal.hunks.length) return null;
  const hunk = proposal.hunks[hunkIndex]!;
  const docLen = view.state.doc.length;
  const startPos = Math.min(docLen, proposal.startOffset + hunk.beforeStart);
  const endPos = Math.min(
    docLen,
    proposal.startOffset + Math.max(hunk.beforeStart, hunk.beforeEnd)
  );
  const startCoords = view.coordsAtPos(startPos);
  const endCoords = view.coordsAtPos(endPos);
  if (!startCoords && !endCoords) return null;
  const ref = startCoords ?? endCoords!;
  return {
    lineTop: ref.top,
    lineBottom: ref.bottom,
    left: ref.left,
    right: endCoords?.right ?? ref.right,
  };
}

// Public helper for next-hunk navigation (popover keyboard hint).
export { focusNextHunk };

// ---------- click delegation for ✓ / ✕ mini-toolbar ----------

const hunkActionsClickPlugin = ViewPlugin.fromClass(
  class {
    constructor(public view: EditorView) {
      view.dom.addEventListener("click", this.onClick);
    }
    onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      const acceptBtn = target.closest<HTMLButtonElement>(
        ".cm-proofread-hunk-accept"
      );
      const rejectBtn = target.closest<HTMLButtonElement>(
        ".cm-proofread-hunk-reject"
      );
      const btn = acceptBtn ?? rejectBtn;
      if (!btn) return;
      const raw = btn.dataset.hunkIndex;
      const idx = raw === undefined ? NaN : Number(raw);
      if (!Number.isFinite(idx)) return;
      const proposal = this.view.state.field(proposalField);
      if (!proposal) return;
      event.preventDefault();
      event.stopPropagation();
      if (acceptBtn) {
        acceptHunkAt(this.view, idx);
      } else {
        rejectHunkAt(this.view, idx);
      }
    };
    destroy() {
      this.view.dom.removeEventListener("click", this.onClick);
    }
  }
);

// ---------- popover anchor publisher (W3) ----------

/**
 * Push the first hunk's viewport coords through the bridge on every CM6
 * `view.update`. Captures scroll, edit-driven reflow, and wrap reflow
 * without the page needing to wire its own scroll/resize listeners. Emits
 * null when no proposal is active so the popover hides cleanly.
 */
function rectEquals(a: SpanRect | null, b: SpanRect | null): boolean {
  if (a === null || b === null) return a === b;
  return (
    a.lineTop === b.lineTop &&
    a.lineBottom === b.lineBottom &&
    a.left === b.left &&
    a.right === b.right
  );
}

const popoverAnchorPub = ViewPlugin.fromClass(
  class {
    // `undefined` = nothing published yet; `null` = last publish was the
    // hide signal; SpanRect = last published coords. Dedup short-circuits
    // both null→null and rect→same-rect republishes (scroll/typing storm).
    lastSent: SpanRect | null | undefined = undefined;
    scheduled = false;
    destroyed = false;
    constructor(public view: EditorView) {
      this.schedule();
    }
    update(_u: ViewUpdate) {
      this.schedule();
    }
    /**
     * Defer the publish() to a microtask. CM6 disallows `view.coordsAtPos`
     * during a transaction update ("Reading the editor layout isn't
     * allowed during an update"); microtask scheduling guarantees we run
     * after the transaction has settled. A single in-flight slot coalesces
     * bursts (e.g. setProposal + focusHunk in the same tx).
     */
    schedule() {
      if (this.scheduled) return;
      this.scheduled = true;
      queueMicrotask(() => {
        this.scheduled = false;
        if (this.destroyed) return;
        this.publish();
      });
    }
    publish() {
      const proposal = this.view.state.field(proposalField);
      const bridge = this.view.state.field(bridgeField);
      // PR #123 fix #4 (design Q8): follow the focused hunk's coords, not
      // a hardcoded hunks[0]. After per-hunk accept, the surviving hunks
      // are reindexed; without this fix the popover would jump to the
      // first remaining hunk's span regardless of which one focus moved to.
      const next = proposal
        ? getSpanCoords(
            this.view,
            proposal.paragraphId,
            Math.max(0, proposal.focusedHunkIndex)
          )
        : null;
      // Review fix #12: dedup component-equal rects to kill the setState
      // storm on scroll/typing — `view.update` fires for every keystroke
      // and every wheel tick, but the anchor coords usually don't move.
      if (this.lastSent !== undefined && rectEquals(this.lastSent, next)) {
        return;
      }
      bridge.onAnchorChange(next);
      this.lastSent = next;
    }
    destroy() {
      this.destroyed = true;
      // If a proposal popover was anchored at teardown (sourceView toggle,
      // monolingual flip, lineNumbers toggle, editor unmount), the React
      // side never gets a clear signal otherwise — push null directly.
      if (this.lastSent === null || this.lastSent === undefined) return;
      const bridge = this.view.state.field(bridgeField);
      bridge.onAnchorChange(null);
      this.lastSent = null;
    }
  }
);

// ---------- gutter ----------

class SparkMarker extends GutterMarker {
  constructor(
    readonly paragraphId: string,
    readonly labels: ProofreadOverlayLabels
  ) {
    super();
  }
  eq(other: SparkMarker) {
    return (
      other.paragraphId === this.paragraphId && other.labels === this.labels
    );
  }
  toDOM() {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "cm-proofread-spark";
    btn.dataset.paragraphId = this.paragraphId;
    btn.setAttribute("aria-label", this.labels.quickPolish);
    btn.textContent = "✦"; // ✦
    return btn;
  }
}

class LooksGoodMarker extends GutterMarker {
  constructor(
    readonly paragraphId: string,
    readonly labels: ProofreadOverlayLabels
  ) {
    super();
  }
  eq(other: LooksGoodMarker) {
    return (
      other.paragraphId === this.paragraphId && other.labels === this.labels
    );
  }
  toDOM() {
    const pill = document.createElement("span");
    pill.className = "cm-proofread-looksgood";
    pill.textContent = this.labels.looksGood;
    return pill;
  }
}

function buildGutterMarkers(
  anchors: ParagraphAnchor[],
  pill: LooksGoodPill | null,
  doc: { line: (n: number) => { from: number }; lines: number },
  labels: ProofreadOverlayLabels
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
        ? new LooksGoodMarker(anchor.paragraphId, labels)
        : new SparkMarker(anchor.paragraphId, labels);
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
      view.state.doc,
      view.state.field(bridgeField).labels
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

// ---------- touch-engaged paragraph reveal (mobile-parity M2 + M3) ----------

/**
 * Mobile-parity C3 — paint a line-decoration on the `.cm-line` containing
 * `selection.main.head`. Paired with the `@media (hover: none) and
 * (pointer: coarse)` block in `baseTheme`, this produces the cursor-bound
 * engagement model from `mobile-audit.md` (Option B) for the in-content
 * affordances — the per-span `.cm-proofread-hunk-actions-inner` ✓/✕
 * mini-toolbar (which is hover-only on desktop) reveals when its host line
 * is engaged.
 *
 * The companion `engagedGutterClassField` below handles the ✦ spark, which
 * lives in the sibling `.cm-gutters` subtree and isn't reachable via a
 * `.cm-line` descendant selector.
 *
 * The plugin is intentionally tiny — recomputes a single line decoration on
 * `selectionSet | docChanged | viewportChanged`. Cost is trivial; no
 * throttling needed.
 */
const proofreadEngagedLineDecoration = Decoration.line({
  class: "cm-proofread-engaged",
});

const engagedLinePlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = this.compute(view);
    }
    update(update: ViewUpdate) {
      if (update.selectionSet || update.docChanged || update.viewportChanged) {
        this.decorations = this.compute(update.view);
      }
    }
    private compute(view: EditorView): DecorationSet {
      const head = view.state.selection.main.head;
      const line = view.state.doc.lineAt(head);
      return Decoration.set([proofreadEngagedLineDecoration.range(line.from)]);
    }
  },
  { decorations: (v) => v.decorations }
);

/**
 * Mobile-parity C3 — companion to `engagedLinePlugin` that paints
 * `.cm-proofread-engaged` on the matching `.cm-gutterElement` via CM6's
 * `gutterLineClass` facet. The line-decoration above only reaches DOM under
 * `.cm-content`; the ✦ spark lives in the sibling `.cm-gutters` subtree, so
 * a separate marker is required to escalate its opacity on touch viewports.
 *
 * `GutterMarker.elementClass` (per `@codemirror/view`) appends the class
 * directly to the gutter element — see docs for `gutterLineClass`:
 * markers must use `elementClass` only, no `toDOM`.
 */
class EngagedGutterMarker extends GutterMarker {
  elementClass = "cm-proofread-engaged";
}
const engagedGutterMarker = new EngagedGutterMarker();

const engagedGutterClassField = StateField.define<RangeSet<GutterMarker>>({
  create(state) {
    const head = state.selection.main.head;
    const line = state.doc.lineAt(head);
    return RangeSet.of([engagedGutterMarker.range(line.from)]);
  },
  update(value, tr) {
    if (!tr.selection && !tr.docChanged) return value;
    const head = tr.state.selection.main.head;
    const line = tr.state.doc.lineAt(head);
    return RangeSet.of([engagedGutterMarker.range(line.from)]);
  },
  provide: (f) => gutterLineClass.from(f),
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

  // PR #123 Finding #13 — defensive initial schedule so a pre-seeded
  // `looksGoodField` (state restoration, hot reload, `field.init(...)`) can't
  // leave the pill stuck. Unreachable from the app today but cheap insurance.
  rescheduleFromState();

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
    engagedLinePlugin,
    engagedGutterClassField,
    looksGoodDismisser,
    hunkActionsClickPlugin,
    popoverAnchorPub,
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
      // ---------- W3 per-hunk ✓ / ✕ floating toolbar ----------
      // Two-layer: outer wrapper is inline + relative + zero-size; inner
      // toolbar is absolute, floats above the line. This works regardless
      // of whether CM6's `.cm-line` is itself positioned.
      ".cm-proofread-hunk-actions": {
        position: "relative",
        display: "inline-block",
        width: "0",
        height: "0",
        verticalAlign: "baseline",
      },
      ".cm-proofread-hunk-actions-inner": {
        position: "absolute",
        top: "-26px",
        left: "0",
        display: "inline-flex",
        gap: "2px",
        opacity: "0",
        transition: "opacity 120ms ease",
        pointerEvents: "auto",
        zIndex: "10",
        whiteSpace: "nowrap",
      },
      ".cm-proofread-hunk-actions-inner > button": {
        width: "22px",
        height: "22px",
        borderRadius: "11px",
        fontSize: "12px",
        lineHeight: "1",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        border: "1px solid var(--border)",
        cursor: "pointer",
        padding: "0",
        fontWeight: "700",
        boxShadow: "var(--shadow-sm, 0 1px 2px rgba(0,0,0,0.08))",
      },
      ".cm-proofread-hunk-accept": {
        background: "oklch(from var(--success) l c h / 0.15)",
        color: "var(--success)",
      },
      ".cm-proofread-hunk-accept:hover": {
        background: "var(--success)",
        color: "var(--primary-foreground, white)",
      },
      ".cm-proofread-hunk-reject": {
        background: "oklch(from var(--destructive) l c h / 0.12)",
        color: "var(--destructive)",
      },
      ".cm-proofread-hunk-reject:hover": {
        background: "var(--destructive)",
        color: "var(--primary-foreground, white)",
      },
      ".cm-line:hover .cm-proofread-hunk-actions-inner, .cm-proofread-hunk-actions-inner:hover":
        {
          opacity: "1",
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
      // ---------- Mobile-parity C3 (M2 + M3) ----------
      // Touch viewport: persistent ✦ at 40% opacity on every paragraph,
      // 100% on the engaged paragraph (the one carrying the cursor); per-
      // span ✓/✕ mini-toolbar hidden except on the engaged paragraph, where
      // it's 32×32 to clear the 44px tap target via padding.
      "@media (hover: none) and (pointer: coarse)": {
        ".cm-proofread-spark": {
          opacity: "0.4",
          width: "32px",
          height: "32px",
          fontSize: "16px",
        },
        // C3 fix — the spark ✦ lives in `.cm-gutters > .cm-gutter >
        // .cm-gutterElement`, NOT under `.cm-content > .cm-line`. The
        // `engagedGutterClassField` (gutterLineClass facet) paints
        // `.cm-proofread-engaged` directly onto the matching gutter
        // element, so the selector targets it there instead of trying
        // to descend from `.cm-line`.
        ".cm-gutterElement.cm-proofread-engaged .cm-proofread-spark": {
          opacity: "1",
        },
        ".cm-proofread-hunk-actions-inner": {
          opacity: "0",
          pointerEvents: "none",
        },
        ".cm-line.cm-proofread-engaged .cm-proofread-hunk-actions-inner": {
          opacity: "1",
          pointerEvents: "auto",
        },
        ".cm-proofread-hunk-actions-inner > button": {
          width: "32px",
          height: "32px",
          borderRadius: "16px",
        },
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
