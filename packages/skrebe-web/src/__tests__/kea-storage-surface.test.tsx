// @vitest-environment jsdom
/**
 * Spec 070 Wave 2c — storage, migration and sidebar copy renders Kriolu under
 * `kea` (FR-006: "at least one test per wave renders a representative
 * component under `kea`").
 *
 * Like the 2a and 2b surface tests, this is not a translation test: it asserts
 * that the Wave 2c catalog is *read* — every expected string comes from
 * `CATALOGS.kea`, and nothing rendered is a raw key path or the English value.
 * Whether a Kriolu string says the right thing is T-18's review, not this file.
 *
 * `MigrationPrompt` is the subject because it is the only 2c surface that
 * exercises the two constructs a render test is the only proof of: an ICU
 * plural carrying rich text (`t.rich` with `<b>`), and interpolation into a
 * sentence (`{done} of {total}`). Its English original hand-rolled the plural
 * as `count === 1 ? "bundle" : "bundles"`, which no catalog could express.
 *
 * `StorageBar` and `BundleList` cover the flatter surfaces, and `BundleList`
 * additionally pins the one behavioural trap in this wave: its "Untitled"
 * fallback feeds the *search filter* as well as the row label, so a locale
 * that translated only the label would silently stop matching.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";

import { MigrationPrompt } from "@/components/storage/MigrationPrompt";
import { StorageModeBar } from "@/components/storage/StorageBar";
import { BundleList } from "@/components/sidebar/BundleList";
import { CATALOGS, renderIntl } from "@/test/intl";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const kea = CATALOGS.kea;
const en = CATALOGS.en;

/** A rendered string must not be a dotted catalog path. */
const KEY_PATH = /^[a-z][A-Za-z]*(\.[A-Za-z-]+)+$/;

const stubAdapter = () =>
  ({
    list: vi.fn(async () => []),
    load: vi.fn(async () => null),
    save: vi.fn(async () => {}),
    setArchived: vi.fn(async () => {}),
  }) as never;

describe("MigrationPrompt under kea", () => {
  function renderPrompt(bundleCount = 3) {
    return renderIntl(
      <MigrationPrompt
        idbAdapter={stubAdapter()}
        fsAdapter={stubAdapter()}
        bundleCount={bundleCount}
        onClose={vi.fn()}
      />,
      "kea"
    );
  }

  it("renders the dialog title and both actions from the kea catalog", () => {
    renderPrompt();

    expect(screen.getByText(kea.migration.title)).toBeTruthy();
    expect(screen.getByText(kea.migration.no)).toBeTruthy();

    // Not the English value, and not a raw key path.
    expect(screen.queryByText(en.migration.title)).toBeNull();
    expect(kea.migration.title).not.toMatch(KEY_PATH);
  });

  it("resolves the rich-text ICU plural rather than printing the pattern", () => {
    const { container } = renderPrompt(3);

    // `<b>` reached the DOM as a real element, so t.rich ran.
    const bold = container.querySelector("strong");
    expect(bold).not.toBeNull();
    expect(bold?.textContent).toBe("3");

    // No unresolved ICU syntax survived into the rendered output.
    expect(container.textContent).not.toContain("{count");
    expect(container.textContent).not.toContain("plural,");
    expect(container.textContent).not.toContain("<b>");
  });

  it("interpolates the count into the confirm action", () => {
    renderPrompt(7);
    const yes = kea.migration.yes.replace("{count}", "7");
    expect(screen.getByText(yes)).toBeTruthy();
    expect(yes).not.toContain("{count}");
  });
});

