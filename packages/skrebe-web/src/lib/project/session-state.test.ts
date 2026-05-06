import { afterEach, describe, expect, it } from "vitest";
import {
  __resetSessionStateForTests,
  captureSessionState,
  clearSessionState,
  restoreSessionState,
} from "./session-state";

describe("session-state", () => {
  afterEach(() => {
    __resetSessionStateForTests();
  });

  it("round-trips capture → restore", () => {
    captureSessionState("drafts/lesson-01.md", { cursor: 42, scroll: 120 });

    expect(restoreSessionState("drafts/lesson-01.md")).toEqual({
      cursor: 42,
      scroll: 120,
    });
  });

  it("returns null for unknown paths", () => {
    expect(restoreSessionState("never-opened.md")).toBeNull();
  });

  it("overwrites prior snapshot under same key", () => {
    captureSessionState("a.md", { cursor: 1, scroll: 10 });
    captureSessionState("a.md", { cursor: 2, scroll: 20 });

    expect(restoreSessionState("a.md")).toEqual({ cursor: 2, scroll: 20 });
  });

  it("keeps separate state per path", () => {
    captureSessionState("drafts/a.md", { cursor: 5, scroll: 50 });
    captureSessionState("drafts/b.md", { cursor: 9, scroll: 90 });

    expect(restoreSessionState("drafts/a.md")).toEqual({
      cursor: 5,
      scroll: 50,
    });
    expect(restoreSessionState("drafts/b.md")).toEqual({
      cursor: 9,
      scroll: 90,
    });
  });

  it("clearSessionState drops the snapshot", () => {
    captureSessionState("doomed.md", { cursor: 7, scroll: 70 });
    clearSessionState("doomed.md");

    expect(restoreSessionState("doomed.md")).toBeNull();
  });

  it("clearSessionState is a no-op for unknown paths", () => {
    expect(() => clearSessionState("never-stored.md")).not.toThrow();
  });

  it("restoreSessionState returns a fresh object (no mutation leak)", () => {
    captureSessionState("a.md", { cursor: 10, scroll: 100 });
    const first = restoreSessionState("a.md")!;
    first.cursor = 999;

    const second = restoreSessionState("a.md");
    expect(second).toEqual({ cursor: 10, scroll: 100 });
  });

  it("does not persist across __resetSessionStateForTests", () => {
    captureSessionState("a.md", { cursor: 1, scroll: 1 });
    __resetSessionStateForTests();

    expect(restoreSessionState("a.md")).toBeNull();
  });
});
