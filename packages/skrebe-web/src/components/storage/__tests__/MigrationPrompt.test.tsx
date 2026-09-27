// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import type { DocumentBundle } from "@papia/text-core";
import type { StorageAdapter } from "@/lib/storage/adapter";
import type { IndexedDBStorageAdapter } from "@/lib/storage/idb-adapter";
import { MigrationPrompt } from "../MigrationPrompt";

function makeBundle(id: string): DocumentBundle {
  return {
    version: "0.3",
    meta: {
      id,
      title: id,
      createdAt: "2026-04-01T00:00:00Z",
      updatedAt: "2026-04-01T00:00:00Z",
      sourceLanguage: "en",
      targetLanguage: "kea",
      dialect_preference: "general",
    },
    source: { text: "Hello" },
    target: { text: "Olá" },
    reviewLog: [],
    versions: [],
    glossary: [],
  } as DocumentBundle;
}

function makeIdbAdapter(bundles: DocumentBundle[]): IndexedDBStorageAdapter {
  const map = new Map(bundles.map((b) => [b.meta.id, b]));
  return {
    list: vi.fn(async () => Array.from(map.keys())),
    load: vi.fn(async (id: string) => map.get(id)),
    save: vi.fn(async () => undefined),
    delete: vi.fn(async (id: string) => {
      map.delete(id);
    }),
    listWithPreview: vi.fn(async () => []),
    create: vi.fn(),
    addReviewEvent: vi.fn(),
    setArchived: vi.fn(async () => undefined),
  } as unknown as IndexedDBStorageAdapter;
}

function makeFsAdapter(opts?: {
  existingIds?: string[];
  saveImpl?: (b: DocumentBundle) => Promise<void>;
  listImpl?: () => Promise<string[]>;
}): StorageAdapter {
  const existing = opts?.existingIds ?? [];
  return {
    list: vi.fn(opts?.listImpl ?? (async () => [...existing])),
    load: vi.fn(),
    save: vi.fn(opts?.saveImpl ?? (async () => undefined)),
    delete: vi.fn(),
    listWithPreview: vi.fn(),
    create: vi.fn(),
    addReviewEvent: vi.fn(),
  } as unknown as StorageAdapter;
}

