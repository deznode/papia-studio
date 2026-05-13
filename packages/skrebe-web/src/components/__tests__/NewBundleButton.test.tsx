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
});
