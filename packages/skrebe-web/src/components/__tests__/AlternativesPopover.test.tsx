// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";

import { AlternativesPopover } from "../AlternativesPopover";
import type { WordAlternative } from "@papia/text-core";
import { renderIntl } from "@/test/intl";

afterEach(cleanup);

const anchor = { top: 100, left: 40 };
// Query "dzê" is distinct from every row word, so the header chip / row words /
// preview never collide in text queries.
const family: WordAlternative[] = [
  { word: "fla", kind: "canonical" },
  { word: "konta", kind: "synonym" },
  { word: "papia", kind: "synonym" },
  { word: "dizê", kind: "dialect", dialect: "badiu" },
];

it("renders nothing when anchor is null", () => {
  const { container } = renderIntl(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={null}
      onInsert={() => {}}
      onClose={() => {}}
    />
  );
  expect(container.firstChild).toBeNull();
});

it("renders the header (eyebrow + query chip) and a flat list of rows", () => {
  renderIntl(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={() => {}}
      onClose={() => {}}
    />
  );
  expect(screen.getByText(/^alternatives$/i)).toBeTruthy(); // eyebrow
  expect(screen.getByText("dzê")).toBeTruthy(); // query chip
  expect(screen.getByText("fla")).toBeTruthy();
  expect(screen.getByText("konta")).toBeTruthy();
  expect(screen.getByText("dizê")).toBeTruthy();
});

it("labels each row's kind — dialect uses the bucket name, not the word 'dialect'", () => {
  renderIntl(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={() => {}}
      onClose={() => {}}
    />
  );
  expect(screen.getByText("canonical")).toBeTruthy();
  expect(screen.getAllByText("synonym")).toHaveLength(2);
  expect(screen.getByText("badiu")).toBeTruthy();
  expect(screen.queryByText("dialect")).toBeNull();
});

it("renders the required footer keyboard hint", () => {
  renderIntl(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={() => {}}
      onClose={() => {}}
    />
  );
  expect(screen.getByText(/move.*insert.*close/i)).toBeTruthy();
});

it("inserts the first item on Enter and the arrow-selected item after ArrowDown", () => {
  const onInsert = vi.fn();
  renderIntl(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={onInsert}
      onClose={() => {}}
    />
  );
  const list = screen.getByRole("listbox");
  fireEvent.keyDown(list, { key: "Enter" });
  expect(onInsert).toHaveBeenCalledWith(family[0]);
  fireEvent.keyDown(list, { key: "ArrowDown" });
  fireEvent.keyDown(list, { key: "Enter" });
  expect(onInsert).toHaveBeenCalledWith(family[1]);
});

it("inserts on click", () => {
  const onInsert = vi.fn();
  renderIntl(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={onInsert}
      onClose={() => {}}
    />
  );
  fireEvent.click(screen.getByText("konta"));
  expect(onInsert).toHaveBeenCalledWith(family[1]);
});

it("closes on Escape", () => {
  const onClose = vi.fn();
  renderIntl(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={() => {}}
      onClose={onClose}
    />
  );
  fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
  expect(onClose).toHaveBeenCalled();
});

it("previews case-preservation and displays rows capitalized when the query is capitalized", () => {
  const onInsert = vi.fn();
  const capFamily: WordAlternative[] = [
    { word: "txeu", kind: "canonical" },
    { word: "muintu", kind: "synonym" },
  ];
  renderIntl(
    <AlternativesPopover
      word="Tcheu"
      alternatives={capFamily}
      anchor={anchor}
      onInsert={onInsert}
      onClose={() => {}}
    />
  );
  // Rows preview the leading-capital form the insert will produce. "Txeu"
  // appears twice (the row + the footer preview, since row 0 is selected).
  expect(screen.getAllByText("Txeu").length).toBeGreaterThan(0);
  expect(screen.getByText("Muintu")).toBeTruthy();
  // …and the footer shows the "keeps Tcheu→Txeu" micro-preview.
  expect(screen.getByText(/keeps/i)).toBeTruthy();
  // onInsert still receives the raw (lowercase) alternative — casing is applied
  // downstream by insertAlternative, not by the presentational component.
  fireEvent.keyDown(screen.getByRole("listbox"), { key: "Enter" });
  expect(onInsert).toHaveBeenCalledWith(capFamily[0]);
});

it("shows the empty state (title + subline) with a collapsed footer", () => {
  renderIntl(
    <AlternativesPopover
      word="kumida"
      alternatives={[]}
      anchor={anchor}
      onInsert={() => {}}
      onClose={() => {}}
    />
  );
  expect(screen.getByText(/no alternatives/i)).toBeTruthy();
  expect(screen.getByText(/no synonyms or dialect variants/i)).toBeTruthy();
  expect(screen.queryByText(/insert/i)).toBeNull(); // footer collapses to "esc  close"
});
