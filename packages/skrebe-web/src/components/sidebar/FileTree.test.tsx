// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, fireEvent, waitFor, act } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import type { FileNode, StorageAdapter } from "@/lib/storage/adapter";
import { FileTree } from "./FileTree";

afterEach(cleanup);

function makeAdapter(
  listFilesImpl: () => Promise<FileNode[]>
): StorageAdapter & { listFiles: ReturnType<typeof vi.fn> } {
  return {
    list: vi.fn(),
    load: vi.fn(),
    save: vi.fn(),
    delete: vi.fn(),
    listWithPreview: vi.fn(),
    create: vi.fn(),
    addReviewEvent: vi.fn(),
    listFiles: vi.fn(listFilesImpl),
    readFile: vi.fn(),
    writeFile: vi.fn(),
  } as unknown as StorageAdapter & {
    listFiles: ReturnType<typeof vi.fn>;
  };
}

const file = (path: string): FileNode => {
  const segments = path.split("/");
  return { path, name: segments[segments.length - 1]!, kind: "file" };
};

describe("FileTree — lifecycle", () => {
  it("calls adapter.listFiles() on mount", async () => {
    const adapter = makeAdapter(async () => [file("a.md")]);
    renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    await waitFor(() => {
      expect(adapter.listFiles).toHaveBeenCalledTimes(1);
    });
  });

  it("re-fetches on window focus event", async () => {
    const adapter = makeAdapter(async () => [file("a.md")]);
    renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    await waitFor(() => expect(adapter.listFiles).toHaveBeenCalledTimes(1));

    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await waitFor(() => expect(adapter.listFiles).toHaveBeenCalledTimes(2));
  });
});

describe("FileTree — section rendering", () => {
  it("renders Drafts section before Other when both have files", async () => {
    const adapter = makeAdapter(async () => [
      file("outline.md"),
      file("drafts/lesson-01.md"),
    ]);
    const { container } = renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Drafts");
      expect(container.textContent).toContain("Other");
    });
    const draftsIdx = container.textContent!.indexOf("Drafts");
    const otherIdx = container.textContent!.indexOf("Other");
    expect(draftsIdx).toBeLessThan(otherIdx);
  });

  it("hides empty sections", async () => {
    const adapter = makeAdapter(async () => [file("outline.md")]);
    const { container } = renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Other");
    });
    // No drafts files in the listing — section should not render.
    expect(container.textContent).not.toContain("Drafts");
  });

  it("highlights the active file across sections", async () => {
    const adapter = makeAdapter(async () => [
      file("drafts/a.md"),
      file("outline.md"),
    ]);
    const { getAllByRole } = renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath="drafts/a.md"
        onSelectFile={() => {}}
      />
    );
    await waitFor(() => {
      const buttons = getAllByRole("button");
      const active = buttons.find((b) => b.className.includes("bg-primary/10"));
      expect(active?.textContent).toContain("a");
    });
  });

  it("forwards onSelectFile from FileItem clicks", async () => {
    const adapter = makeAdapter(async () => [file("drafts/a.md")]);
    const onSelectFile = vi.fn();
    const { getAllByRole } = renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={onSelectFile}
      />
    );
    await waitFor(() =>
      expect(getAllByRole("button").length).toBeGreaterThan(0)
    );
    const button = getAllByRole("button").find((b) =>
      b.textContent?.includes("a")
    );
    fireEvent.click(button!);
    expect(onSelectFile).toHaveBeenCalledExactlyOnceWith("drafts/a.md");
  });
});

describe("FileTree — loading and error states", () => {
  it("shows skeleton while loading", () => {
    let resolve: (value: FileNode[]) => void = () => {};
    const adapter = makeAdapter(
      () => new Promise<FileNode[]>((r) => (resolve = r))
    );
    const { container } = renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    expect(
      container.querySelector('[data-testid="file-tree-skeleton"]')
    ).not.toBeNull();
    resolve([]);
  });

  it("shows error message and Retry button on listFiles failure", async () => {
    const adapter = makeAdapter(async () => {
      throw new Error("Permission denied");
    });
    const { container, getByRole } = renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Permission denied");
    });
    expect(getByRole("button", { name: /retry/i })).toBeTruthy();
  });

  it("re-runs listFiles when Retry is clicked", async () => {
    const adapter = makeAdapter(async () => {
      throw new Error("boom");
    });
    const { getByRole } = renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    await waitFor(() => expect(adapter.listFiles).toHaveBeenCalledTimes(1));
    fireEvent.click(getByRole("button", { name: /retry/i }));
    await waitFor(() => expect(adapter.listFiles).toHaveBeenCalledTimes(2));
  });

  it("shows empty-state copy when project has no markdown", async () => {
    const adapter = makeAdapter(async () => []);
    const { container } = renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("No markdown files");
    });
  });
});

describe("FileTree — sectionConfig override (Wave 3 forward-compatibility)", () => {
  it("uses provided override instead of default Drafts section", async () => {
    const adapter = makeAdapter(async () => [
      file("lessons/intro.md"),
      file("drafts/skip.md"),
    ]);
    const { container } = renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={() => {}}
        sectionConfig={[{ title: "Lessons", patterns: ["lessons/**/*.md"] }]}
      />
    );
    await waitFor(() => {
      expect(container.textContent).toContain("Lessons");
    });
    // "Drafts" header must not appear because the override replaced defaults.
    expect(container.textContent).not.toContain("Drafts");
    // drafts/skip.md falls through to "Other".
    expect(container.textContent).toContain("Other");
  });
});

describe("FileTree — cleanup", () => {
  beforeEach(() => {
    // jsdom env carries focus listeners across tests; afterEach + cleanup
    // unmounts the component which detaches them via the effect cleanup.
  });

  it("removes the focus listener on unmount", async () => {
    const adapter = makeAdapter(async () => [file("a.md")]);
    const { unmount } = renderIntl(
      <FileTree
        adapter={adapter}
        activeFilePath={null}
        onSelectFile={() => {}}
      />
    );
    await waitFor(() => expect(adapter.listFiles).toHaveBeenCalledTimes(1));
    unmount();
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    // After unmount, focus event should NOT trigger another listFiles.
    expect(adapter.listFiles).toHaveBeenCalledTimes(1);
  });
});
