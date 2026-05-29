// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import type { DictEntry } from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";
import { EntryDetail } from "../EntryDetail";

beforeEach(() => {
  document.body.replaceChildren();
});

function makeEntry(overrides: Partial<DictEntry> = {}): DictEntry {
  return {
    uid: "peace-corps:abu",
    headword: "abu",
    pos: "verb",
    dialects: ["common"],
    definitions: [
      { gloss: "to swallow", targetLang: "en", pos: "verb", examples: [] },
    ],
    sourceId: "peace-corps",
    confidence: 0,
    ...overrides,
  };
}

function makeCorrection(
  overrides: Partial<WordCorrection> = {}
): WordCorrection {
  return {
    id: "c1",
    sourceId: "peace-corps",
    originalWord: "abu",
    corrections: {},
    flags: ["needs-review"],
    createdAt: "2026-05-28T12:00:00.000Z",
    updatedAt: "2026-05-28T12:00:00.000Z",
    ...overrides,
  };
}

describe("EntryDetail — Mark resolved (spec 047 W7 follow-up #2)", () => {
  it("calls onMarkResolved when the button is clicked (virtual needs-review)", () => {
    const onMarkResolved = vi.fn();
    const { getByText } = render(
      <EntryDetail
        entry={makeEntry()}
        correction={undefined}
        onSave={vi.fn()}
        onMarkResolved={onMarkResolved}
      />
    );

    // confidence===0 with no correction → callout shows the virtual flag.
    fireEvent.click(getByText("Mark resolved →"));
    expect(onMarkResolved).toHaveBeenCalledTimes(1);
  });

  it("calls onMarkResolved when the button is clicked (explicit flags)", () => {
    const onMarkResolved = vi.fn();
    const { getByText } = render(
      <EntryDetail
        entry={makeEntry({ confidence: undefined })}
        correction={makeCorrection({ flags: ["non-alupec"] })}
        onSave={vi.fn()}
        onMarkResolved={onMarkResolved}
      />
    );

    fireEvent.click(getByText("Mark resolved →"));
    expect(onMarkResolved).toHaveBeenCalledTimes(1);
  });

  it("clears local flag chips on Mark-resolved for immediate UI feedback", () => {
    const onMarkResolved = vi.fn();
    const { getByText, container } = render(
      <EntryDetail
        entry={makeEntry({ confidence: undefined })}
        correction={makeCorrection({
          flags: ["needs-review", "non-alupec"],
        })}
        onSave={vi.fn()}
        onMarkResolved={onMarkResolved}
      />
    );

    const flagInputs = container.querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"]'
    );
    const checkedBefore = Array.from(flagInputs).filter((el) => el.checked);
    expect(checkedBefore.length).toBeGreaterThan(0);

    fireEvent.click(getByText("Mark resolved →"));

    const checkedAfter = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
    ).filter((el) => el.checked);
    expect(checkedAfter.length).toBe(0);
  });

  it("does not throw when onMarkResolved is omitted", () => {
    const { getByText } = render(
      <EntryDetail
        entry={makeEntry()}
        correction={undefined}
        onSave={vi.fn()}
      />
    );

    expect(() => fireEvent.click(getByText("Mark resolved →"))).not.toThrow();
  });
});
