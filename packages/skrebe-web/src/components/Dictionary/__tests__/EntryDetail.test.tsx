// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent } from "@testing-library/react";
import type { DictEntry, GlossaryEntry } from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";
import { EntryDetail } from "../EntryDetail";
import { buildCrossRefIndex } from "@/lib/dictionary/cross-ref";
import { renderIntl } from "@/test/intl";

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
    const { getByText } = renderIntl(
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
    const { getByText } = renderIntl(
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
    const { getByText, container } = renderIntl(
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
    const { getByText } = renderIntl(
      <EntryDetail
        entry={makeEntry()}
        correction={undefined}
        onSave={vi.fn()}
      />
    );

    expect(() => fireEvent.click(getByText("Mark resolved →"))).not.toThrow();
  });
});

// ──────────────────────────────────────────────────────────────────────
// spec 049 T-08 — glossary inlay (matched + empty + hidden states)
//
// EntryDetail receives a `crossRefIndex` prop (deviation from plan: the plan
// proposed passing pre-computed `glossaryMatch`; we accept the index instead
// so the Risk-2 contract — "lookup uses post-correction effectiveEnglish, NOT
// raw entry.english" — is enforced INSIDE EntryDetail using its own
// `baseEnglish` source-of-truth, and is unit-testable here).
// ──────────────────────────────────────────────────────────────────────

function glossEntry(
  id: string,
  source: string,
  targets: string[],
  policy: GlossaryEntry["policy"] = "must"
): GlossaryEntry {
  return { id, source, targets, policy };
}

describe("EntryDetail — glossary inlay (spec 049 T-08)", () => {
  it("renders NO inlay when effectiveEnglish is empty (no gloss + no correction)", () => {
    const index = buildCrossRefIndex([], [], []);
    const { queryByText } = renderIntl(
      <EntryDetail
        entry={makeEntry({
          definitions: [
            { gloss: "", targetLang: "en", pos: "verb", examples: [] },
          ],
        })}
        correction={undefined}
        onSave={vi.fn()}
        crossRefIndex={index}
      />
    );
    expect(queryByText(/GLOSSARY POLICY/i)).toBeNull();
    expect(queryByText(/No glossary policy yet/i)).toBeNull();
  });

  it("renders the empty-state inlay when effectiveEnglish present but no match", () => {
    const index = buildCrossRefIndex([], [], []);
    const { getByText } = renderIntl(
      <EntryDetail
        entry={makeEntry()}
        correction={undefined}
        onSave={vi.fn()}
        crossRefIndex={index}
      />
    );
    expect(getByText(/No glossary policy yet/i)).toBeTruthy();
    const btn = getByText(/Create glossary policy/i).closest("button");
    expect(btn).not.toBeNull();
    // Disabled until W4 wires the modal.
    expect(btn!.hasAttribute("disabled")).toBe(true);
  });

  it("renders the matched-state inlay with G badge + PolicyChip + mono targets", () => {
    const glossary = [
      glossEntry("g1", "to swallow", ["nguli", "krenu"], "must"),
    ];
    const index = buildCrossRefIndex(glossary, [], []);
    const { getByText, getByLabelText } = renderIntl(
      <EntryDetail
        entry={makeEntry()}
        correction={undefined}
        onSave={vi.fn()}
        crossRefIndex={index}
      />
    );
    // GLOSSARY POLICY eyebrow + G badge (tooltip starts with "Glossary: <policy> → <targets>").
    expect(getByText(/GLOSSARY POLICY/i)).toBeTruthy();
    expect(getByLabelText(/Glossary: MUST/i)).toBeTruthy();
    // PolicyChip lg with "MUST".
    expect(getByText("MUST")).toBeTruthy();
    // Mono target tokens.
    expect(getByText("nguli")).toBeTruthy();
    expect(getByText("krenu")).toBeTruthy();
  });

  it("renders 'Open in glossary' link with href=/glossary?selectedId=<id>", () => {
    const glossary = [glossEntry("g1", "to swallow", ["nguli"], "should")];
    const index = buildCrossRefIndex(glossary, [], []);
    const { container } = renderIntl(
      <EntryDetail
        entry={makeEntry()}
        correction={undefined}
        onSave={vi.fn()}
        crossRefIndex={index}
      />
    );
    const link = container.querySelector('a[href="/glossary?selectedId=g1"]');
    expect(link).not.toBeNull();
  });

  // Spec 070 T-19: under `en` the prefixed and unprefixed URLs coincide, so
  // only a `kea` render can tell the locale-aware `Link` from the bare
  // `<a href>` it replaced, which sent a Kriolu reader to the English glossary.
  it("'Open in glossary' keeps the /kea prefix under kea", () => {
    const glossary = [glossEntry("g1", "to swallow", ["nguli"], "should")];
    const index = buildCrossRefIndex(glossary, [], []);
    const { container } = renderIntl(
      <EntryDetail
        entry={makeEntry()}
        correction={undefined}
        onSave={vi.fn()}
        crossRefIndex={index}
      />,
      "kea"
    );
    const link = container.querySelector(
      'a[href="/kea/glossary?selectedId=g1"]'
    );
    expect(link).not.toBeNull();
  });

  it("Risk 2: lookup uses correction-overridden English (effectiveEnglish), NOT raw entry.gloss", () => {
    // Glossary has an entry for the *corrected* English, NOT the raw entry gloss.
    const glossary = [
      glossEntry("g1", "edible insect", ["bitxu di kumeda"], "should"),
    ];
    const index = buildCrossRefIndex(glossary, [], []);
    const { getByText, queryByText } = renderIntl(
      <EntryDetail
        entry={makeEntry({
          definitions: [
            {
              gloss: "to swallow",
              targetLang: "en",
              pos: "verb",
              examples: [],
            },
          ],
        })}
        correction={makeCorrection({
          corrections: { english: "edible insect" },
          flags: [],
        })}
        onSave={vi.fn()}
        crossRefIndex={index}
      />
    );
    // Inlay is the MATCHED variant because correction.english → "edible insect"
    // matches glossary g1. If the lookup used raw entry.gloss ("to swallow"),
    // there would be no match and the empty state would render instead.
    expect(getByText("SHOULD")).toBeTruthy();
    expect(getByText("bitxu di kumeda")).toBeTruthy();
    expect(queryByText(/No glossary policy yet/i)).toBeNull();
  });

  it("does NOT render the inlay when crossRefIndex prop is undefined (workbench still loading)", () => {
    const { queryByText } = renderIntl(
      <EntryDetail
        entry={makeEntry()}
        correction={undefined}
        onSave={vi.fn()}
      />
    );
    expect(queryByText(/GLOSSARY POLICY/i)).toBeNull();
    expect(queryByText(/No glossary policy yet/i)).toBeNull();
  });
});
