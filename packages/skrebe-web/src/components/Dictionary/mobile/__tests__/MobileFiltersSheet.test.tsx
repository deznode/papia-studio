// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import type { DictMeta } from "@papia/text-core";
import { MobileFiltersSheet } from "../MobileFiltersSheet";
import type {
  DictionaryFacets,
  DictionaryFilters,
  FlagFilter,
} from "@/hooks/useDictionaryEntries";
import { DEFAULT_COLLECTION_ID } from "@/lib/storage/db";

beforeEach(() => {
  document.body.replaceChildren();
});

function makeMeta(overrides: Partial<DictMeta>): DictMeta {
  return {
    id: "x",
    name: "X",
    shortName: "X",
    entryCount: 0,
    license: "public-domain",
    ...overrides,
  };
}

const FILTERS: DictionaryFilters = {
  search: "",
  pos: "",
  dialect: "",
  letter: "",
};
const FLAG_FILTER: FlagFilter = {
  review: false,
  ocr: false,
  nonalupec: false,
};
const FACETS: DictionaryFacets = {
  letters: new Set<string>(),
  posCounts: {},
  flagCounts: { needsReview: 0, ocrArtifact: 0, nonAlupec: 0 },
};

const PC = makeMeta({
  id: "peace-corps",
  name: "Peace Corps",
  shortName: "PC",
  entryCount: 100,
});
const DEFAULT_COLLECTION = makeMeta({
  id: DEFAULT_COLLECTION_ID,
  name: "My words",
  shortName: "M",
  entryCount: 12,
  license: "user-contributed",
});
const FOGO = makeMeta({
  id: "col_fogo",
  name: "Fogo fieldwork",
  shortName: "F",
  entryCount: 47,
  license: "user-contributed",
});

