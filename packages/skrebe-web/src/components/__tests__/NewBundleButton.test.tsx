// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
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
});
