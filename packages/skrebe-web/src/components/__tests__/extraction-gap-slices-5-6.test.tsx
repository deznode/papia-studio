// @vitest-environment jsdom
/**
 * Spec 070 extraction gap — slices 5 and 6, plus the dictionary and glossary
 * panels folded into Wave 2a on 2026-09-13.
 *
 * Every component here renders on the 2a surface today, beside chrome that is
 * already Kriolu. Each case renders under `kea` and asserts two things: the
 * catalog's Kriolu is on screen, and the English the sweep recorded is not.
 * The negative half compares **exact** strings, never substrings — `Importa`
 * contains `Import`, and a substring check would pass on correct copy.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent } from "@testing-library/react";
import { createTranslator } from "next-intl";
import type { GlossaryEntry, Version } from "@papia/text-core";
import type { UserWord } from "@/lib/storage/db";
import { CATALOGS, renderIntl } from "@/test/intl";

const quota = vi.hoisted(() => ({
  value: null as { limit: number; remaining: number } | null,
  byok: false,
}));

vi.mock("@/lib/quota-store", () => ({ useQuota: () => quota.value }));
vi.mock("@/lib/api-key-store", () => ({
  hasAnyApiKey: () => quota.byok,
  removeAllApiKeys: vi.fn(),
}));
vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({ isLoaded: true, isSignedIn: false, user: null }),
  useClerk: () => ({}),
}));
vi.mock("@/hooks/useAvailableUpdates", () => ({
  useAvailableUpdates: () => [],
}));
vi.mock("@/hooks/useSavedCatalogUrl", () => ({
  useSavedCatalogUrl: () => "https://example.test/catalog.json",
}));

import { QuotaBadge } from "../UserMenu";
import { StartChooserTrigger } from "../StartChooser";
import { VersionRow } from "../VersionRow";
import { GlossaryPanel } from "../GlossaryPanel";
import { WordListPanel } from "../WordListPanel";

afterEach(() => {
  cleanup();
  quota.value = null;
  quota.byok = false;
});

const kea = <
  N extends
    | "userMenu"
    | "startChooser"
    | "glossaryPanel"
    | "glossaryPolicy"
    | "wordListPanel",
>(
  namespace: N
) => createTranslator({ locale: "kea", messages: CATALOGS.kea, namespace });

const noop = () => {};

/**
 * Every string a reader meets: visible text nodes plus the attributes that
 * carry copy. Exact values, so membership tests cannot match by accident.
 */
function surface(container: HTMLElement): string[] {
  const out: string[] = [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent?.trim();
    if (text) out.push(text);
  }
  for (const el of Array.from(container.querySelectorAll("*"))) {
    for (const attr of ["title", "aria-label", "placeholder"]) {
      const v = el.getAttribute(attr);
      if (v) out.push(v);
    }
  }
  return out;
}

function expectNoEnglish(container: HTMLElement, english: string[]) {
  const rendered = surface(container);
  expect(english.filter((s) => rendered.includes(s))).toEqual([]);
}

describe("slice 5 — app chrome", () => {
  it("QuotaBadge: unlimited badge reads the catalog", () => {
    quota.byok = true;
    const { container } = renderIntl(
      <QuotaBadge isAuthenticated={false} />,
      "kea"
    );
    expect(container.textContent).toBe(kea("userMenu")("quotaUnlimited"));
  });

  it("QuotaBadge: usage is one message, not an English period glued on", () => {
    quota.value = { limit: 10, remaining: 7 };
    const { container } = renderIntl(
      <QuotaBadge isAuthenticated={false} />,
      "kea"
    );
    expect(container.textContent).toBe(
      kea("userMenu")("quotaUsage", { used: 3, limit: 10, period: "hour" })
    );
    expect(container.textContent).not.toContain("this hour");
  });

  it("QuotaBadge: English output is unchanged", () => {
    quota.value = { limit: 10, remaining: 7 };
    const hour = renderIntl(<QuotaBadge isAuthenticated={false} />);
    expect(hour.container.textContent).toBe("3/10 this hour");
    cleanup();
    const day = renderIntl(<QuotaBadge isAuthenticated={true} />);
    expect(day.container.textContent).toBe("3/10 today");
  });

  it("StartChooserTrigger: the visible face matches its Kriolu name", () => {
    const { container } = renderIntl(
      <StartChooserTrigger onClick={noop} />,
      "kea"
    );
    expect(surface(container)).toContain(kea("startChooser")("newButton"));
    expectNoEnglish(container, ["New"]);
  });
});

