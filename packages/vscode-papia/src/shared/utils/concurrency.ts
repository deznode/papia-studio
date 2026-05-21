/**
 * Bounded-concurrency queue runner. Walks `items`, dispatching up to
 * `concurrency` `worker(item, signal)` calls in parallel. Backpressure is
 * inherent: a new worker only starts after a slot frees up. Each result is
 * stored at the caller's input index, regardless of completion order.
 *
 * The optional outer `signal` is forwarded to in-flight workers (so they can
 * short-circuit) AND to the queue itself: pending items are skipped after
 * cancellation. Workers that throw do NOT cancel siblings — their slot's
 * result becomes a `RejectedResult`, and queue continues.
 *
 * Used by `lint-workspace` (T-21) to bound disk I/O + CPU when linting many
 * files. Living outside `commands/` because it has no VS Code dependency.
 */
export interface FulfilledResult<R> {
  status: "fulfilled";
  value: R;
}

export interface RejectedResult {
  status: "rejected";
  reason: unknown;
}

export interface SkippedResult {
  status: "skipped";
}

export type QueueResult<R> =
  | FulfilledResult<R>
  | RejectedResult
  | SkippedResult;

export interface RunQueueOptions<T, R> {
  items: readonly T[];
  concurrency: number;
  worker: (item: T, signal: AbortSignal, index: number) => Promise<R>;
  /** Outer cancellation. Cancellation skips pending items; in-flight workers receive the signal. */
  signal?: AbortSignal;
  /** Fires after each item completes (or is skipped). Useful for progress reporting. */
  onProgress?: (info: {
    index: number;
    result: QueueResult<R>;
    doneCount: number;
  }) => void;
}

/**
 * Run `worker` over `items` with at most `concurrency` in-flight at once.
 * Returns one `QueueResult` per input item, in input order, regardless of
 * completion order. Never rejects: per-worker errors surface as
 * `RejectedResult`; outer cancellation surfaces as `SkippedResult` for items
 * the queue never started.
 */
export async function runQueue<T, R>(
  opts: RunQueueOptions<T, R>
): Promise<QueueResult<R>[]> {
  const { items, concurrency, worker, signal, onProgress } = opts;
  const limit = Math.max(1, Math.min(concurrency, items.length || 1));
  const results: QueueResult<R>[] = new Array(items.length);
  if (items.length === 0) return results;

  // Per-task AbortController so that cancellation propagates to each worker
  // even if the outer signal is undefined or already aborted.
  const controllers = items.map(() => new AbortController());

  const onAbort = (): void => {
    for (const c of controllers) c.abort();
  };
  if (signal) {
    if (signal.aborted) onAbort();
    else signal.addEventListener("abort", onAbort, { once: true });
  }

  let nextIndex = 0;
  let doneCount = 0;

  async function runOne(): Promise<void> {
    while (true) {
      const i = nextIndex++;
      if (i >= items.length) return;

      // If the queue is cancelled, mark this item skipped and continue draining.
      if (signal?.aborted) {
        const skipped: SkippedResult = { status: "skipped" };
        results[i] = skipped;
        doneCount++;
        onProgress?.({ index: i, result: skipped, doneCount });
        continue;
      }

      let result: QueueResult<R>;
      try {
        const value = await worker(items[i] as T, controllers[i]!.signal, i);
        result = { status: "fulfilled", value };
      } catch (reason) {
        result = { status: "rejected", reason };
      }
      results[i] = result;
      doneCount++;
      onProgress?.({ index: i, result, doneCount });
    }
  }

  const runners: Promise<void>[] = [];
  for (let i = 0; i < limit; i++) {
    runners.push(runOne());
  }

  try {
    await Promise.all(runners);
  } finally {
    if (signal) signal.removeEventListener("abort", onAbort);
  }

  // Backfill any indices the loop never reached (defensive — every index is
  // assigned above, but a future refactor that pre-aborts mid-flight could
  // leave gaps).
  for (let i = 0; i < items.length; i++) {
    if (results[i] === undefined) {
      results[i] = { status: "skipped" };
    }
  }
  return results;
}