describe("StorageBar under kea", () => {
  it("labels the browser-storage switch from the kea catalog", () => {
    renderIntl(
      <StorageModeBar
        mode="fs"
        directoryName="papers"
        fsAvailable
        showArchived={false}
        onToggleShowArchived={vi.fn()}
        onSwitchToIdb={vi.fn()}
      />,
      "kea"
    );

    expect(screen.getByText(kea.storage.switchToBrowserStorage)).toBeTruthy();
    expect(screen.queryByText(en.storage.switchToBrowserStorage)).toBeNull();
    expect(screen.getByText(kea.storage.filesOnDisk)).toBeTruthy();
  });

  // The common case, not an edge: `SkrebeApp` only knows the folder's name
  // right after picking or reopening it, so coming back from the editor in
  // folder mode renders the fallback.
  it("renders the unnamed-folder fallback from the kea catalog", () => {
    renderIntl(
      <StorageModeBar
        mode="fs"
        fsAvailable
        showArchived={false}
        onToggleShowArchived={vi.fn()}
        onSwitchToIdb={vi.fn()}
      />,
      "kea"
    );

    expect(screen.getByText(kea.storage.folderFallback)).toBeTruthy();
    expect(screen.queryByText(en.storage.folderFallback)).toBeNull();
  });

  // Spec 070 T-19: these suffixes and the Reopen button were missed by T-17 and
  // rendered English under /kea, found in a browser rather than by a test.
  it("renders the storage suffix and the Reopen action from the kea catalog", () => {
    renderIntl(
      <StorageModeBar
        mode="idb"
        fsAvailable
        savedDirectoryName="papers"
        onReopenFolder={vi.fn()}
        showArchived={false}
        onToggleShowArchived={vi.fn()}
        onSwitchToIdb={vi.fn()}
      />,
      "kea"
    );

    expect(screen.getByText(kea.storage.savedToDevice)).toBeTruthy();
    expect(screen.queryByText(en.storage.savedToDevice)).toBeNull();

    const withName = (message: string) => message.replace("{name}", "papers");
    const reopen = screen.getByRole("button", {
      name: withName(kea.storage.reopenFolder),
    });
    expect(reopen.getAttribute("title")).toBe(
      withName(kea.storage.reopenFolderTitle)
    );
    // `textContent`, not `queryByText`: the button's text also carries the
    // aria-hidden emoji, so an exact-text English query would be null anyway.
    expect(reopen.textContent).not.toContain(withName(en.storage.reopenFolder));
    expect(reopen.textContent).not.toContain("{name}");
  });
});

describe("BundleList under kea", () => {
  const bundles = [
    { id: "a", title: "", updatedAt: 0 },
    { id: "b", title: "Karta", updatedAt: 0 },
  ] as never;

  it("renders the section header and search placeholder from the kea catalog", () => {
    renderIntl(
      <BundleList
        bundles={bundles}
        activeBundleId={null}
        onSelectBundle={vi.fn()}
      />,
      "kea"
    );

    expect(screen.getByText(kea.sidebar.drafts)).toBeTruthy();
    expect(
      screen.getByPlaceholderText(kea.sidebar.findTranslation)
    ).toBeTruthy();
  });

  it("filters on the translated fallback, not the English one", () => {
    // The regression this pins: the fallback title feeds the search filter as
    // well as the row label. Translating only the label leaves the filter
    // comparing against the English "Untitled", so a Kriolu user who searches
    // the Kriolu word they can actually see gets an empty list.
    //
    // Asserting the label alone would NOT catch that — it passes either way.
    // So this types into the box and asserts the row survives the filter.
    renderIntl(
      <BundleList
        bundles={bundles}
        activeBundleId={null}
        onSelectBundle={vi.fn()}
      />,
      "kea"
    );

    expect(screen.getByText(kea.common.untitled)).toBeTruthy();
    expect(screen.queryByText(en.common.untitled)).toBeNull();

    // Search the Kriolu fallback: the untitled row must survive, the other must not.
    fireEvent.change(screen.getByPlaceholderText(kea.sidebar.findTranslation), {
      target: { value: kea.common.untitled.slice(0, 4) },
    });

    expect(screen.getByText(kea.common.untitled)).toBeTruthy();
    expect(screen.queryByText("Karta")).toBeNull();
  });
});
