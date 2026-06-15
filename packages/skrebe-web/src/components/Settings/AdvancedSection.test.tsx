// @vitest-environment jsdom
/**
 * AdvancedSection tests (spec-043 T-21).
 *
 * Covers the Catalog URL field acceptance criteria:
 *   - Loads the stored URL on mount.
 *   - Save validates via `fetchIndex` and persists on success.
 *   - Typed errors render distinct copy.
 *   - "Reset to default" restores DEFAULT_CATALOG_URL.
 *   - "Custom" / "Default" pill reflects current saved value.
 */

import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import {
  CatalogSchemaVersionError,
  CatalogUnavailableError,
  DEFAULT_CATALOG_URL,
} from "@papia/text-core";

const fetchIndexMock = vi.fn();
vi.mock("@papia/text-core", async () => {
  const actual =
    await vi.importActual<typeof import("@papia/text-core")>(
      "@papia/text-core"
    );
  return {
    ...actual,
    fetchIndex: (...args: unknown[]) => fetchIndexMock(...args),
  };
});

import { db } from "@/lib/storage/db";
import { AdvancedSection } from "./AdvancedSection";

beforeEach(async () => {
  fetchIndexMock.mockReset();
  await db.userPreferences.clear();
});

afterEach(async () => {
  cleanup();
  await db.userPreferences.clear();
});

function makeOnChange() {
  return vi.fn();
}

