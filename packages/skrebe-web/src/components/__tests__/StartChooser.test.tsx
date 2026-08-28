// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { ChoiceCard, StartChooser, startCopyKeyForMode } from "../StartChooser";
import en from "../../../messages/en.json";
import type { StorageMode } from "@/components/storage/StorageModeProvider";

/** The sentence the app will actually render for `mode`, via the real catalog. */
function startCopyFor(mode: StorageMode): string {
  return en.startChooser[startCopyKeyForMode(mode)];
}

/**
 * Tests for the W7 §10b "Start a document" chooser. The behaviors that
 * matter most here are the explicit two-option mode pick — body click +
 * Esc + onPick payload + secondary footer routing.
 */
describe("ChoiceCard", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  it("renders the monolingual card with the canonical title + description", () => {
    const { getByTestId, getByText } = renderIntl(
      <ChoiceCard mode="monolingual" onPick={() => {}} />
    );
    expect(getByTestId("choice-mono")).toBeTruthy();
    expect(getByText("Kriolu draft")).toBeTruthy();
    expect(getByText(/Write and polish Kriolu directly/i)).toBeTruthy();
  });

  it("renders the bilingual card with the canonical title + description", () => {
    const { getByTestId, getByText } = renderIntl(
      <ChoiceCard mode="bilingual" onPick={() => {}} />
    );
    expect(getByTestId("choice-bilingual")).toBeTruthy();
    expect(getByText("English → Kriolu translation")).toBeTruthy();
    expect(getByText(/draft the Kriolu beside it/i)).toBeTruthy();
  });

  it("fires onPick with the exact bundle mode", () => {
    const onPick = vi.fn();
    const { getByTestId } = renderIntl(
      <ChoiceCard mode="bilingual" onPick={onPick} />
    );
    fireEvent.click(getByTestId("choice-bilingual"));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith("bilingual");
  });
});

