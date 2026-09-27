// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, act } from "@testing-library/react";
import type { DictEntry, GlossaryEntry } from "@papia/text-core";
import { DictionaryListRow } from "../DictionaryListRow";
import { renderIntl } from "@/test/intl";

beforeEach(() => {
  // Manual DOM reset between tests — @testing-library/react's automatic
  // cleanup is not wired up at the global config layer in this package.
  document.body.replaceChildren();
});

/**
 * Row-level G-badge tests for spec 049 T-09.
 *
 * Layout invariant under test (per task description):
 *   [checkbox] [word] [pos italic] [G badge?] [flag dot?] [english →]
 *
 * The G badge sits between POS and flag dot. Tooltip carries
 * `Glossary: <policy> → <targets>`. Reactivity to prop changes is the
 * structural live-update contract — when the parent (DictionaryList)
 * derives a new match from `useCrossRefIndex`, the row re-renders.
 */

function entry(overrides: Partial<DictEntry> = {}): DictEntry {
  return {
    uid: "peace-corps:abu",
    headword: "abu",
    pos: "verb",
    dialects: ["common"],
    definitions: [
      { gloss: "to swallow", targetLang: "en", pos: "verb", examples: [] },
    ],
    sourceId: "peace-corps",
    confidence: 1,
    ...overrides,
  };
}

function gloss(
  id: string,
  source: string,
  targets: string[],
  policy: GlossaryEntry["policy"] = "must"
): GlossaryEntry {
  return { id, source, targets, policy };
}

function renderRow(extras: {
  glossaryMatch?: GlossaryEntry | null;
  hasFlag?: boolean;
}) {
  return renderIntl(
    <DictionaryListRow
      entry={entry()}
      selected={false}
      checked={false}
      hasFlag={extras.hasFlag ?? false}
      bulkMode={false}
      onSelect={vi.fn()}
      onToggleCheck={vi.fn()}
      glossaryMatch={extras.glossaryMatch}
    />
  );
}

describe("DictionaryListRow — G badge (spec 049 T-09)", () => {
  it("renders the G badge when `glossaryMatch` is truthy", () => {
    const match = gloss("g1", "to swallow", ["nguli", "krenu"], "must");
    const { getByLabelText } = renderRow({ glossaryMatch: match });
    expect(getByLabelText(/Glossary: MUST/i)).toBeTruthy();
  });

  it("does NOT render the G badge when `glossaryMatch` is null", () => {
    const { queryByLabelText } = renderRow({ glossaryMatch: null });
    expect(queryByLabelText(/Glossary:/i)).toBeNull();
  });

  it("does NOT render the G badge when `glossaryMatch` is undefined (workbench still loading)", () => {
    const { queryByLabelText } = renderIntl(
      <DictionaryListRow
        entry={entry()}
        selected={false}
        checked={false}
        hasFlag={false}
        bulkMode={false}
        onSelect={vi.fn()}
        onToggleCheck={vi.fn()}
      />
    );
    expect(queryByLabelText(/Glossary:/i)).toBeNull();
  });

  it("G badge tooltip carries policy + targets (joined comma-space)", () => {
    const match = gloss("g1", "to swallow", ["nguli", "krenu"], "should");
    const { getByLabelText } = renderRow({ glossaryMatch: match });
    const badge = getByLabelText(/Glossary: SHOULD → nguli, krenu/i);
    expect(badge).toBeTruthy();
  });

  it("renders the G badge AFTER the POS label and BEFORE the flag dot (DOM order)", () => {
    const match = gloss("g1", "to swallow", ["nguli"], "must");
    const { container, getByLabelText } = renderRow({
      glossaryMatch: match,
      hasFlag: true,
    });

    // Find POS, G badge, and flag dot in the same parent.
    const pos = container.querySelector("span.italic");
    const badge = getByLabelText(/Glossary:/i);
    const flagDot = container.querySelector('[aria-label="Flagged"]');

    expect(pos).not.toBeNull();
    expect(badge).not.toBeNull();
    expect(flagDot).not.toBeNull();

    // Build a comparator using compareDocumentPosition.
    const posBeforeBadge =
      pos!.compareDocumentPosition(badge) & Node.DOCUMENT_POSITION_FOLLOWING;
    const badgeBeforeFlag =
      badge.compareDocumentPosition(flagDot!) &
      Node.DOCUMENT_POSITION_FOLLOWING;
    expect(posBeforeBadge).toBeTruthy();
    expect(badgeBeforeFlag).toBeTruthy();
  });

  it("re-renders reactively when `glossaryMatch` prop changes (parent-derived)", () => {
    const baseProps = {
      entry: entry(),
      selected: false,
      checked: false,
      hasFlag: false,
      bulkMode: false,
      onSelect: vi.fn(),
      onToggleCheck: vi.fn(),
    };
    const { queryByLabelText, rerender } = renderIntl(
      <DictionaryListRow {...baseProps} glossaryMatch={null} />
    );
    expect(queryByLabelText(/Glossary:/i)).toBeNull();

    const match = gloss("g1", "to swallow", ["nguli"], "must");
    rerender(<DictionaryListRow {...baseProps} glossaryMatch={match} />);
    expect(queryByLabelText(/Glossary:/i)).not.toBeNull();
  });
});

