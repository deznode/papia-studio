// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, act, fireEvent, waitFor } from "@testing-library/react";
import { ImportCollectionDialog } from "../ImportCollectionDialog";
import { db, DEFAULT_COLLECTION_ID } from "@/lib/storage/db";

const CSV_BODY = [
  "word,english,pos,dialect",
  "kumida,food,noun,common",
  "papia,speak,verb,badiu",
  '"abrasu","hug; embrace","noun","common"',
  ",empty word",
  "wrongpos,gloss,bogus,common",
].join("\n");

const JSON_BODY = JSON.stringify({
  version: 1,
  name: "Fogo fieldwork",
  words: [
    { word: "kumida", english: "food", pos: "noun" },
    { word: "papia", english: "speak" },
  ],
});

beforeEach(async () => {
  document.body.replaceChildren();
  // Reset Dexie between tests so we get clean tables.
  await db.collections.clear();
  await db.collectionEntries.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

function makeFile(name: string, body: string): File {
  const file = new File([body], name, {
    type: name.endsWith(".json") ? "application/json" : "text/csv",
  });
  // jsdom's File polyfill is missing Blob.prototype.text() in some builds —
  // pin a working text() so the dialog's `await file.text()` resolves.
  Object.defineProperty(file, "text", {
    value: async () => body,
    writable: false,
    configurable: true,
  });
  return file;
}

describe("ImportCollectionDialog", () => {
  it("renders idle copy when no file has been picked", () => {
    const { getByText } = render(
      <ImportCollectionDialog open onClose={vi.fn()} />
    );
    expect(getByText(/Choose file/i)).toBeTruthy();
    expect(getByText(/A new collection is created from/i)).toBeTruthy();
  });

  it("disables Import in idle state and gates on a parsed file", () => {
    const { getByText } = render(
      <ImportCollectionDialog open onClose={vi.fn()} />
    );
    const importBtn = (getByText(/^Import$/i) as HTMLElement).closest(
      "button"
    ) as HTMLButtonElement;
    expect(importBtn.disabled).toBe(true);
  });

  it("parses a CSV, previews valid rows, and surfaces skip reasons", async () => {
    const { container, getByText } = render(
      <ImportCollectionDialog open onClose={vi.fn()} />
    );
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    const file = makeFile("santiago-slang.csv", CSV_BODY);
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [file] } });
    });
    await waitFor(() => {
      expect(getByText(/^Imported$/i)).toBeTruthy();
      expect(getByText(/^Skipped$/i)).toBeTruthy();
    });
    // 3 valid rows + 2 skipped (empty word, bogus pos)
    expect(getByText(/Import 3 words/i)).toBeTruthy();
    expect(getByText(/missing word/i)).toBeTruthy();
    expect(getByText(/invalid pos "bogus"/i)).toBeTruthy();
  });

  it("creates a new collection + entries on confirm and reports the landing id", async () => {
    const onImported = vi.fn();
    const onClose = vi.fn();
    const { container, getByText } = render(
      <ImportCollectionDialog open onClose={onClose} onImported={onImported} />
    );
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    await act(async () => {
      fireEvent.change(fileInput, {
        target: { files: [makeFile("brava.json", JSON_BODY)] },
      });
    });
    await waitFor(() => {
      expect(getByText(/Import 2 words/i)).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(getByText(/Import 2 words/i));
    });
    await waitFor(() => {
      expect(onImported).toHaveBeenCalledTimes(1);
    });

    const [landingId, count] = onImported.mock.calls[0]!;
    expect(count).toBe(2);
    const collection = await db.collections.get(landingId);
    // JSON top-level `name` ("Fogo fieldwork") wins over the filename.
    expect(collection?.name).toBe("Fogo fieldwork");
    const rows = await db.collectionEntries
      .where("collectionId")
      .equals(landingId)
      .toArray();
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.flags?.includes("needs-review"))).toBe(true);
    expect(onClose).toHaveBeenCalled();
  });

  it("imports INTO an existing target collection without creating a new row", async () => {
    // Seed the target collection.
    await db.collections.add({
      id: DEFAULT_COLLECTION_ID,
      name: "My words",
      createdAt: 1,
      updatedAt: 1,
    });
    const onImported = vi.fn();
    const { container, getByText } = render(
      <ImportCollectionDialog
        open
        onClose={vi.fn()}
        target={{ id: DEFAULT_COLLECTION_ID, name: "My words" }}
        onImported={onImported}
      />
    );
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    await act(async () => {
      fireEvent.change(fileInput, {
        target: { files: [makeFile("brava.json", JSON_BODY)] },
      });
    });
    await waitFor(() => {
      expect(getByText(/Import 2 words/i)).toBeTruthy();
    });
    await act(async () => {
      fireEvent.click(getByText(/Import 2 words/i));
    });
    await waitFor(() => {
      expect(onImported).toHaveBeenCalledTimes(1);
    });
    const collectionsAfter = await db.collections.toArray();
    expect(collectionsAfter).toHaveLength(1);
    expect(collectionsAfter[0]?.id).toBe(DEFAULT_COLLECTION_ID);
    const rows = await db.collectionEntries
      .where("collectionId")
      .equals(DEFAULT_COLLECTION_ID)
      .toArray();
    expect(rows).toHaveLength(2);
  });

  it("cancel performs no Dexie writes", async () => {
    const { container, getByText } = render(
      <ImportCollectionDialog open onClose={vi.fn()} />
    );
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    await act(async () => {
      fireEvent.change(fileInput, {
        target: { files: [makeFile("brava.json", JSON_BODY)] },
      });
    });
    await waitFor(() => expect(getByText(/Import 2 words/i)).toBeTruthy());
    fireEvent.click(getByText(/^Cancel$/i));
    expect(await db.collections.count()).toBe(0);
    expect(await db.collectionEntries.count()).toBe(0);
  });

  it("rejects unsupported file extensions with a clean error", async () => {
    const { container, getByRole } = render(
      <ImportCollectionDialog open onClose={vi.fn()} />
    );
    const fileInput = container.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    await act(async () => {
      fireEvent.change(fileInput, {
        target: { files: [makeFile("notes.txt", "hello")] },
      });
    });
    await waitFor(() => {
      expect(getByRole("alert").textContent).toMatch(/Unsupported file/);
    });
  });
});
