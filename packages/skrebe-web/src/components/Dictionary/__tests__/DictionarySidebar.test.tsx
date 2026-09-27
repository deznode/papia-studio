// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent } from "@testing-library/react";
import type { DictMeta } from "@papia/text-core";
import { DictionarySidebar } from "../DictionarySidebar";
import type {
  DictionaryFacets,
  DictionaryFilters,
  FlagFilter,
} from "@/hooks/useDictionaryEntries";
import { DEFAULT_COLLECTION_ID } from "@/lib/storage/db";
import { renderIntl } from "@/test/intl";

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
  entryCount: 3196,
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

describe("DictionarySidebar — Datasets section (bundled)", () => {
  it("renders bundled providers with a read-only lock affordance", () => {
    const { getByText, getByLabelText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
      />
    );
    expect(getByText("Peace Corps")).toBeTruthy();
    expect(getByLabelText(/Read-only — bundled dataset/i)).toBeTruthy();
  });

  it("calls onSelectProvider when a bundled row is clicked", () => {
    const onSelect = vi.fn();
    const { getByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[]}
        activeProvider="peace-corps"
        onSelectProvider={onSelect}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
      />
    );
    fireEvent.click(getByText("Peace Corps"));
    expect(onSelect).toHaveBeenCalledWith("peace-corps");
  });
});

