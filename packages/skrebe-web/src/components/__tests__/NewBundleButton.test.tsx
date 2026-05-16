// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { NewBundleButton } from "../NewBundleButton";

afterEach(cleanup);

const defaultProps = {
  onNewBundle: vi.fn(),
  onImport: vi.fn(),
  onOpenFolder: vi.fn(),
};

describe("NewBundleButton", () => {
  it("renders body button and caret in closed state", () => {
    const { getByRole, queryByRole } = render(
      <NewBundleButton {...defaultProps} />
    );

    expect(getByRole("button", { name: /new document/i })).toBeTruthy();
    expect(getByRole("button", { name: /more options/i })).toBeTruthy();
    expect(queryByRole("menu")).toBeNull();
  });

  it("body click fires onNewBundle and does not open the menu", () => {
    const onNewBundle = vi.fn();
    const { getByRole, queryByRole } = render(
      <NewBundleButton {...defaultProps} onNewBundle={onNewBundle} />
    );

    fireEvent.click(getByRole("button", { name: /new document/i }));

    expect(onNewBundle).toHaveBeenCalledTimes(1);
    expect(queryByRole("menu")).toBeNull();
  });

  it("caret click opens the menu, second click closes it", () => {
    const { getByRole, queryByRole, getByText } = render(
      <NewBundleButton {...defaultProps} />
    );
    const caret = getByRole("button", { name: /more options/i });

    fireEvent.click(caret);
    expect(getByRole("menu")).toBeTruthy();
    expect(getByText(/open folder/i)).toBeTruthy();
    expect(getByText(/^import$/i)).toBeTruthy();
    expect(caret.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(caret);
    expect(queryByRole("menu")).toBeNull();
    expect(caret.getAttribute("aria-expanded")).toBe("false");
  });

  it("Open folder click fires onOpenFolder and closes the menu", () => {
    const onOpenFolder = vi.fn();
    const { getByRole, getByText, queryByRole } = render(
      <NewBundleButton {...defaultProps} onOpenFolder={onOpenFolder} />
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    fireEvent.click(getByText(/open folder/i));

    expect(onOpenFolder).toHaveBeenCalledTimes(1);
    expect(queryByRole("menu")).toBeNull();
  });

  it("Import click fires onImport and closes the menu", () => {
    const onImport = vi.fn();
    const { getByRole, getByText, queryByRole } = render(
      <NewBundleButton {...defaultProps} onImport={onImport} />
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    fireEvent.click(getByText(/^import$/i));

    expect(onImport).toHaveBeenCalledTimes(1);
    expect(queryByRole("menu")).toBeNull();
  });

  it("disables Open folder when onOpenFolder is undefined", () => {
    const { getByRole, getByText } = render(
      <NewBundleButton {...defaultProps} onOpenFolder={undefined} />
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    const item = getByText(/open folder/i).closest("button")!;

    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(item.getAttribute("title")).toMatch(
      /isn't supported in this browser/i
    );
  });

  it("does not fire onOpenFolder when disabled item is clicked", () => {
    const onOpenFolder = vi.fn();
    const { getByRole, getByText } = render(
      <NewBundleButton
        {...defaultProps}
        onOpenFolder={onOpenFolder}
        openFolderDisabledReason="Already using folder: papers"
      />
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    const item = getByText(/open folder/i).closest("button")!;

    expect(item.getAttribute("title")).toBe("Already using folder: papers");
    fireEvent.click(item);
    expect(onOpenFolder).not.toHaveBeenCalled();
  });

  it("disables Import and shows spinner when isImporting is true", () => {
    const onImport = vi.fn();
    const { getByRole, getByText, container } = render(
      <NewBundleButton
        {...defaultProps}
        onImport={onImport}
        isImporting={true}
      />
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    const item = getByText(/importing/i).closest("button")!;

    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(container.querySelector(".animate-spin")).toBeTruthy();

    fireEvent.click(item);
    expect(onImport).not.toHaveBeenCalled();
  });

  it("closes the menu when a mousedown happens outside", () => {
    const { getByRole, queryByRole } = render(
      <div>
        <NewBundleButton {...defaultProps} />
        <button data-testid="outside">outside</button>
      </div>
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    expect(getByRole("menu")).toBeTruthy();

    fireEvent.mouseDown(document.body);
    expect(queryByRole("menu")).toBeNull();
  });

  it("closes the menu on Escape and returns focus to the caret", () => {
    const { getByRole, queryByRole } = render(
      <NewBundleButton {...defaultProps} />
    );
    const caret = getByRole("button", { name: /more options/i });
    fireEvent.click(caret);
    expect(getByRole("menu")).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(caret);
  });

  it("ArrowDown / ArrowUp / Home / End navigate between menu items including disabled ones", () => {
    const { getByRole, getByText } = render(
      <NewBundleButton {...defaultProps} onOpenFolder={undefined} />
    );
    const caret = getByRole("button", { name: /more options/i });
    fireEvent.click(caret);

    const openFolderItem = getByText(/open folder/i).closest("button")!;
    const importItem = getByText(/^import$/i).closest("button")!;

    fireEvent.keyDown(caret, { key: "ArrowDown" });
    expect(document.activeElement).toBe(openFolderItem);

    fireEvent.keyDown(openFolderItem, { key: "ArrowDown" });
    expect(document.activeElement).toBe(importItem);

    fireEvent.keyDown(importItem, { key: "ArrowUp" });
    expect(document.activeElement).toBe(openFolderItem);

    fireEvent.keyDown(openFolderItem, { key: "End" });
    expect(document.activeElement).toBe(importItem);

    fireEvent.keyDown(importItem, { key: "Home" });
    expect(document.activeElement).toBe(openFolderItem);
  });
});