describe("<AdvancedSection />", () => {
  it("hydrates the Catalog URL input from settings on mount", async () => {
    await db.userPreferences.put({
      key: "catalogUrl",
      value: "https://example.com/fork/index.json",
      updatedAt: Date.now(),
    });

    const onChange = makeOnChange();
    const { getByLabelText, getByText } = render(
      <AdvancedSection onSettingChange={onChange} />
    );

    await waitFor(() => {
      const input = getByLabelText("Catalog URL") as HTMLInputElement;
      expect(input.value).toBe("https://example.com/fork/index.json");
    });
    expect(getByText(/custom/i)).toBeTruthy();
  });

  it("shows Default pill when no override is stored", async () => {
    const { findByText } = render(
      <AdvancedSection onSettingChange={makeOnChange()} />
    );
    // The pill text is exactly "Default" — the description copy also says
    // "the default points at..." (lowercase), so anchor on the exact match.
    await findByText("Default");
  });

  it("validates a new URL via fetchIndex and persists on success", async () => {
    fetchIndexMock.mockResolvedValueOnce({
      schemaVersion: 1,
      generatedAt: "2026-05-19T00:00:00Z",
      domains: [],
      presets: [],
    });

    const onChange = makeOnChange();
    const { getByLabelText, findByText, queryByText } = render(
      <AdvancedSection onSettingChange={onChange} />
    );

    await waitFor(() => {
      const input = getByLabelText("Catalog URL") as HTMLInputElement;
      // Wait for the mount-load effect to settle. The input is `disabled` until
      // `loaded` flips true, so this is a real sync point. Asserting on
      // input.value alone is NOT: `draft` initializes to DEFAULT_CATALOG_URL, so
      // the value matches on the first render — before load completes. On slow
      // CI the late load then runs setDraft(stored) and clobbers any typed
      // draft, so the Save button (gated on `isDirty`) never appears and the
      // subsequent findByText("Save") times out (the original flake).
      expect(input.disabled).toBe(false);
      expect(input.value).toBe(DEFAULT_CATALOG_URL);
    });

    const input = getByLabelText("Catalog URL") as HTMLInputElement;
    fireEvent.change(input, {
      target: { value: "https://example.com/my-fork.json" },
    });

    const saveBtn = await findByText("Save");
    fireEvent.click(saveBtn);

    await findByText(/catalog url saved/i);
    expect(fetchIndexMock).toHaveBeenCalledWith(
      "https://example.com/my-fork.json"
    );
    expect(onChange).toHaveBeenCalled();
    // The save button collapses once draft === saved.
    expect(queryByText("Save")).toBeNull();

    const stored = await db.userPreferences.get("catalogUrl");
    expect(stored?.value).toBe("https://example.com/my-fork.json");
  });

  it("renders schemaVersion error copy on CatalogSchemaVersionError", async () => {
    fetchIndexMock.mockRejectedValueOnce(
      new CatalogSchemaVersionError("nope", 2, 1)
    );

    const { getByLabelText, findByText, findByRole } = render(
      <AdvancedSection onSettingChange={makeOnChange()} />
    );

    await waitFor(() => {
      const input = getByLabelText("Catalog URL") as HTMLInputElement;
      // Wait for the mount-load effect to settle. The input is `disabled` until
      // `loaded` flips true, so this is a real sync point. Asserting on
      // input.value alone is NOT: `draft` initializes to DEFAULT_CATALOG_URL, so
      // the value matches on the first render — before load completes. On slow
      // CI the late load then runs setDraft(stored) and clobbers any typed
      // draft, so the Save button (gated on `isDirty`) never appears and the
      // subsequent findByText("Save") times out (the original flake).
      expect(input.disabled).toBe(false);
      expect(input.value).toBe(DEFAULT_CATALOG_URL);
    });

    const input = getByLabelText("Catalog URL") as HTMLInputElement;
    fireEvent.change(input, {
      target: { value: "https://example.com/v2.json" },
    });
    fireEvent.click(await findByText("Save"));

    const alert = await findByRole("alert");
    expect(alert.textContent).toMatch(/schemaVersion/i);
  });

  it("renders network error copy on CatalogUnavailableError", async () => {
    fetchIndexMock.mockRejectedValueOnce(new CatalogUnavailableError("nope"));

    const { getByLabelText, findByText, findByRole } = render(
      <AdvancedSection onSettingChange={makeOnChange()} />
    );

    await waitFor(() => {
      const input = getByLabelText("Catalog URL") as HTMLInputElement;
      // Wait for the mount-load effect to settle. The input is `disabled` until
      // `loaded` flips true, so this is a real sync point. Asserting on
      // input.value alone is NOT: `draft` initializes to DEFAULT_CATALOG_URL, so
      // the value matches on the first render — before load completes. On slow
      // CI the late load then runs setDraft(stored) and clobbers any typed
      // draft, so the Save button (gated on `isDirty`) never appears and the
      // subsequent findByText("Save") times out (the original flake).
      expect(input.disabled).toBe(false);
      expect(input.value).toBe(DEFAULT_CATALOG_URL);
    });

    const input = getByLabelText("Catalog URL") as HTMLInputElement;
    fireEvent.change(input, {
      target: { value: "https://example.com/missing.json" },
    });
    fireEvent.click(await findByText("Save"));

    const alert = await findByRole("alert");
    expect(alert.textContent).toMatch(/could not reach/i);
  });

  it("Reset to default restores DEFAULT_CATALOG_URL without re-validating", async () => {
    await db.userPreferences.put({
      key: "catalogUrl",
      value: "https://example.com/fork.json",
      updatedAt: Date.now(),
    });

    const onChange = makeOnChange();
    const { getByLabelText, findByText } = render(
      <AdvancedSection onSettingChange={onChange} />
    );

    const resetBtn = await findByText(/reset to default/i);
    fireEvent.click(resetBtn);

    await waitFor(() => {
      const input = getByLabelText("Catalog URL") as HTMLInputElement;
      // Wait for the mount-load effect to settle. The input is `disabled` until
      // `loaded` flips true, so this is a real sync point. Asserting on
      // input.value alone is NOT: `draft` initializes to DEFAULT_CATALOG_URL, so
      // the value matches on the first render — before load completes. On slow
      // CI the late load then runs setDraft(stored) and clobbers any typed
      // draft, so the Save button (gated on `isDirty`) never appears and the
      // subsequent findByText("Save") times out (the original flake).
      expect(input.disabled).toBe(false);
      expect(input.value).toBe(DEFAULT_CATALOG_URL);
    });

    expect(fetchIndexMock).not.toHaveBeenCalled();
    const stored = await db.userPreferences.get("catalogUrl");
    expect(stored?.value).toBe(DEFAULT_CATALOG_URL);
    expect(onChange).toHaveBeenCalled();
  });
});