describe("DictionarySidebar — My Collections section", () => {
  it("renders the dashed CTA when no collections exist (FR-007)", () => {
    const onCreate = vi.fn();
    const { getByText, queryByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={onCreate}
      />
    );
    expect(getByText("My Collections")).toBeTruthy();
    expect(getByText("New collection")).toBeTruthy();
    expect(queryByText("My words")).toBeNull();
    fireEvent.click(getByText("New collection"));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it("renders a NavRow per collection with name + count + default tag", () => {
    const { getByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[DEFAULT_COLLECTION, FOGO]}
        activeProvider={DEFAULT_COLLECTION_ID}
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
      />
    );
    expect(getByText("My words")).toBeTruthy();
    expect(getByText("Fogo fieldwork")).toBeTruthy();
    // Default tag pill is visible only on the default row
    expect(getByText("default")).toBeTruthy();
  });

  it("opens the kebab menu and surfaces Rename / Export CSV / Export JSON / Delete on a non-default row", () => {
    const onRename = vi.fn();
    const onExport = vi.fn();
    const onDelete = vi.fn();
    const { getByLabelText, getByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
        onRenameCollection={onRename}
        onExportCollection={onExport}
        onDeleteCollection={onDelete}
      />
    );
    fireEvent.click(getByLabelText("Fogo fieldwork actions"));
    expect(getByText("Rename")).toBeTruthy();
    expect(getByText("Export CSV")).toBeTruthy();
    expect(getByText("Export JSON")).toBeTruthy();
    fireEvent.click(getByText("Rename"));
    expect(onRename).toHaveBeenCalledWith("col_fogo");
  });

  it("forwards the format argument when Export CSV / JSON are clicked", () => {
    const onExport = vi.fn();
    const { getByLabelText, getByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
        onExportCollection={onExport}
      />
    );
    fireEvent.click(getByLabelText("Fogo fieldwork actions"));
    fireEvent.click(getByText("Export CSV"));
    expect(onExport).toHaveBeenLastCalledWith("col_fogo", "csv");

    fireEvent.click(getByLabelText("Fogo fieldwork actions"));
    fireEvent.click(getByText("Export JSON"));
    expect(onExport).toHaveBeenLastCalledWith("col_fogo", "json");
  });

  it("renders the Bundle export item beneath Export JSON (spec-049 T-21)", () => {
    const { getByLabelText, getByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
        onExportCollection={vi.fn()}
      />
    );
    fireEvent.click(getByLabelText("Fogo fieldwork actions"));
    expect(getByText("Bundle (collection + glossary)")).toBeTruthy();
    expect(getByText(".papia-preset.json")).toBeTruthy();
  });

  it("Bundle export forwards format 'bundle' to onExportCollection (spec-049 T-21)", () => {
    const onExport = vi.fn();
    const { getByLabelText, getByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
        onExportCollection={onExport}
      />
    );
    fireEvent.click(getByLabelText("Fogo fieldwork actions"));
    fireEvent.click(getByText("Bundle (collection + glossary)"));
    expect(onExport).toHaveBeenLastCalledWith("col_fogo", "bundle");
  });

  it("Bundle item is disabled with tooltip when glossaryEmpty=true (spec-049 FR-007 AC)", () => {
    const onExport = vi.fn();
    const { getByLabelText, getByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
        onExportCollection={onExport}
        glossaryEmpty
      />
    );
    fireEvent.click(getByLabelText("Fogo fieldwork actions"));
    const bundleRow = getByText("Bundle (collection + glossary)").closest(
      '[role="menuitem"]'
    );
    expect(bundleRow).toBeTruthy();
    expect(bundleRow?.getAttribute("aria-disabled")).toBe("true");
    expect(bundleRow?.getAttribute("title")).toBe(
      "Add at least one glossary entry first"
    );
    // Clicking the disabled row does NOT fire onExportCollection.
    fireEvent.click(bundleRow as Element);
    expect(onExport).not.toHaveBeenCalled();
  });

  it("renders Delete as disabled (with default badge) for the default collection", () => {
    const onDelete = vi.fn();
    const { getByLabelText, getAllByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[DEFAULT_COLLECTION]}
        activeProvider={DEFAULT_COLLECTION_ID}
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
        onDeleteCollection={onDelete}
      />
    );
    fireEvent.click(getByLabelText("My words actions"));
    // "Delete" text appears, but it's an aria-disabled <div role="menuitem">
    const deleteRow = getAllByText("Delete")[0]?.closest('[role="menuitem"]');
    expect(deleteRow).toBeTruthy();
    expect(deleteRow?.getAttribute("aria-disabled")).toBe("true");
    // Clicking the row text shouldn't bubble to a delete handler call.
    fireEvent.click(deleteRow as Element);
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("Delete on a non-default row fires onDeleteCollection with id", () => {
    const onDelete = vi.fn();
    const { getByLabelText, getByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
        onDeleteCollection={onDelete}
      />
    );
    fireEvent.click(getByLabelText("Fogo fieldwork actions"));
    fireEvent.click(getByText("Delete"));
    expect(onDelete).toHaveBeenCalledWith("col_fogo");
  });

  it("selecting a collection row calls onSelectProvider with id", () => {
    const onSelect = vi.fn();
    const { getByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={onSelect}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
      />
    );
    fireEvent.click(getByText("Fogo fieldwork"));
    expect(onSelect).toHaveBeenCalledWith("col_fogo");
  });

  it("renders the section header '+' button only when onCreateCollection is provided", () => {
    const { queryByLabelText, rerender } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
      />
    );
    expect(queryByLabelText("New collection")).toBeNull();

    rerender(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
      />
    );
    expect(queryByLabelText("New collection")).toBeTruthy();
  });
});

describe("DictionarySidebar — translation-context toggles (spec-049 FR-005)", () => {
  it("renders a MiniToggle on each writable collection row when handler is wired", () => {
    const { getByLabelText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[DEFAULT_COLLECTION, FOGO]}
        activeProvider={DEFAULT_COLLECTION_ID}
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        onCreateCollection={vi.fn()}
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

  it("does NOT render a MiniToggle on bundled rows even when handler is wired", () => {
    const { queryByLabelText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        enabledTranslationContextIds={[]}
        onToggleTranslationContext={vi.fn()}
      />
    );
    expect(queryByLabelText(/Peace Corps as translation context/i)).toBeNull();
  });

  it("does NOT render any MiniToggle when onToggleTranslationContext is absent", () => {
    const { queryByLabelText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
      />
    );
    expect(
      queryByLabelText(/Fogo fieldwork as translation context/i)
    ).toBeNull();
  });

  it("reflects checked state from enabledTranslationContextIds", () => {
    const { getByLabelText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[DEFAULT_COLLECTION, FOGO]}
        activeProvider={DEFAULT_COLLECTION_ID}
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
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

  it("fires onToggleTranslationContext(id) when the switch is clicked", () => {
    const onToggle = vi.fn();
    const { getByLabelText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider={DEFAULT_COLLECTION_ID}
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        enabledTranslationContextIds={[]}
        onToggleTranslationContext={onToggle}
      />
    );
    fireEvent.click(
      getByLabelText(/Enable Fogo fieldwork as translation context/i)
    );
    expect(onToggle).toHaveBeenCalledWith("col_fogo");
  });

  it("toggle click does not bubble to row select", () => {
    const onSelect = vi.fn();
    const onToggle = vi.fn();
    const { getByLabelText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider={DEFAULT_COLLECTION_ID}
        onSelectProvider={onSelect}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        enabledTranslationContextIds={[]}
        onToggleTranslationContext={onToggle}
      />
    );
    fireEvent.click(
      getByLabelText(/Enable Fogo fieldwork as translation context/i)
    );
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("renders the FR-005 caption when handler is wired (under My Collections)", () => {
    const { getByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
        enabledTranslationContextIds={[]}
        onToggleTranslationContext={vi.fn()}
      />
    );
    expect(
      getByText(/Toggle a collection to use as translation context/i)
    ).toBeTruthy();
  });

  it("does NOT render the caption when no handler is wired", () => {
    const { queryByText } = renderIntl(
      <DictionarySidebar
        bundledProviders={[PC]}
        collectionProviders={[FOGO]}
        activeProvider="peace-corps"
        onSelectProvider={vi.fn()}
        filters={FILTERS}
        setFilters={vi.fn()}
        flagFilter={FLAG_FILTER}
        setFlagFilter={vi.fn()}
        facets={FACETS}
      />
    );
    expect(
      queryByText(/Toggle a collection to use as translation context/i)
    ).toBeNull();
  });
});