describe("StartChooser", () => {
  beforeEach(() => {
    document.body.replaceChildren();
  });

  const defaultProps = {
    open: true,
    onClose: () => {},
    onPick: () => {},
    onImport: () => {},
  };

  it("renders nothing when open=false", () => {
    const { container } = renderIntl(
      <StartChooser {...defaultProps} open={false} />
    );
    expect(container.innerHTML).toBe("");
  });

  it("renders both choice cards + title + description", () => {
    const { getByTestId, getByText } = renderIntl(
      <StartChooser {...defaultProps} />
    );
    expect(getByTestId("start-chooser-title").textContent).toBe(
      "Start a document"
    );
    expect(getByTestId("choice-mono")).toBeTruthy();
    expect(getByTestId("choice-bilingual")).toBeTruthy();
    expect(getByText(/Pick how you want to begin/i)).toBeTruthy();
  });

  it("calling onPick from a card also closes the modal", () => {
    const onPick = vi.fn();
    const onClose = vi.fn();
    const { getByTestId } = renderIntl(
      <StartChooser {...defaultProps} onPick={onPick} onClose={onClose} />
    );
    fireEvent.click(getByTestId("choice-mono"));
    expect(onPick).toHaveBeenCalledWith("monolingual");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Open folder click fires onOpenFolder + closes (awaits async handler)", async () => {
    const onOpenFolder = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const { getByTestId } = renderIntl(
      <StartChooser
        {...defaultProps}
        onClose={onClose}
        onOpenFolder={onOpenFolder}
      />
    );
    fireEvent.click(getByTestId("start-chooser-open-folder"));
    expect(onOpenFolder).toHaveBeenCalledTimes(1);
    // onClose is awaited behind the picker promise — flush microtasks first.
    await Promise.resolve();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Open folder keeps the modal open when the picker throws", async () => {
    const onOpenFolder = vi.fn().mockRejectedValue(new Error("user cancel"));
    const onClose = vi.fn();
    const { getByTestId } = renderIntl(
      <StartChooser
        {...defaultProps}
        onClose={onClose}
        onOpenFolder={onOpenFolder}
      />
    );
    fireEvent.click(getByTestId("start-chooser-open-folder"));
    // Allow the rejected promise to settle before asserting.
    await Promise.resolve();
    await Promise.resolve();
    expect(onOpenFolder).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("Open folder is disabled when onOpenFolder is undefined", () => {
    const { getByTestId } = renderIntl(<StartChooser {...defaultProps} />);
    const btn = getByTestId("start-chooser-open-folder") as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it("Open folder is disabled with reason when openFolderDisabledReason is set", () => {
    const onOpenFolder = vi.fn();
    const { getByTestId } = renderIntl(
      <StartChooser
        {...defaultProps}
        onOpenFolder={onOpenFolder}
        openFolderDisabledReason="Already in that folder"
      />
    );
    const btn = getByTestId("start-chooser-open-folder") as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.title).toBe("Already in that folder");
  });

  it("Import click fires onImport + closes", () => {
    const onImport = vi.fn();
    const onClose = vi.fn();
    const { getByTestId } = renderIntl(
      <StartChooser {...defaultProps} onImport={onImport} onClose={onClose} />
    );
    fireEvent.click(getByTestId("start-chooser-import"));
    expect(onImport).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Import button is disabled while importing", () => {
    const { getByTestId, getByText } = renderIntl(
      <StartChooser {...defaultProps} isImporting />
    );
    const btn = getByTestId("start-chooser-import") as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(getByText("Importing…")).toBeTruthy();
  });

  it("disables the bilingual ChoiceCard when adapter mode is fs", () => {
    const { getByTestId } = renderIntl(
      <StartChooser {...defaultProps} adapterMode="fs" />
    );
    const bilingualCard = getByTestId("choice-bilingual") as HTMLButtonElement;
    expect(bilingualCard.disabled).toBe(true);
    expect(bilingualCard.title).toMatch(/folder mode/i);
  });

  it("keeps the bilingual ChoiceCard enabled when adapter mode is idb", () => {
    const { getByTestId } = renderIntl(
      <StartChooser {...defaultProps} adapterMode="idb" />
    );
    const bilingualCard = getByTestId("choice-bilingual") as HTMLButtonElement;
    expect(bilingualCard.disabled).toBe(false);
  });
});

/**
 * Spec 065 FR-002 / finding `P0-3`.
 *
 * The empty-state hero in `Home.tsx` used to claim "a draft keeps its kind —
 * you can't switch between the two later" while this modal said the opposite
 * ("you can convert between the two later"). Both surfaces now read from
 * `startCopyKeyForMode`, so they cannot contradict each other again, and the
 * copy is storage-mode aware.
 *
 * Spec 070 T-07 moved the sentences into `en.json`; the helper resolves the key
 * through the real catalog, so these assertions still fail if the copy loses
 * the promise or the cost it is here to guarantee.
 */
describe("startCopyKeyForMode (spec 065 FR-002)", () => {
  it("says modes are convertible in browser storage, and names the cost", () => {
    const copy = startCopyFor("idb");
    expect(copy).toMatch(/convert between the two later/i);
    // The cost is the part users need before they choose: the direction that
    // drops `bundle.source` is not reversible in practice.
    expect(copy).toMatch(/drops the English source/i);
  });

  it("says folder mode is Kriolu-only, and does not promise conversion", () => {
    const copy = startCopyFor("fs");
    expect(copy).toMatch(/Kriolu-only/i);
    expect(copy).not.toMatch(/convert between the two/i);
  });

  it("is what the modal actually renders", () => {
    const { getByText } = renderIntl(
      <StartChooser
        open
        onClose={() => {}}
        onPick={() => {}}
        onImport={() => {}}
        adapterMode="fs"
      />
    );
    expect(getByText(startCopyFor("fs"))).toBeTruthy();
  });
});
