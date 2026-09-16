// @vitest-environment jsdom
/**
 * Spec 070 T-11 — the app surface actually renders Kriolu under `kea`.
 *
 * This closes the one acceptance criterion T-12 recorded as **blocked rather
 * than deferred**: "at least one 2a component rendered under `kea` asserting
 * Kriolu output". It could not be written at the time because there was no
 * Kriolu to assert — extraction (T-07…T-10) landed English keys and drafting
 * was gated on T-05's glossary rulings. T-11 supplies the copy, so the
 * criterion becomes satisfiable and is satisfied here.
 *
 * It is deliberately not a translation test. Nothing below asserts that a
 * given English string maps to a given Kriolu one — that judgement belongs to
 * T-13's native-speaker review, and encoding it here would only pin my
 * drafting choices in a place a reviewer does not look. What it asserts is the
 * property the wave could otherwise ship without: that the catalog is *read*,
 * that no rendered string is a raw dotted key path, and that the specific
 * failure `pending-translation.ts` measured — `panels.toggle` reaching a
 * user's screen where a word belongs — is closed.
 *
 * `PanelIconStrip` is the subject because it is the component that failure was
 * measured on. `MobileTabBar` is included because its labels are the only
 * panel names rendered as *visible text* rather than accessible names, which
 * is where FR-005's text-expansion criterion actually bites.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { renderIntl } from "@/test/intl";

// MobileTabBar drives its Marketplace overflow badge from `useAvailableUpdates`,
// which walks the Dexie stack through `useInstalledPresets` + `useCatalog`.
// Unmocked it rejects with `DatabaseClosedError: IndexedDB API missing` after
// the test body has already passed — an unhandled rejection that exits the run
// 1 while every assertion reports green. Mirrors the isolation the component's
// own suite established.
vi.mock("@/hooks/useAvailableUpdates", () => ({
  useAvailableUpdates: () => [],
}));
vi.mock("@/hooks/useSavedCatalogUrl", () => ({
  useSavedCatalogUrl: () => "https://example.test/catalog.json",
}));

import { PanelIconStrip } from "@/components/PanelIconStrip";
import { MobileTabBar } from "@/components/MobileTabBar";
import kea from "../../messages/kea.json";

afterEach(cleanup);

const stripProps = {
  activePanel: "none" as const,
  onTogglePanel: vi.fn(),
  issuesSummary: null,
  proofreadProposalCount: 0,
  versionCount: 0,
  reviewLogCount: 0,
  glossaryCount: 0,
  wordListCount: 0,
  translationMemoryCount: 0,
};

/**
 * A rendered string that still looks like `namespace.key` is next-intl's
 * missing-message fallback, not copy. Matching the shape rather than a fixed
 * list of keys means this keeps working as namespaces are added in 2b and 2c.
 */
const LOOKS_LIKE_A_KEY_PATH = /^[a-z][a-zA-Z]*(\.[a-zA-Z][a-zA-Z]*)+$/;

describe("app surface under `kea` (spec 070 T-11)", () => {
  it("labels every panel-strip button in Kriolu, not with a key path", () => {
    const { container } = renderIntl(<PanelIconStrip {...stripProps} />, "kea");

    const labels = Array.from(container.querySelectorAll("button"))
      .map((b) => b.getAttribute("aria-label") ?? "")
      .filter(Boolean);

    expect(labels).toHaveLength(7);
    // The exact failure pending-translation.ts recorded: aria-labels came back
    // as ["panels.toggleProofread", "panels.toggle", "panels.toggle", …].
    expect(labels.filter((l) => LOOKS_LIKE_A_KEY_PATH.test(l))).toEqual([]);

    // Read from the catalog rather than restated, so editing the copy fails
    // the test that depends on it — the harness's stated intent.
    expect(labels[0]).toBe(kea.panels.toggleProofread);
    expect(labels).toContain(
      kea.panels.toggle.replace("{panel}", kea.panels.issues)
    );
    expect(labels).toContain(
      kea.panels.toggle.replace("{panel}", kea.panels.tm)
    );
  });

  it("renders the strip in Kriolu, not in English", () => {
    const { container } = renderIntl(<PanelIconStrip {...stripProps} />, "kea");
    const labels = Array.from(container.querySelectorAll("button")).map(
      (b) => b.getAttribute("aria-label") ?? ""
    );
    // Guards the failure mode a key-path check alone would miss: a catalog
    // that resolves, but resolves to the English values.
    expect(labels).not.toContain("Toggle Proofread panel");
    expect(labels).not.toContain("Toggle Translation Memory");
  });

  it("shows Kriolu visible text on the mobile tab bar", () => {
    renderIntl(
      <MobileTabBar
        activePanel="none"
        onTogglePanel={vi.fn()}
        issuesSummary={null}
        proofreadProposalCount={0}
        versionCount={0}
        reviewLogCount={0}
        glossaryCount={0}
        wordListCount={0}
        translationMemoryCount={0}
      />,
      "kea"
    );

    // The four primary tabs render their label as visible text under the icon;
    // these are the strings FR-005's 375px expansion criterion applies to.
    for (const label of [
      kea.panels.proofread,
      kea.panels.issues,
      kea.panels.glossary,
      kea.panels.wordlist,
      kea.panels.more,
    ]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it("keeps the visible tab labels short enough for a 375px bar", () => {
    // Five tabs share the width; the English originals are the budget this
    // layout was built against, so a Kriolu label materially longer than the
    // longest English one is the signal to shorten the string (FR-005) rather
    // than to loosen the layout.
    const visible = [
      kea.panels.proofread,
      kea.panels.issues,
      kea.panels.glossary,
      kea.panels.wordlist,
      kea.panels.more,
    ];
    for (const label of visible) {
      expect(label.length).toBeLessThanOrEqual("Dictionary".length);
    }
  });
});
