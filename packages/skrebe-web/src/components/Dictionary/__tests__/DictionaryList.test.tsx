// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import type { DictEntry, GlossaryEntry } from "@papia/text-core";
import { DictionaryList } from "../DictionaryList";
import { buildCrossRefIndex } from "@/lib/dictionary/cross-ref";

beforeEach(() => {
  document.body.replaceChildren();
});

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

function renderList(overrides: {
  entries?: DictEntry[];
  crossRefIndex?: ReturnType<typeof buildCrossRefIndex> | null;
  getCorrectionForWord?: (word: string) => undefined;
}) {
  const entries = overrides.entries ?? [entry()];
  return render(
    <DictionaryList
      entries={entries}
      totalCount={entries.length}
      appliedQuery=""
      letter=""
      selectedId={null}
      onSelect={vi.fn()}
      setQuery={vi.fn()}
      getCorrectionForWord={overrides.getCorrectionForWord ?? (() => undefined)}
      page={0}
      pageCount={1}
      pageSize={50}
      setPage={vi.fn()}
      checkedIds={new Set()}
      onToggleCheck={vi.fn()}
      crossRefIndex={overrides.crossRefIndex}
    />
  );
}

describe("DictionaryList — legend + per-row G badge (spec 049 T-09)", () => {
  it("renders the list-header legend exactly once when crossRefIndex is provided", () => {
    const index = buildCrossRefIndex([], [], []);
    const { getAllByLabelText, getByText } = renderList({
      crossRefIndex: index,
    });
    expect(getAllByLabelText("Legend")).toHaveLength(1);
    expect(getByText(/glossary link/i)).toBeTruthy();
  });

  it("does NOT render the legend when crossRefIndex is null (livequery loading)", () => {
    const { queryByLabelText } = renderList({ crossRefIndex: null });
    expect(queryByLabelText("Legend")).toBeNull();
  });

  it("does NOT render the legend when crossRefIndex is undefined", () => {
    const { queryByLabelText } = renderList({});
    expect(queryByLabelText("Legend")).toBeNull();
  });

  it("passes per-row glossaryMatch derived from the row's English gloss (FR-001 happy path)", () => {
    const index = buildCrossRefIndex(
      [gloss("g1", "to swallow", ["nguli"], "must")],
      [],
      []
    );
    const { container } = renderList({ crossRefIndex: index });
    // The row should render a G badge with the matched policy/target.
    const badge = container.querySelector(
      '[aria-label="Glossary: MUST → nguli"]'
    );
    expect(badge).not.toBeNull();
  });

  it("Risk 2: per-row lookup uses correction-overridden English, NOT raw gloss", () => {
    const index = buildCrossRefIndex(
      [gloss("g1", "edible insect", ["bitxu di kumeda"], "avoid")],
      [],
      []
    );
    const { container } = renderList({
      crossRefIndex: index,
      getCorrectionForWord: ((word: string) =>
        word === "abu"
          ? ({
              id: "c1",
              sourceId: "peace-corps",
              originalWord: "abu",
              corrections: { english: "edible insect" },
              flags: [],
              createdAt: "2026-05-30T00:00:00.000Z",
              updatedAt: "2026-05-30T00:00:00.000Z",
            } as never)
          : undefined) as never,
    });
    const badge = container.querySelector(
      '[aria-label="Glossary: AVOID → bitxu di kumeda"]'
    );
    expect(badge).not.toBeNull();
  });

  it("renders NO badge per row when there is no glossary match", () => {
    const index = buildCrossRefIndex(
      [gloss("g1", "totally unrelated", ["xyz"])],
      [],
      []
    );
    const { container } = renderList({ crossRefIndex: index });
    const badge = container.querySelector('[aria-label^="Glossary: "]');
    expect(badge).toBeNull();
  });
});
