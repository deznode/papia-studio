import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { debounce } from "../debounce.js";

describe("debounce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("only invokes the wrapped function once after the trailing window settles", () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 100);

    debounced("a");
    debounced("b");
    debounced("c");

    vi.advanceTimersByTime(50);
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(60);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith("c");
  });

  it("passes the latest arguments through to the wrapped function", () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 50);

    debounced(1, "x");
    debounced(2, "y");

    vi.runAllTimers();
    expect(fn).toHaveBeenCalledExactlyOnceWith(2, "y");
  });

  it("cancel() prevents a pending invocation from firing", () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 100);

    debounced("first");
    debounced.cancel();

    vi.runAllTimers();
    expect(fn).not.toHaveBeenCalled();
  });

  it("cancel() is a no-op when nothing is pending", () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 100);

    expect(() => debounced.cancel()).not.toThrow();
    vi.runAllTimers();
    expect(fn).not.toHaveBeenCalled();
  });

  it("continues to debounce after cancel()", () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 50);

    debounced("a");
    debounced.cancel();
    debounced("b");

    vi.runAllTimers();
    expect(fn).toHaveBeenCalledExactlyOnceWith("b");
  });

  it("handles async wrapped functions without awaiting them", () => {
    const fn = vi.fn(async (x: string) => `value-${x}`);
    const debounced = debounce(fn, 50);

    debounced("y");
    vi.runAllTimers();
    expect(fn).toHaveBeenCalledExactlyOnceWith("y");
  });
});