describe("MobileFiltersSheet — My Collections section (spec 048 T-22)", () => {
  it("renders Dataset + My Collections + the dashed New-collection pill", () => {
    const onCreate = vi.fn();
    const onClose = vi.fn();
    const { getByText, getByLabelText } = render(
      <MobileFiltersSheet
        open
        onClose={onClose}
        bundledProviders={[PC]}
        collectionProviders={[DEFAULT_COLLECTION, FOGO]}
        activeProvider={DEFAULT_COLLECTION_ID}
        setActiveProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={59}
        onCreateCollection={onCreate}
      />
    );
    expect(getByText("Dataset")).toBeTruthy();
    expect(getByText("My Collections")).toBeTruthy();
    expect(getByText("Peace Corps")).toBeTruthy();
    expect(getByText("My words")).toBeTruthy();
    expect(getByText("Fogo fieldwork")).toBeTruthy();
    expect(getByLabelText("New collection")).toBeTruthy();
    fireEvent.click(getByLabelText("New collection"));
    expect(onCreate).toHaveBeenCalledTimes(1);
    // Sheet closes after firing the callback so the parent-mounted modal
    // takes focus — pre-fix this was the user-visible no-op symptom of the
    // spec 048 T-32 carry bug.
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("hides the dashed pill when onCreateCollection is undefined", () => {
    const { queryByLabelText } = render(
      <MobileFiltersSheet
        open
        onClose={vi.fn()}
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        setActiveProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={0}
      />
    );
    expect(queryByLabelText("New collection")).toBeNull();
  });

  it("renders the Import file pill when onImportCollection is wired and closes the sheet on tap", () => {
    const onImport = vi.fn();
    const onClose = vi.fn();
    const { getByLabelText } = render(
      <MobileFiltersSheet
        open
        onClose={onClose}
        bundledProviders={[PC]}
        collectionProviders={[DEFAULT_COLLECTION]}
        activeProvider={DEFAULT_COLLECTION_ID}
        setActiveProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={12}
        onImportCollection={onImport}
      />
    );
    expect(getByLabelText("Import file")).toBeTruthy();
    fireEvent.click(getByLabelText("Import file"));
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("hides the Import file pill when onImportCollection is undefined", () => {
    const { queryByLabelText } = render(
      <MobileFiltersSheet
        open
        onClose={vi.fn()}
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        setActiveProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={0}
      />
    );
    expect(queryByLabelText("Import file")).toBeNull();
  });

  it("selecting a collection chip stages it as the draftProvider (applies on CTA)", () => {
    const setActive = vi.fn();
    const onClose = vi.fn();
    const { getByText } = render(
      <MobileFiltersSheet
        open
        onClose={onClose}
        bundledProviders={[PC]}
        collectionProviders={[DEFAULT_COLLECTION, FOGO]}
        activeProvider="peace-corps"
        setActiveProvider={setActive}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={47}
      />
    );
    fireEvent.click(getByText("Fogo fieldwork"));
    // The chip selection is a draft; nothing committed yet.
    expect(setActive).not.toHaveBeenCalled();
    // Tapping the "Show N results" CTA commits.
    fireEvent.click(getByText(/Show 47 results/));
    expect(setActive).toHaveBeenCalledWith("col_fogo");
    expect(onClose).toHaveBeenCalled();
  });
});

describe("MobileFiltersSheet — translation-context toggles (spec-049 FR-005 mobile parity)", () => {
  it("renders a MiniToggle next to each writable collection when handler is wired", () => {
    const { getByLabelText } = render(
      <MobileFiltersSheet
        open
        onClose={vi.fn()}
        bundledProviders={[PC]}
        collectionProviders={[DEFAULT_COLLECTION, FOGO]}
        activeProvider={DEFAULT_COLLECTION_ID}
        setActiveProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={59}
        enabledTranslationContextIds={[]}
        onToggleTranslationContext={vi.fn()}
      />
    );
    expect(
      getByLabelText(/Enable My words as translation context/i)
    ).toBeTruthy();
    expect(
      getByLabelText(/Enable Fogo fieldwork as translation context/i)
    ).toBeTruthy();
  });

  it("does NOT render any toggle when handler is omitted", () => {
    const { queryByLabelText } = render(
      <MobileFiltersSheet
        open
        onClose={vi.fn()}
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        setActiveProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={0}
      />
    );
    expect(
      queryByLabelText(/Fogo fieldwork as translation context/i)
    ).toBeNull();
  });

  it("reflects checked state from enabledTranslationContextIds", () => {
    const { getByLabelText } = render(
      <MobileFiltersSheet
        open
        onClose={vi.fn()}
        bundledProviders={[PC]}
        collectionProviders={[DEFAULT_COLLECTION, FOGO]}
        activeProvider={DEFAULT_COLLECTION_ID}
        setActiveProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={59}
        enabledTranslationContextIds={["col_fogo"]}
        onToggleTranslationContext={vi.fn()}
      />
    );
    const fogoToggle = getByLabelText(
      /Disable Fogo fieldwork as translation context/i
    );
    expect(fogoToggle.getAttribute("aria-checked")).toBe("true");
    const defaultToggle = getByLabelText(
      /Enable My words as translation context/i
    );
    expect(defaultToggle.getAttribute("aria-checked")).toBe("false");
  });

  it("fires onToggleTranslationContext immediately on tap (no draft, no Apply)", () => {
    const onToggle = vi.fn();
    const setActive = vi.fn();
    const { getByLabelText } = render(
      <MobileFiltersSheet
        open
        onClose={vi.fn()}
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider={DEFAULT_COLLECTION_ID}
        setActiveProvider={setActive}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={47}
        enabledTranslationContextIds={[]}
        onToggleTranslationContext={onToggle}
      />
    );
    fireEvent.click(
      getByLabelText(/Enable Fogo fieldwork as translation context/i)
    );
    expect(onToggle).toHaveBeenCalledWith("col_fogo");
    // Toggle is single-source — does NOT bubble into the dataset draft.
    expect(setActive).not.toHaveBeenCalled();
  });

  it("renders the caption when handler is wired and ≥1 collection exists", () => {
    const { getByText } = render(
      <MobileFiltersSheet
        open
        onClose={vi.fn()}
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        setActiveProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={0}
        enabledTranslationContextIds={[]}
        onToggleTranslationContext={vi.fn()}
      />
    );
    expect(
      getByText(/Toggle a collection to use as translation context/i)
    ).toBeTruthy();
  });

  it("does NOT render the caption when no collections exist (avoids dangling tip)", () => {
    const { queryByText } = render(
      <MobileFiltersSheet
        open
        onClose={vi.fn()}
        bundledProviders={[PC]}
        collectionProviders={[]}
        activeProvider="peace-corps"
        setActiveProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        liveCount={0}
        enabledTranslationContextIds={[]}
        onToggleTranslationContext={vi.fn()}
      />
    );
    expect(
      queryByText(/Toggle a collection to use as translation context/i)
    ).toBeNull();
  });
});
