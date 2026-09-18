// @vitest-environment jsdom
/**
 * Spec 070 Wave 2b — the proofread surface and the composers render Kriolu
 * under `kea` (FR-006: "at least one test per wave renders a representative
 * component under `kea`").
 *
 * Like `kea-app-surface.test.tsx`, this is not a translation test: it asserts
 * that the Wave 2b catalog is *read* — every expected string comes from
 * `CATALOGS.kea`, and nothing rendered is a raw key path or the English
 * value. What a Kriolu string should say is T-16's review, not this file's.
 *
 * `ProposalRail` is the subject because it is the densest 2b surface: header,
 * bulk actions, cards, and the proofread chips — the strings a Kriolu user
 * reads most often (T-16's "rule-category chips" criterion). The composers
 * are here for the two constructs a render test is the only proof of: rich
 * text (`t.rich`) and an ICU-escaped apostrophe.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import type { DictEntry } from "@papia/text-core";

import { ProposalRail } from "@/components/proofread/ProposalRail";
import { GlossaryEntryModal } from "@/components/Dictionary/GlossaryEntryModal";
import { WordEntryModal } from "@/components/Dictionary/WordEntryModal";
import { AlternativesPopover } from "@/components/AlternativesPopover";
import type { ProofreadProposal } from "@/lib/proofread/types";
import { CATALOGS, renderIntl } from "@/test/intl";

// The composers pick `Modal` vs `BottomSheet` from `matchMedia` (768px);
// jsdom has none. Desktop, as in the composers' own suites.
beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const kea = CATALOGS.kea;
const en = CATALOGS.en;

/** A rendered string must not be a dotted catalog path. */
const KEY_PATH = /^[a-z][A-Za-z]*(\.[A-Za-z-]+)+$/;

function proposal(
  id: string,
  categories: ProofreadProposal["categories"],
  ruleIds: string[] = []
): ProofreadProposal {
  return {
    paragraphId: id,
    before: `${id}-before`,
    after: `${id}-after`,
    rationale: "",
    categories,
    ruleIds,
  };
}

describe("ProposalRail under kea", () => {
  function renderRail() {
    return renderIntl(
      <ProposalRail
        proposals={[
          proposal("a:0", ["orthography"], ["ALUPEC_TX_DIGRAPH"]),
          proposal("b:9", ["style"]),
        ]}
        anchors={{ "a:0": "#1", "b:9": "#2" }}
        getStatus={() => null}
        onClose={() => {}}
        onAcceptAll={() => {}}
        onRejectAll={() => {}}
        onAccept={() => {}}
        onIgnore={() => {}}
      />,
      "kea"
    );
  }

  it("renders the rail chrome in Kriolu", () => {
    renderRail();
    expect(screen.getByText(kea.panels.proofread)).toBeTruthy();
    expect(screen.getByText(kea.proofread.acceptAll)).toBeTruthy();
    expect(screen.getByText(kea.proofread.rejectAll)).toBeTruthy();
    expect(screen.getByLabelText(kea.proofread.rail.close)).toBeTruthy();
    expect(screen.queryByText(en.proofread.acceptAll)).toBeNull();
  });

  it("renders the proofread chips in Kriolu — rule-ID chips and category chips", () => {
    renderRail();
    expect(screen.getByText(kea.proofread.chips.digraph)).toBeTruthy();
    expect(screen.getByText(kea.proofread.chips.orthography)).toBeTruthy();
    expect(screen.getByText(kea.proofread.chips.style)).toBeTruthy();
    expect(screen.queryByText(en.proofread.chips.orthography)).toBeNull();
  });

  it("renders card actions in Kriolu, and no key paths anywhere", () => {
    const { container } = renderRail();
    expect(screen.getAllByText(kea.proofread.card.accept)).toHaveLength(2);
    expect(screen.getAllByText(kea.proofread.card.ignore)).toHaveLength(2);
    const texts = Array.from(container.querySelectorAll("*"))
      .flatMap((el) => [el.getAttribute("aria-label"), el.textContent])
      .filter((t): t is string => !!t)
      .map((t) => t.trim());
    expect(texts.filter((t) => KEY_PATH.test(t))).toEqual([]);
  });
});

describe("composers under kea", () => {
  const ENTRY: DictEntry = {
    uid: "peace-corps:kaza",
    headword: "kaza",
    definitions: [{ gloss: "house", targetLang: "en", pos: "noun" }],
    dialects: ["santiago"],
    sourceId: "peace-corps",
    pos: "noun",
  };

  it("GlossaryEntryModal's eyebrow keeps its quotes — the ICU apostrophe escape holds in both locales", () => {
    for (const locale of ["en", "kea"] as const) {
      const { container } = renderIntl(
        <GlossaryEntryModal
          open
          onClose={vi.fn()}
          mode="from-dictionary"
          context="dictionary"
          sourceEntry={ENTRY}
          effectiveEnglish="house"
          effectiveHeadword="kaza"
          existingGlossary={[]}
        />,
        locale
      );
      // `''` in the catalog is one literal apostrophe; a single `'` would
      // have quoted `{headword}` and printed the placeholder itself.
      expect(container.textContent).toContain("'kaza' · santiago");
      expect(container.textContent).not.toContain("{headword}");
      cleanup();
    }
  });

  it("GlossaryEntryModal renders its policy control and scope copy in Kriolu", () => {
    renderIntl(
      <GlossaryEntryModal
        open
        onClose={vi.fn()}
        mode="add"
        context="editor"
        showScopeToggle
        existingGlossary={[]}
      />,
      "kea"
    );
    expect(screen.getByText(kea.glossaryEntry.title.create)).toBeTruthy();
    expect(screen.getByText(kea.glossaryPolicy.must)).toBeTruthy();
    expect(screen.getByText(kea.glossaryEntry.scope.global)).toBeTruthy();
    expect(screen.getByLabelText(kea.ui.close)).toBeTruthy();
  });

  it("WordEntryModal renders rich text, POS labels, and its dialect list in Kriolu", () => {
    const { container } = renderIntl(
      <WordEntryModal
        open
        mode="add"
        context="editor"
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
      "kea"
    );
    // `t.rich` — the <strong> survives and holds the Kriolu flag name.
    const strong = container.querySelector("strong");
    expect(strong?.textContent).toBe(kea.dictionaryLabels.flag["needs-review"]);
    expect(screen.getByText(kea.dictionaryLabels.pos.noun)).toBeTruthy();
    expect(
      screen.getByText(kea.dictionaryLabels.dialect.sanpajudu)
    ).toBeTruthy();
    expect(screen.queryByText(en.dictionaryLabels.pos.noun)).toBeNull();
  });
});

describe("AlternativesPopover under kea", () => {
  it("names each alternative's kind with a catalog word, not the graph identifier", () => {
    renderIntl(
      <AlternativesPopover
        word="kumida"
        alternatives={[
          { word: "kume", kind: "synonym" },
          { word: "kumé", kind: "dialect", dialect: "common" },
        ]}
        anchor={{ top: 0, left: 0 }}
        onInsert={() => {}}
        onClose={() => {}}
      />,
      "kea"
    );
    expect(screen.getByText(kea.alternatives.kinds.synonym)).toBeTruthy();
    expect(screen.getByText(kea.alternatives.dialects.common)).toBeTruthy();
    expect(screen.queryByText("synonym")).toBeNull();
    expect(screen.queryByText("common")).toBeNull();
  });
});
