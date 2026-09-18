// @vitest-environment jsdom
/**
 * Spec 049 W6 / T-29 — verify W2's "Open in glossary" external-link
 * click-through now resolves cleanly to a selected entry in the
 * `GlossaryEditor` (W6) instead of 404-ing.
 *
 * Two halves:
 * 1. Static — `EntryDetail`'s inlay emits `href="/glossary?selectedId=<id>"`
 *    for the matched glossary entry (the link contract).
 * 2. Routing — `GlossaryEditor`, mounted with that same `selectedId` URL
 *    param, resolves to and selects the matched entry. Uses
 *    `fake-indexeddb` to seed `db.globalGlossary` + a stubbed
 *    `next/navigation` to drive the URL contract end-to-end.
 */

import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, waitFor } from "@testing-library/react";
import type { DictEntry, GlossaryEntry } from "@papia/text-core";

import { EntryDetail } from "@/components/Dictionary/EntryDetail";
import { GlossaryEditor } from "@/components/Glossary/GlossaryEditor";
import { db } from "@/lib/storage/db";
import { buildCrossRefIndex } from "@/lib/dictionary/cross-ref";
import { renderIntl } from "@/test/intl";

// next/navigation stubs — drive `?selectedId=` for the second half.
const replaceMock = vi.fn();
const pushMock = vi.fn();
let currentSearchParams = new URLSearchParams();
// Partial: next-intl's navigation (reached via GlossaryEntryModal's `Link`)
// also imports `redirect` and friends at module load.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: replaceMock, push: pushMock }),
  useSearchParams: () => currentSearchParams,
  usePathname: () => "/glossary",
}));

// AppHeader pulls in UserMenu → Clerk; stub it for this slice.
vi.mock("@/components/AppHeader", () => ({
  AppHeader: ({ title }: { title: string }) => <header>{title}</header>,
}));

function makeGlossaryEntry(
  overrides: Partial<GlossaryEntry> = {}
): GlossaryEntry {
  return {
    id: "gx_walk",
    source: "to walk",
    targets: ["anda"],
    policy: "must",
    context: "everyday motion verb",
    notes: undefined,
    ...overrides,
  };
}

function makeDictEntry(overrides: Partial<DictEntry> = {}): DictEntry {
  return {
    uid: "peace-corps:anda",
    headword: "anda",
    pos: "verb",
    dialects: ["common"],
    definitions: [
      { gloss: "to walk", targetLang: "en", pos: "verb", examples: [] },
    ],
    sourceId: "peace-corps",
    confidence: 1,
    ...overrides,
  };
}

beforeEach(async () => {
  // GlossaryEditor now mounts GlossaryEntryModal → useResponsiveModalShell →
  // useIsMobile, which calls window.matchMedia. JSDOM has no native impl.
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }))
  );
  document.body.replaceChildren();
  replaceMock.mockClear();
  pushMock.mockClear();
  currentSearchParams = new URLSearchParams();
  await db.globalGlossary.clear();
  await db.collections.clear();
  await db.collectionEntries.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

describe("Spec 049 T-29 — W2 'Open in glossary' link → W6 route", () => {
  it("EntryDetail emits the contract href to /glossary?selectedId=<id>", () => {
    const glossary = makeGlossaryEntry();
    const index = buildCrossRefIndex([glossary], [], []);
    const { getByText } = renderIntl(
      <EntryDetail
        entry={makeDictEntry()}
        correction={undefined}
        onSave={vi.fn()}
        crossRefIndex={index}
      />
    );

    const link = getByText("Open in glossary").closest("a");
    expect(link).not.toBeNull();
    expect(link?.getAttribute("href")).toBe(
      `/glossary?selectedId=${encodeURIComponent(glossary.id)}`
    );
  });

  it("GlossaryEditor selects the entry identified by ?selectedId=", async () => {
    const target = makeGlossaryEntry({
      id: "gx_walk",
      source: "to walk",
      targets: ["anda"],
    });
    const distractor = makeGlossaryEntry({
      id: "gx_run",
      source: "to run",
      targets: ["kore"],
      policy: "should",
    });
    await db.globalGlossary.bulkPut([target, distractor]);

    currentSearchParams = new URLSearchParams({ selectedId: target.id });

    const { findByTestId } = renderIntl(<GlossaryEditor />);

    // The detail pane carries `data-testid="glossary-detail-<id>"` only when
    // the matching entry is the selected one — verifies the URL→entry
    // resolution end-to-end.
    await waitFor(async () => {
      await findByTestId(`glossary-detail-${target.id}`);
    });
  });
});
