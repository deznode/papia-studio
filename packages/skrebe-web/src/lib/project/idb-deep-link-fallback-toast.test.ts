// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const toastMock = vi.fn();
vi.mock("sonner", () => ({
  toast: (...args: unknown[]) => toastMock(...args),
}));

import {
  IDB_DEEP_LINK_FALLBACK_MESSAGE,
  IDB_DEEP_LINK_FALLBACK_TOAST_ID,
  showIdbDeepLinkFallbackToast,
} from "./idb-deep-link-fallback-toast";

function flushAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

describe("showIdbDeepLinkFallbackToast", () => {
  beforeEach(() => {
    toastMock.mockClear();
  });

  it("does NOT dispatch the toast synchronously (the rAF defer is the whole point)", async () => {
    // Regression guard for the Sonner timing race — see helper JSDoc.
    showIdbDeepLinkFallbackToast();

    expect(toastMock).not.toHaveBeenCalled();

    // Drain the scheduled rAF so it doesn't leak into the next test —
    // the browser's animation frame queue is shared across tests.
    await flushAnimationFrame();
  });

  it("dispatches the toast after one animation frame with the expected id + message", async () => {
    showIdbDeepLinkFallbackToast();

    await flushAnimationFrame();

    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock).toHaveBeenCalledWith(IDB_DEEP_LINK_FALLBACK_MESSAGE, {
      id: IDB_DEEP_LINK_FALLBACK_TOAST_ID,
    });
  });

  it("emits the toast id on every call so sonner can dedupe", async () => {
    showIdbDeepLinkFallbackToast();
    showIdbDeepLinkFallbackToast();

    await flushAnimationFrame();

    expect(toastMock).toHaveBeenCalledTimes(2);
    for (const call of toastMock.mock.calls) {
      expect(call[1]).toEqual({ id: IDB_DEEP_LINK_FALLBACK_TOAST_ID });
    }
  });
});
