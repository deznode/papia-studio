import { describe, it, expect, vi } from "vitest";
import { runQueue } from "../concurrency.js";

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const t = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true }
    );
  });
}

describe("runQueue", () => {
  it("returns results in input order regardless of completion order", async () => {
    const items = [30, 10, 20, 5];
    const results = await runQueue({
      items,
      concurrency: 4,
      worker: async (n) => {
        await delay(n);
        return n * 2;
      },
    });
    expect(
      results.map((r) => (r.status === "fulfilled" ? r.value : null))
    ).toEqual([60, 20, 40, 10]);
  });

  it("respects concurrency=1 (serial)", async () => {
    const order: number[] = [];
    let inflight = 0;
    let peak = 0;
    const items = [0, 1, 2, 3];
    await runQueue({
      items,
      concurrency: 1,
      worker: async (n) => {
        inflight++;
        peak = Math.max(peak, inflight);
        await delay(5);
        order.push(n);
        inflight--;
        return n;
      },
    });
    expect(peak).toBe(1);
    expect(order).toEqual([0, 1, 2, 3]);
  });

  it("respects concurrency cap (never exceeds N in-flight)", async () => {
    let inflight = 0;
    let peak = 0;
    const items = Array.from({ length: 12 }, (_, i) => i);
    await runQueue({
      items,
      concurrency: 4,
      worker: async (n) => {
        inflight++;
        peak = Math.max(peak, inflight);
        await delay(10);
        inflight--;
        return n;
      },
    });
    expect(peak).toBe(4);
  });

  it("per-worker errors do not stop the queue (rejected results returned)", async () => {
    const items = [0, 1, 2, 3];
    const results = await runQueue({
      items,
      concurrency: 2,
      worker: async (n) => {
        if (n === 1) throw new Error("boom");
        return n;
      },
    });
    expect(results[0]).toEqual({ status: "fulfilled", value: 0 });
    expect(results[1]).toMatchObject({
      status: "rejected",
      reason: expect.any(Error),
    });
    expect(results[2]).toEqual({ status: "fulfilled", value: 2 });
    expect(results[3]).toEqual({ status: "fulfilled", value: 3 });
  });

  it("outer cancellation skips pending items and aborts in-flight workers", async () => {
    const ac = new AbortController();
    const items = Array.from({ length: 8 }, (_, i) => i);
    const started: number[] = [];
    const settled: number[] = [];

    const promise = runQueue({
      items,
      concurrency: 2,
      signal: ac.signal,
      worker: async (n, signal) => {
        started.push(n);
        try {
          await delay(50, signal);
          settled.push(n);
          return n;
        } catch (err) {
          settled.push(-n - 1);
          throw err;
        }
      },
    });

    // Let the first batch start, then cancel.
    await delay(10);
    expect(started.length).toBe(2);
    ac.abort();

    const results = await promise;
    // First two should have been aborted (rejected), remaining six skipped.
    expect(results[0]?.status === "rejected").toBe(true);
    expect(results[1]?.status === "rejected").toBe(true);
    for (let i = 2; i < 8; i++) {
      expect(results[i]).toEqual({ status: "skipped" });
    }
  });

  it("aborts immediately when outer signal is already aborted", async () => {
    const ac = new AbortController();
    ac.abort();
    const worker = vi.fn(async (n: number) => n);
    const results = await runQueue({
      items: [0, 1, 2],
      concurrency: 4,
      signal: ac.signal,
      worker,
    });
    expect(worker).not.toHaveBeenCalled();
    expect(results.every((r) => r.status === "skipped")).toBe(true);
  });

  it("returns an empty array for an empty input", async () => {
    const results = await runQueue({
      items: [],
      concurrency: 4,
      worker: async () => 0,
    });
    expect(results).toEqual([]);
  });

  it("reports progress in completion order with monotonically increasing doneCount", async () => {
    const events: Array<{ index: number; doneCount: number }> = [];
    const items = [30, 5, 20];
    await runQueue({
      items,
      concurrency: 3,
      worker: async (n) => {
        await delay(n);
        return n;
      },
      onProgress: ({ index, doneCount }) => events.push({ index, doneCount }),
    });
    expect(events.length).toBe(3);
    expect(events.map((e) => e.doneCount)).toEqual([1, 2, 3]);
    expect(events.map((e) => e.index).sort()).toEqual([0, 1, 2]);
  });

  it("clamps concurrency=0 to a sane minimum (1)", async () => {
    let inflight = 0;
    let peak = 0;
    await runQueue({
      items: [1, 2, 3],
      concurrency: 0,
      worker: async (n) => {
        inflight++;
        peak = Math.max(peak, inflight);
        await delay(2);
        inflight--;
        return n;
      },
    });
    expect(peak).toBe(1);
  });
});
