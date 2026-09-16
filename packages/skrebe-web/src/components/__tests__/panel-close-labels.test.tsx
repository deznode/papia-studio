// @vitest-environment jsdom
/**
 * Spec 070 extraction gap — the close affordance every panel header ends with.
 *
 * `PanelCloseButton`'s `label` defaults to the English literal "Collapse
 * panel" (`ui/PanelHeader.tsx`), and it reaches the user twice per render:
 * `PanelIconButton` puts it on both `title` and `aria-label`. Five of seven
 * call sites omit the prop and inherit that default, so a Kriolu reader gets
 * an English tooltip and an English accessible name on every panel.
 *
 * `panels.collapse` ("Fitxa painel {panel}") was drafted for exactly this and
 * has no caller — the key that fixes the defect already exists, in Kriolu.
 *
 * Expected strings are computed with next-intl's own resolver rather than by
 * hand-substituting `{panel}`, so a later ICU edit to the message keeps this
 * honest instead of failing on correct copy.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { renderIntl, CATALOGS } from "@/test/intl";
import type { ReviewLogStats } from "@papia/skrebe-editor";

import { IssuesPanel } from "../IssuesPanel";
import { ReviewLogPanel } from "../ReviewLogPanel";
import { VersionHistoryPanel } from "../VersionHistoryPanel";
import { WordListPanel } from "../WordListPanel";
import { GlossaryPanel } from "../GlossaryPanel";

afterEach(cleanup);

const t = createTranslator({
  locale: "kea",
  messages: CATALOGS.kea,
  namespace: "panels",
});

const noop = () => {};
const emptyStats = { total: 0, byType: {} } as ReviewLogStats;

/** Every accessible name rendered in the tree. */
function labels(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("[aria-label]")).map(
    (el) => el.getAttribute("aria-label") ?? ""
  );
}

const PANELS = [
  {
    name: "IssuesPanel",
    panelKey: "issues",
    render: () => (
      <IssuesPanel
        annotations={[]}
        summary={null}
        isExpanded
        onToggleExpanded={noop}
        onNavigateToIssue={noop}
        targetText=""
      />
    ),
  },
  {
    name: "ReviewLogPanel",
    panelKey: "reviewlog",
    render: () => (
      <ReviewLogPanel
        events={[]}
        filter="all"
        onFilterChange={noop}
        stats={emptyStats}
        isExpanded
        onToggleExpanded={noop}
      />
    ),
  },
  {
    name: "VersionHistoryPanel",
    panelKey: "history",
    render: () => (
      <VersionHistoryPanel
        versions={[]}
        selectedVersionId={null}
        targetDiff={null}
        sourceDiff={null}
        isExpanded
        onToggleExpanded={noop}
        onSelectVersion={noop}
        onCreateSnapshot={noop}
        onRenameVersion={noop}
        onRestoreVersion={noop}
        onDeleteVersion={noop}
      />
    ),
  },
  {
    name: "WordListPanel",
    panelKey: "wordlist",
    render: () => (
      <WordListPanel
        words={[]}
        isExpanded
        onToggleExpanded={noop}
        onAdd={noop}
        onEdit={noop}
        onDelete={noop}
        onImport={noop}
        onExport={noop}
      />
    ),
  },
  {
    name: "GlossaryPanel",
    panelKey: "glossary",
    render: () => (
      <GlossaryPanel
        glossary={[]}
        isExpanded
        onToggleExpanded={noop}
        onAdd={noop}
        onEdit={noop}
        onDelete={noop}
        onImport={noop}
        onExport={noop}
      />
    ),
  },
] as const;

describe("panel close buttons resolve their label from the catalog", () => {
  for (const { name, panelKey, render } of PANELS) {
    it(`${name} labels its close button in Kriolu`, () => {
      const { container } = renderIntl(render(), "kea");
      const rendered = labels(container);
      expect(rendered).not.toContain("Collapse panel");
      expect(rendered).toContain(t("collapse", { panel: t(panelKey) }));
    });
  }
});

const tPanels = t; // same namespace; named for readability below

/** Tag markup stripped, so a rich message can be compared as text. */
function plain(message: string): string {
  return message.replace(/<[^>]+>/g, "");
}

describe("panel footers resolve their keyboard hint from the catalog", () => {
  it("ReviewLogPanel prints a Kriolu verb, not 'toggle'", () => {
    const { container } = renderIntl(PANELS[1].render(), "kea");
    expect(container.textContent).toContain(tPanels("toggleHint"));
    expect(container.textContent).not.toContain("toggle");
  });

  it("VersionHistoryPanel prints a Kriolu verb, not 'toggle'", () => {
    const { container } = renderIntl(PANELS[2].render(), "kea");
    expect(container.textContent).toContain(tPanels("toggleHint"));
    expect(container.textContent).not.toContain("toggle");
  });
});

describe("version history empty state reads the catalog", () => {
  it("renders the Kriolu hint, not the English one", () => {
    const { container } = renderIntl(PANELS[2].render(), "kea");
    // No cast: the JSON import is precisely typed, and casting the whole
    // catalog to a nested string record is a lie — `hero.headingLines` is a
    // string array, which is exactly what tsc rejected.
    const expected = plain(CATALOGS.kea.versionHistory.emptyHint);
    expect(container.textContent).toContain(expected);
    expect(container.textContent).not.toContain("to save a version");
  });
});

describe("panel headers title themselves from the catalog", () => {
  it("WordListPanel renders the Kriolu panel name, not 'Dictionary'", () => {
    const { container } = renderIntl(PANELS[3].render(), "kea");
    expect(container.textContent).toContain(t("wordlist"));
    expect(container.textContent).not.toContain("Dictionary");
  });

  it("GlossaryPanel renders the Kriolu panel name, not 'Glossary'", () => {
    const { container } = renderIntl(PANELS[4].render(), "kea");
    expect(container.textContent).toContain(t("glossary"));
    expect(container.textContent).not.toContain("Glossary");
  });
});
