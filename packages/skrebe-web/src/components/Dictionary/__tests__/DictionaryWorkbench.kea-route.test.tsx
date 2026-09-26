// @vitest-environment jsdom
/**
 * Spec 070 T-19 Defect 2 — `/kea/dictionary/new` must open the add-word modal.
 *
 * Under `localePrefix: "as-needed"`, next/navigation's `usePathname` returns
 * the *prefixed* path (`/kea/dictionary/new`); only next-intl's strips it.
 * The workbench compares against `"/dictionary/new"`, so taking `usePathname`
 * from `next/navigation` again leaves the modal shut for every /kea reader.
 * `locale-aware-navigation.test.ts` bans that import at the source level; this
 * render pins the behaviour, whichever way the pathname is obtained.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { DictionaryWorkbench } from "@/components/Dictionary/DictionaryWorkbench";

// What Next itself reports — prefixed. Overrides the global setup mock.
let nextPathname = "/kea/dictionary/new";
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => nextPathname,
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

// Keep the render to the pathname -> WordEntryModal wiring.
vi.mock("dexie-react-hooks", () => ({ useLiveQuery: () => undefined }));
vi.mock("@/components/AppHeader", () => ({ AppHeader: () => null }));
vi.mock("@/components/workbench/WorkbenchShell", () => ({
  WorkbenchShell: () => null,
}));
const entriesStub = vi.hoisted(() => ({
  entries: [],
  totalCount: 0,
  page: 1,
  pageCount: 1,
  pageSize: 50,
  setPage: () => {},
  setPageSize: () => {},
  filters: { search: "", pos: "", dialect: "", letter: "" },
  setFilters: () => {},
  providers: [],
  bundledProviders: [],
  collectionProviders: [],
  activeProvider: "peace-corps",
  setActiveProvider: () => {},
  corrections: [],
  getCorrectionForWord: () => undefined,
  selectedId: null,
  setSelectedId: () => {},
  checkedIds: new Set<string>(),
  toggleChecked: () => {},
  clearChecked: () => {},
  flagFilter: { review: false, ocr: false, nonalupec: false },
  setFlagFilter: () => {},
  progress: { clean: 0, needsReview: 0, cleanPct: 0, needsReviewPct: 0 },
  facets: {
    letters: new Set<string>(),
    posCounts: {},
    flagCounts: { needsReview: 0, ocrArtifact: 0, nonAlupec: 0 },
  },
  selectedEntry: null,
  selectedIndex: null,
  checkedEntries: [],
  nextEntry: () => {},
  prevEntry: () => {},
  setQuery: () => {},
  hiddenCount: 0,
  showHidden: () => {},
}));
vi.mock("@/hooks/useDictionaryEntries", () => ({
  useDictionaryEntries: () => entriesStub,
}));

beforeEach(() => {
  // jsdom has no matchMedia; desktop branch (the mobile branch never mounts
  // WordEntryModal).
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

describe("DictionaryWorkbench under /kea (spec 070 T-19 Defect 2)", () => {
  it("opens the add-word modal on /kea/dictionary/new", () => {
    nextPathname = "/kea/dictionary/new";
    renderIntl(<DictionaryWorkbench />, "kea");
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });

  it("keeps it closed on /kea/dictionary", () => {
    nextPathname = "/kea/dictionary";
    renderIntl(<DictionaryWorkbench />, "kea");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
