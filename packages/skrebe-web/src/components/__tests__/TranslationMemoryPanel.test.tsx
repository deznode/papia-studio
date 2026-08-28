// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, fireEvent, within, cleanup } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import type { TMEntry, TMLookupResult } from "@papia/text-core";
import { TranslationMemoryPanel } from "@/components/TranslationMemoryPanel";

afterEach(cleanup);

let seq = 0;
function entry(over: Partial<TMEntry> = {}): TMEntry {
  seq += 1;
  return {
    id: over.id ?? `e${seq}`,
    sourceText: over.sourceText ?? "Hello world",
    targetText: over.targetText ?? "Olá mundu",
    sourceNormalized: over.sourceNormalized ?? "hello world",
    confidence: over.confidence ?? 1,
    approved: over.approved ?? true,
    bundleId: over.bundleId ?? "bundle-A",
    createdAt: over.createdAt ?? "2026-06-01T00:00:00.000Z",
    updatedAt: over.updatedAt ?? "2026-06-02T00:00:00.000Z",
    sourceLanguage: over.sourceLanguage ?? "en",
    targetLanguage: over.targetLanguage ?? "kea",
  };
}

const baseProps = {
  bundleId: "bundle-A",
  mode: "monolingual" as const,
  onInsert: vi.fn(),
  onDeleteEntry: vi.fn(),
  onClearAll: vi.fn(),
  isExpanded: true,
  onToggleExpanded: vi.fn(),
};

describe("TranslationMemoryPanel", () => {
  it("shows the onboarding empty state and hides the footer when there are no entries", () => {
    renderIntl(
      <TranslationMemoryPanel {...baseProps} entries={[]} count={0} />
    );
    expect(screen.getByText("No translations stored yet")).toBeTruthy();
    // Footer "Clear all" is hidden in onboarding.
    expect(screen.queryByRole("button", { name: /clear all/i })).toBeNull();
  });

  it("renders browse rows with source + target and an accessible delete control", () => {
    const e = entry({ sourceText: "The cat", targetText: "Gatu" });
    renderIntl(
      <TranslationMemoryPanel {...baseProps} entries={[e]} count={1} />
    );
    expect(screen.getByText("The cat")).toBeTruthy();
    expect(screen.getByText("Gatu")).toBeTruthy();
    // Delete reveals on hover.
    fireEvent.mouseEnter(screen.getByText("Gatu").closest("li")!);
    expect(
      screen.getByRole("button", { name: /delete this entry/i })
    ).toBeTruthy();
  });

  it("inserts on row click and deletes without also inserting (stopPropagation)", () => {
    const onInsert = vi.fn();
    const onDeleteEntry = vi.fn();
    const e = entry({ id: "row-1", targetText: "Gatu" });
    renderIntl(
      <TranslationMemoryPanel
        {...baseProps}
        entries={[e]}
        count={1}
        onInsert={onInsert}
        onDeleteEntry={onDeleteEntry}
      />
    );
    const row = screen.getByText("Gatu").closest("li")!;
    fireEvent.click(row);
    expect(onInsert).toHaveBeenCalledWith(e);

    fireEvent.mouseEnter(row);
    fireEvent.click(screen.getByRole("button", { name: /delete this entry/i }));
    expect(onDeleteEntry).toHaveBeenCalledWith("row-1");
    expect(onInsert).toHaveBeenCalledTimes(1); // delete did not re-trigger insert
  });

  it("filters by search over source and target", () => {
    const a = entry({ id: "a", sourceText: "dog", targetText: "katchor" });
    const b = entry({ id: "b", sourceText: "house", targetText: "kaza" });
    renderIntl(
      <TranslationMemoryPanel {...baseProps} entries={[a, b]} count={2} />
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: /search translation memory/i }),
      { target: { value: "kaza" } }
    );
    expect(screen.getByText("house")).toBeTruthy();
    expect(screen.queryByText("dog")).toBeNull();
  });

  it("scopes to the current document and offers a path back to global", () => {
    const mine = entry({ id: "m", sourceText: "mine", bundleId: "bundle-A" });
    const other = entry({ id: "o", sourceText: "other", bundleId: "bundle-Z" });
    renderIntl(
      <TranslationMemoryPanel {...baseProps} entries={[other]} count={1} />
    );
    // Only an out-of-bundle entry exists → switching scope shows empty-scope state.
    fireEvent.click(screen.getByRole("tab", { name: "This document" }));
    expect(screen.getByText("Nothing from this document")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /show global memory/i })
    );
    expect(screen.getByText("other")).toBeTruthy();
    void mine;
  });

  it("guards clear-all behind a confirm dialog", () => {
    const onClearAll = vi.fn();
    renderIntl(
      <TranslationMemoryPanel
        {...baseProps}
        entries={[entry()]}
        count={3}
        onClearAll={onClearAll}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /clear all/i }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Clear all memory?")).toBeTruthy();
    // Confirm button scoped to the dialog (the footer also says "Clear all").
    fireEvent.click(
      within(dialog).getByRole("button", { name: /^clear all$/i })
    );
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it("hides Region 1 in monolingual mode and shows it in bilingual mode", () => {
    const e = entry();
    const match: TMLookupResult = {
      entry: e,
      matchType: "exact",
      score: 1,
      band: "100%",
    };
    const { rerender } = renderIntl(
      <TranslationMemoryPanel
        {...baseProps}
        entries={[e]}
        count={1}
        sourceContext="Hello world"
        paragraphIndex={2}
        paragraphMatches={[match]}
      />
    );
    // monolingual → no matches region
    expect(screen.queryByText("Matches for this paragraph")).toBeNull();

    rerender(
      <TranslationMemoryPanel
        {...baseProps}
        mode="bilingual"
        entries={[e]}
        count={1}
        sourceContext="Hello world"
        paragraphIndex={2}
        paragraphMatches={[match]}
      />
    );
    expect(screen.getByText("Matches for this paragraph")).toBeTruthy();
    expect(screen.getByText("¶ 2")).toBeTruthy();
  });

  it("confirm-replace guards insertion when the target paragraph is non-empty", () => {
    const onInsert = vi.fn();
    const e = entry({ id: "x", targetText: "Gatu" });
    renderIntl(
      <TranslationMemoryPanel
        {...baseProps}
        entries={[e]}
        count={1}
        activeTargetHasText
        onInsert={onInsert}
      />
    );
    fireEvent.click(screen.getByText("Gatu"));
    // Insert deferred behind the dialog.
    expect(onInsert).not.toHaveBeenCalled();
    expect(screen.getByText("Replace this paragraph?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^replace$/i }));
    expect(onInsert).toHaveBeenCalledWith(e);
  });

  it("drops docked header chrome when embedded", () => {
    const { container } = renderIntl(
      <TranslationMemoryPanel
        {...baseProps}
        entries={[entry()]}
        count={1}
        embedded
      />
    );
    // No <aside>; no docked collapse button.
    expect(container.querySelector("aside")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /collapse translation memory/i })
    ).toBeNull();
  });

  it("gives every icon-only control an accessible name (FR-009)", () => {
    renderIntl(
      <TranslationMemoryPanel {...baseProps} entries={[entry()]} count={1} />
    );
    // Scope tabs, search, search-clear (after typing), delete, collapse all named.
    expect(screen.getByRole("tab", { name: "Global" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /collapse translation memory/i })
    ).toBeTruthy();
    const list = screen.getByRole("list");
    fireEvent.mouseEnter(within(list).getAllByRole("button")[0]!);
    expect(
      within(list).getByRole("button", { name: /delete this entry/i })
    ).toBeTruthy();
  });
});
