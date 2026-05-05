// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { isFilesystemModeAvailable } from "../feature-detect";

describe("isFilesystemModeAvailable", () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(
    globalThis.window,
    "showDirectoryPicker"
  );

  afterEach(() => {
    if (originalDescriptor) {
      Object.defineProperty(window, "showDirectoryPicker", originalDescriptor);
    } else {
      delete (window as unknown as Record<string, unknown>).showDirectoryPicker;
    }
  });

  it("returns true when window.showDirectoryPicker exists", () => {
    Object.defineProperty(window, "showDirectoryPicker", {
      value: () => Promise.resolve({}),
      configurable: true,
      writable: true,
    });
    expect(isFilesystemModeAvailable()).toBe(true);
  });

  it("returns false when window.showDirectoryPicker is missing", () => {
    delete (window as unknown as Record<string, unknown>).showDirectoryPicker;
    expect(isFilesystemModeAvailable()).toBe(false);
  });
});