describe("MigrationPrompt", () => {
  afterEach(cleanup);

  it('renders the initial prompt with the bundle count and "Yes" / "No" actions', () => {
    const onClose = vi.fn();
    renderIntl(
      <MigrationPrompt
        idbAdapter={makeIdbAdapter([])}
        fsAdapter={makeFsAdapter()}
        bundleCount={3}
        onClose={onClose}
      />
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(screen.getByText(/We found/)).toBeTruthy();
    expect(screen.getByText(/Yes, migrate 3/)).toBeTruthy();
    expect(screen.getByText(/No, just open the folder/)).toBeTruthy();
  });

  it("singular phrasing when bundleCount is 1", () => {
    const { container } = renderIntl(
      <MigrationPrompt
        idbAdapter={makeIdbAdapter([])}
        fsAdapter={makeFsAdapter()}
        bundleCount={1}
        onClose={vi.fn()}
      />
    );
    expect(container.textContent).toContain("1 bundle");
    expect(container.textContent).not.toContain("1 bundles");
  });

  it('"No" closes the dialog and sets the dismiss flag (30-day reminder reset)', () => {
    const onClose = vi.fn();
    renderIntl(
      <MigrationPrompt
        idbAdapter={makeIdbAdapter([])}
        fsAdapter={makeFsAdapter()}
        bundleCount={2}
        onClose={onClose}
      />
    );
    fireEvent.click(screen.getByText(/No, just open the folder/));
    expect(onClose).toHaveBeenCalledWith({ dismiss: true, success: true });
  });

  it('"Yes" walks IDB bundles, writes to FS, archives originals, and closes with Done', async () => {
    const bundles = [makeBundle("a"), makeBundle("b")];
    const idb = makeIdbAdapter(bundles);
    const fs = makeFsAdapter({ existingIds: [] });
    const onClose = vi.fn();

    renderIntl(
      <MigrationPrompt
        idbAdapter={idb}
        fsAdapter={fs}
        bundleCount={2}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByText(/Yes, migrate 2/));

    await waitFor(() => {
      expect(screen.getByText(/Done/)).toBeTruthy();
    });

    expect(fs.save).toHaveBeenCalledTimes(2);
    expect(idb.setArchived).toHaveBeenCalledWith("a", true);
    expect(idb.setArchived).toHaveBeenCalledWith("b", true);
    expect(screen.getByText(/Migrated/)).toBeTruthy();

    fireEvent.click(screen.getByText(/Done/));
    expect(onClose).toHaveBeenCalledWith({ dismiss: false, success: true });
  });

  it("skips bundles that already exist on disk (idempotent)", async () => {
    const bundles = [makeBundle("a"), makeBundle("b"), makeBundle("c")];
    const idb = makeIdbAdapter(bundles);
    const fs = makeFsAdapter({ existingIds: ["b"] });

    renderIntl(
      <MigrationPrompt
        idbAdapter={idb}
        fsAdapter={fs}
        bundleCount={3}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText(/Yes, migrate 3/));
    await waitFor(() => expect(screen.getByText(/Done/)).toBeTruthy());

    // b was skipped — not saved, not archived
    expect(fs.save).toHaveBeenCalledTimes(2);
    expect(idb.setArchived).not.toHaveBeenCalledWith("b", true);
    expect(screen.getByText(/1 already existed/)).toBeTruthy();
  });

  it("on per-bundle error, leaves IDB intact and offers retry", async () => {
    const bundles = [makeBundle("a"), makeBundle("b")];
    const idb = makeIdbAdapter(bundles);
    const fs = makeFsAdapter({
      saveImpl: async (b) => {
        if (b.meta.id === "b") throw new Error("disk full");
      },
    });

    renderIntl(
      <MigrationPrompt
        idbAdapter={idb}
        fsAdapter={fs}
        bundleCount={2}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText(/Yes, migrate 2/));
    await waitFor(() => expect(screen.getByText(/1 failed/)).toBeTruthy());

    // a archived, b not.
    expect(idb.setArchived).toHaveBeenCalledWith("a", true);
    expect(idb.setArchived).not.toHaveBeenCalledWith("b", true);

    // Failure is listed.
    expect(screen.getByText(/disk full/)).toBeTruthy();

    // Retry button visible.
    expect(screen.getByText(/Retry failed/)).toBeTruthy();
  });

  it('"Retry failed" reruns migration on failed-only set', async () => {
    let saveCalls = 0;
    const bundles = [makeBundle("a"), makeBundle("b")];
    const idb = makeIdbAdapter(bundles);
    const fs = makeFsAdapter({
      saveImpl: async (b) => {
        saveCalls += 1;
        // Fail "b" on first attempt only.
        if (b.meta.id === "b" && saveCalls <= 2) throw new Error("transient");
      },
    });

    renderIntl(
      <MigrationPrompt
        idbAdapter={idb}
        fsAdapter={fs}
        bundleCount={2}
        onClose={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText(/Yes, migrate 2/));
    await waitFor(() => expect(screen.getByText(/1 failed/)).toBeTruthy());

    fireEvent.click(screen.getByText(/Retry failed/));
    await waitFor(() => expect(screen.queryByText(/Retry failed/)).toBeNull());

    // After retry, b should now be archived too.
    expect(idb.setArchived).toHaveBeenCalledWith("b", true);
  });

  it("aborts cleanly when fsAdapter.list() throws", async () => {
    const bundles = [makeBundle("a")];
    const idb = makeIdbAdapter(bundles);
    const fs = makeFsAdapter({
      listImpl: async () => {
        throw new Error("permission denied");
      },
    });
    const onClose = vi.fn();

    renderIntl(
      <MigrationPrompt
        idbAdapter={idb}
        fsAdapter={fs}
        bundleCount={1}
        onClose={onClose}
      />
    );

    fireEvent.click(screen.getByText(/Yes, migrate 1/));
    await waitFor(() =>
      expect(screen.getByText(/Migration aborted/)).toBeTruthy()
    );
    expect(screen.getByText(/permission denied/)).toBeTruthy();
    // No saves attempted.
    expect(fs.save).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText(/Close/));
    // Aborted close does not set the dismiss flag, and signals
    // success: false so the caller stays in IDB mode.
    expect(onClose).toHaveBeenCalledWith({ dismiss: false, success: false });
  });
});