describe("slice 6 — version rows", () => {
  const version = {
    id: "v1",
    timestamp: new Date(Date.now() - 300_000).toISOString(),
    message: "Draft one",
  } as Version;

  const row = () => (
    <VersionRow
      version={version}
      isSelected={false}
      onSelect={noop}
      onRename={noop}
      onRestore={noop}
      onDelete={noop}
    />
  );

  it("renders relative time in Kriolu, not a hand-built suffix", () => {
    const { container } = renderIntl(row(), "kea");
    expect(container.textContent).toContain("a ten 5 minutu");
    expect(container.textContent).not.toMatch(/\dm ago/);
  });

  it("renders full-word English relative time", () => {
    const { container } = renderIntl(row());
    expect(container.textContent).toContain("5 minutes ago");
  });
});

describe("GlossaryPanel under kea", () => {
  const t = kea("glossaryPanel");

  it("empty state, footer and actions read the catalog", () => {
    const { container } = renderIntl(
      <GlossaryPanel
        glossary={[]}
        isExpanded
        onToggleExpanded={noop}
        onAdd={noop}
        onEdit={noop}
        onDelete={noop}
        onImport={noop}
        onExport={noop}
      />,
      "kea"
    );
    const rendered = surface(container);
    expect(rendered).toContain(t("emptyTitle"));
    expect(rendered).toContain(t("addFirst"));
    expect(rendered).toContain(t("entryCount", { count: 0 }));
    expectNoEnglish(container, [
      "Add glossary entry",
      "No glossary entries",
      "Add terms to ensure consistent translation",
      "Add First Entry",
      "0 entries",
      "Import glossary",
      "Import",
      "Export glossary",
      "Export",
    ]);
  });

  it("rows translate policy, placeholder source, origin tooltip and actions", () => {
    const entries = [
      { id: "g1", source: "", targets: ["kasa"], policy: "must" },
      {
        id: "g2",
        source: "house",
        targets: ["kaza"],
        policy: "prefer",
        _origin: {
          kind: "preset",
          presetName: "Pack",
          installedVersion: "1.0.0",
          installedAt: Date.UTC(2026, 8, 12, 12),
        },
      },
    ] as unknown as GlossaryEntry[];
    const { container } = renderIntl(
      <GlossaryPanel
        glossary={entries}
        isExpanded
        embedded
        onToggleExpanded={noop}
        onAdd={noop}
        onEdit={noop}
        onDelete={noop}
        onImport={noop}
        onExport={noop}
      />,
      "kea"
    );
    const rendered = surface(container);
    expect(rendered).toContain(kea("glossaryPolicy")("must"));
    expect(rendered).toContain(t("anySource"));
    expect(rendered.some((s) => s.includes("12 Set 2026"))).toBe(true);
    expectNoEnglish(container, [
      "Must",
      "Prefer",
      "(any)",
      "Edit entry",
      "Delete entry",
      "2 entries",
    ]);
    expect(rendered.some((s) => s.includes("installed"))).toBe(false);
  });
});

describe("WordListPanel under kea", () => {
  const t = kea("wordListPanel");
  const panel = (words: UserWord[]) => (
    <WordListPanel
      words={words}
      isExpanded
      onToggleExpanded={noop}
      onAdd={noop}
      onEdit={noop}
      onDelete={noop}
      onImport={noop}
      onExport={noop}
    />
  );

  it("tabs, search, empty state and footer read the catalog", () => {
    const { container } = renderIntl(panel([]), "kea");
    const rendered = surface(container);
    expect(rendered).toContain(t("tabMyWords"));
    expect(rendered).toContain(t("emptyNone"));
    expect(rendered).toContain(t("wordCount", { count: 0 }));
    expectNoEnglish(container, [
      "Add word (Cmd+K)",
      "My Words",
      "Browse",
      "Search my words…",
      "No custom words yet",
      "Words you add are not flagged as errors",
      "Add First Word",
      "0 words",
      "Import dictionary",
      "Export dictionary",
      "Import",
      "Export",
    ]);
  });

  it("rows translate the dialect badge and row actions", () => {
    const words = [
      { id: "w1", word: "kasa", dialect: "common" },
    ] as unknown as UserWord[];
    const { container } = renderIntl(panel(words), "kea");
    const rendered = surface(container);
    expect(rendered).toContain(t("dialects.common"));
    expectNoEnglish(container, [
      "Common",
      "Edit word",
      "Delete word",
      "1 word",
    ]);
  });

  it("the browse tab's empty search reads the catalog", () => {
    const { container, getByText } = renderIntl(panel([]), "kea");
    fireEvent.click(getByText(t("tabBrowse")));
    expectNoEnglish(container, ["Search dictionary…"]);
    expect(surface(container)).toContain(t("searchDictionary"));
  });
});
