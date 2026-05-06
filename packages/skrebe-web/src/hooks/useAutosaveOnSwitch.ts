"use client";

/**
 * useAutosaveOnSwitch — debounced write-back for the active file in
 * filesystem mode.
 *
 * Per Q4 (spec 036, 2026-05-06): no prompts, no dirty-dot UI surface. The
 * user never has to think about saving. We flush in three situations:
 *
 *   1. **Idle**: 500ms after the last edit (default; configurable via `delay`).
 *   2. **Switch**: when `activePath` changes, the previous (path, content)
 *      pair is flushed immediately so no edit is left behind.
 *   3. **Visibility hidden / unmount**: flushed immediately so window-close
 *      and tab-switch don't drop pending edits.
 *
 * "No flush when nothing changed" is enforced via a per-path snapshot of the
 * last-written content. `enabled=false` short-circuits all paths (used in
 * IDB mode, which doesn't have file-level autosave).
 */

import { useCallback, useEffect, useRef } from "react";
import type { StorageAdapter } from "@/lib/storage/adapter";

export interface UseAutosaveOnSwitchOptions {
  /** Storage adapter used to write the file. Must implement `writeFile()`. */
  adapter: StorageAdapter;
  /** Active file path (POSIX-relative). `null` means no file is open. */
  activePath: string | null;
  /** Current text content of the active file. */
  content: string;
  /** When false, the hook is inert (no flushes scheduled or performed). */
  enabled?: boolean;
  /** Idle debounce in ms before writing. Defaults to 500. */
  delay?: number;
  /**
   * Optional: invoked after every successful write. Lets the editor capture
   * mtime for external-edit detection (T-24). Receives the path and content
   * that were just written.
   */
  onAfterWrite?: (path: string, content: string) => void;
  /**
   * Optional: invoked when a write fails. Defaults to `console.error`.
   * Errors do not throw out of the hook — autosave is best-effort by design.
   */
  onError?: (path: string, error: unknown) => void;
  /**
   * Optional: gate run before each write. Return `false` to skip the write
   * (used by external-edit detection — T-24 — to avoid stomping concurrent
   * edits). When the gate returns false, `lastWritten` is NOT updated so a
   * subsequent edit retries the write after the user resolves the conflict.
   */
  onBeforeWrite?: (path: string, content: string) => Promise<boolean> | boolean;
}

export interface UseAutosaveOnSwitchResult {
  /** Force-flush the current pending write immediately. Returns the promise. */
  flush: () => Promise<void>;
}

export function useAutosaveOnSwitch({
  adapter,
  activePath,
  content,
  enabled = true,
  delay = 500,
  onAfterWrite,
  onError,
  onBeforeWrite,
}: UseAutosaveOnSwitchOptions): UseAutosaveOnSwitchResult {
  // Refs hold the latest values so timers and event listeners don't capture
  // stale closures. Writes happen in an effect so we don't mutate refs during
  // render (react-hooks/refs).
  const adapterRef = useRef(adapter);
  // `bufferedRef` pairs the path with the content the user typed for THAT
  // path. Updated atomically as one object so the unmount-flush can never
  // write the previous file's content under the new path. This guards the
  // cross-bundle navigation race where the parent re-renders with the new
  // `activePath` but the bundle loader hasn't caught up — without pairing,
  // an intermediate render could leave `activePathRef = NEW` while
  // `contentRef = OLD content`, then unmount writes OLD into NEW.
  const bufferedRef = useRef<{ path: string | null; content: string }>({
    path: activePath,
    content,
  });
  const enabledRef = useRef(enabled);
  const onAfterWriteRef = useRef(onAfterWrite);
  const onErrorRef = useRef(onError);
  const onBeforeWriteRef = useRef(onBeforeWrite);

  useEffect(() => {
    adapterRef.current = adapter;
    enabledRef.current = enabled;
    onAfterWriteRef.current = onAfterWrite;
    onErrorRef.current = onError;
    onBeforeWriteRef.current = onBeforeWrite;
  });

  /**
   * Last successfully-written content per path. Used to skip no-op flushes
   * (the "no flush when nothing changed" criterion). Map keys are paths;
   * values are the content string we last wrote to disk.
   */
  const lastWrittenRef = useRef<Map<string, string>>(new Map());
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const writeNow = useCallback(
    async (path: string, body: string): Promise<void> => {
      const lastWritten = lastWrittenRef.current.get(path);
      if (lastWritten === body) return; // unchanged → skip
      // External-edit gate. When the caller's onBeforeWrite returns false,
      // we skip THIS write but DO NOT update `lastWritten` — the next idle
      // edit retries after the user resolves the conflict (e.g. by reloading).
      if (onBeforeWriteRef.current) {
        let proceed: boolean;
        try {
          proceed = await onBeforeWriteRef.current(path, body);
        } catch (err) {
          if (onErrorRef.current) {
            onErrorRef.current(path, err);
          } else {
            console.error(`Autosave gate failed for ${path}:`, err);
          }
          return;
        }
        if (!proceed) return;
      }
      try {
        await adapterRef.current.writeFile(path, body);
        lastWrittenRef.current.set(path, body);
        onAfterWriteRef.current?.(path, body);
      } catch (err) {
        if (onErrorRef.current) {
          onErrorRef.current(path, err);
        } else {
          console.error(`Autosave failed for ${path}:`, err);
        }
      }
    },
    []
  );

  const flush = useCallback(async (): Promise<void> => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    const { path, content: body } = bufferedRef.current;
    if (!path || !enabledRef.current) return;
    await writeNow(path, body);
  }, [writeNow]);

  // Schedule debounced write whenever content changes for the active file.
  useEffect(() => {
    if (!enabled || activePath === null) return;

    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
    }
    const path = activePath;
    const body = content;
    timeoutRef.current = setTimeout(() => {
      timeoutRef.current = null;
      void writeNow(path, body);
    }, delay);

    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [activePath, content, enabled, delay, writeNow]);

  // Flush previous file on switch and atomically advance the buffered
  // (path, content) pair. We must read the previous pair BEFORE updating it
  // so the still-buffered content for the previous path can be written.
  useEffect(() => {
    const previous = bufferedRef.current;
    if (
      previous.path !== null &&
      previous.path !== activePath &&
      enabledRef.current
    ) {
      void writeNow(previous.path, previous.content);
    }
    bufferedRef.current = { path: activePath, content };
  }, [activePath, content, writeNow]);

  // Flush on visibility hidden. Cheap listener; mounted once.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "hidden") return;
      const { path, content: body } = bufferedRef.current;
      if (!path || !enabledRef.current) return;
      void writeNow(path, body);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [writeNow]);

  // Flush on unmount. Uses the paired (path, content) so we never write the
  // previous file's text under a freshly-set new path that the hook hasn't
  // owned a write for yet.
  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      const { path, content: body } = bufferedRef.current;
      if (!path || !enabledRef.current) return;
      void writeNow(path, body);
    };
  }, [writeNow]);

  return { flush };
}