/**
 * Row-kebab tests for spec 049 T-18 / FR-004.
 *
 * The kebab is invisible until `onCreateGlossaryPolicy` is wired by the
 * parent (DictionaryList → DictionaryWorkbench). When wired, clicking the
 * kebab toggles a single-item menu; the item invokes the handler unless
 * `hasEffectiveEnglish` is false, in which case it stays disabled with a
 * tooltip.
 */
describe("DictionaryListRow — row kebab (spec 049 T-18)", () => {
  function baseProps() {
    return {
      entry: entry(),
      selected: false,
      checked: false,
      hasFlag: false,
      bulkMode: false,
      onSelect: vi.fn(),
      onToggleCheck: vi.fn(),
    };
  }

  it("does NOT render the kebab when onCreateGlossaryPolicy is undefined", () => {
    const { queryByLabelText } = renderIntl(
      <DictionaryListRow {...baseProps()} />
    );
    expect(queryByLabelText(/Actions for /i)).toBeNull();
  });

  it("renders the kebab and opens the menu on click", () => {
    const { getByLabelText, queryByRole } = renderIntl(
      <DictionaryListRow {...baseProps()} onCreateGlossaryPolicy={vi.fn()} />
    );
    expect(queryByRole("menu")).toBeNull();
    fireEvent.click(getByLabelText(/Actions for /i));
    expect(queryByRole("menu")).not.toBeNull();
  });

  it("menu item invokes onCreateGlossaryPolicy and closes the menu", () => {
    const onCreate = vi.fn();
    const { getByLabelText, getByText, queryByRole } = renderIntl(
      <DictionaryListRow {...baseProps()} onCreateGlossaryPolicy={onCreate} />
    );
    fireEvent.click(getByLabelText(/Actions for /i));
    act(() => {
      fireEvent.click(getByText("Create glossary policy"));
    });
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(queryByRole("menu")).toBeNull();
  });

  it("menu item is disabled with tooltip when hasEffectiveEnglish=false", () => {
    const onCreate = vi.fn();
    const { getByLabelText, getByText } = renderIntl(
      <DictionaryListRow
        {...baseProps()}
        onCreateGlossaryPolicy={onCreate}
        hasEffectiveEnglish={false}
      />
    );
    fireEvent.click(getByLabelText(/Actions for /i));
    const item = getByText("Create glossary policy").closest(
      "button"
    ) as HTMLButtonElement;
    expect(item.disabled).toBe(true);
    expect(item.getAttribute("title")).toBe("Add an English gloss first");

    fireEvent.click(item);
    expect(onCreate).not.toHaveBeenCalled();
  });
});
