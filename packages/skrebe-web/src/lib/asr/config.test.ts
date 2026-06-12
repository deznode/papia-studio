// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";

import { __resetLoopbackTokenCache } from "@/lib/desktop/shell";

import { getLoopbackHeaders } from "./config";

function setShell(getLoopbackTokenImpl: (() => Promise<string>) | null): void {
  if (getLoopbackTokenImpl) {
    (window as Window).electronAPI = { getLoopbackToken: getLoopbackTokenImpl };
  } else {
    delete (window as Window).electronAPI;
  }
}

afterEach(() => {
  setShell(null);
  __resetLoopbackTokenCache();
});

describe("getLoopbackHeaders", () => {
  it("returns {} in a normal browser tab (invariance: no new header)", async () => {
    setShell(null);
    await expect(getLoopbackHeaders()).resolves.toEqual({});
  });

  it("returns the bearer header inside the desktop shell", async () => {
    setShell(() => Promise.resolve("xyz-token"));
    await expect(getLoopbackHeaders()).resolves.toEqual({
      Authorization: "Bearer xyz-token",
    });
  });
});
