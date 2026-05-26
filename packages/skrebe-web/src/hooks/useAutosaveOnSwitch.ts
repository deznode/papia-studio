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
  /**
   * Optional (#110): the loaded bundle's on-disk extension (e.g. "mdx").
   * Defense-in-depth only — in non-production builds, a `console.warn` fires
   * if the `activePath` being written disagrees with this extension, flagging
   * a potential orphan write (writing `<id>.md` beside an existing `<id>.mdx`).
   * Does not alter what is written; the caller is responsible for handing a
   * correct path. No-op in production.
   */
  expectedExtension?: string;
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
  expectedExtension,
}: UseAutosaveOnSwitchOptions): UseAutosaveOnSwitchResult {
  // Refs hold the latest values so timers and event listeners don't capture
  // stale closures. Writes happen in an effect so we don't mutate refs during
  // render (react-hooks/refs).
  const adapterRef = useRef(adapter);
  // `bufferedRef` pairs the path with the content the user typed for THAT
  // path. Updated atomically as one object so async flushes (visibility,
  // unmount, manual flush) never read a path/content pair that drifted apart
  // mid-render. The companion `bufferedDirtyRef` flag tracks whether the
  // pair represents real user edits for `path` (true) or stale content
  // inherited from a just-completed switch where the new bundle hasn't
  // loaded yet (false). The cross-bundle race relies on the latter — the
  // parent re-renders with `activePath = NEW` but `content` is still the
  // OLD bundle's text, and an unmount in that window must NOT write that
  // pair (which would corrupt the new file).
  const bufferedRef = useRef<{ path: string | null; content: string }>({
    path: activePath,
    content,
  });
  // Initialized to `true`: on first mount, content is the file the editor
  // just opened, and an immediate unmount should still flush it (matches
  // the existing "flushes pending edits on unmount" contract). Set to
  // `false` whenever the switch effect rebinds `bufferedRef` to a new
  // path — those frames hold stale content until the schedule effect sees
  // a genuine content update for the new path.
  const bufferedDirtyRef = useRef(activePath !== null);
  const enabledRef = useRef(enabled);
  const onAfterWriteRef = useRef(onAfterWrite);
  const onErrorRef = useRef(onError);
  const onBeforeWriteRef = useRef(onBeforeWrite);
  const expectedExtensionRef = useRef(expectedExtension);

  useEffect(() => {
    adapterRef.current = adapter;
    enabledRef.current = enabled;
    onAfterWriteRef.current = onAfterWrite;
    onErrorRef.current = onError;
    onBeforeWriteRef.current = onBeforeWrite;
    expectedExtensionRef.current = expectedExtension;
  });

  /**
   * Last successfully-written content per path. Used to skip no-op flushes
   * (the "no flush when nothing changed" criterion). Map keys are paths;
   * values are the content string we last wrote to disk.
   */
  const lastWrittenRef = useRef<Map<string, string>>(new Map());
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Track the (path, content) pair the schedule effect last acted on.
  // When `activePath` flips to a new file but `content` is unchanged from
  // the prior render, the new (path, content) pair is a post-switch
  // carryover (the parent set the new path but the bundle loader hasn't
  // supplied the new file's text yet). The schedule effect detects that
  // shape and skips — no timer scheduled, no dirty flag set, no buffer
  // overwrite — so the unmount/visibility paths can't write the prior
  // bundle's text under the new path.
  const lastScheduledPathRef = useRef<string | null>(activePath);
  const lastScheduledContentRef = useRef(content);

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
      // #110 defense-in-depth: warn (dev only) if the path we're about to
      // write disagrees with the loaded bundle's extension — the signature of
      // an orphan write (`<id>.md` beside an existing `<id>.mdx`).
      if (
        process.env.NODE_ENV !== "production" &&
        expectedExtensionRef.current
      ) {
        const dot = path.lastIndexOf(".");
        const actualExt = dot >= 0 ? path.slice(dot + 1).toLowerCase() : "";
        if (actualExt !== expectedExtensionRef.current.toLowerCase()) {
          console.warn(
            `[useAutosaveOnSwitch] writing "${path}" but the loaded bundle's ` +
              `extension is ".${expectedExtensionRef.current}" — possible ` +
              `orphan write (see #110).`
          );
        }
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

  // Flush previous file on switch using the paired (path, content) we last
  // buffered for that path. Runs BEFORE the schedule effect so the previous
  // pair isn't overwritten before we read it. After flushing, rebind
  // `bufferedRef` to the new path and mark it CLEAN — until the schedule
  // effect below sees a *genuine* content update for the new path, async
  // flushes must skip (the prop `content` may still be the old bundle's
  // text in the post-switch carryover render).
  useEffect(() => {
    const previous = bufferedRef.current;
    const pathChanged = previous.path !== activePath;
    if (
      pathChanged &&
      previous.path !== null &&
      bufferedDirtyRef.current &&
      enabledRef.current
    ) {
      void writeNow(previous.path, previous.content);
    }
    if (pathChanged) {
      bufferedRef.current = { path: activePath, content };
      bufferedDirtyRef.current = false;
    }
  }, [activePath, content, writeNow]);

  // Schedule debounced write whenever content changes for the active file.
  // Also rebinds `bufferedRef` to the latest pair AND marks it dirty — but
  // ONLY if this isn't a post-switch carryover render (path just changed
  // while content stayed the same — meaning content was authored for the
  // PREVIOUS path and the parent's bundle loader hasn't supplied the new
  // path's text yet). Without this guard, the carryover render would mark
  // the buffer dirty with stale content and the timer / unmount-flush /
  // visibility-flush would corrupt the new file.
  useEffect(() => {
    if (!enabled || activePath === null) return;

    const isPostSwitchCarryover =
      activePath !== lastScheduledPathRef.current &&
      content === lastScheduledContentRef.current;
    lastScheduledPathRef.current = activePath;
    lastScheduledContentRef.current = content;
    if (isPostSwitchCarryover) return;

    bufferedRef.current = { path: activePath, content };
    bufferedDirtyRef.current = true;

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

  // Flush on visibility hidden. Cheap listener; mounted once.
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "hidden") return;
      if (!bufferedDirtyRef.current) return;
      const { path, content: body } = bufferedRef.current;
      if (!path || !enabledRef.current) return;
      void writeNow(path, body);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [writeNow]);

  // Flush on unmount. Uses the paired (path, content) AND the dirty flag,
  // so a cross-bundle navigation that flips `activePath` to NEW before the
  // bundle loader has supplied NEW's content cannot leak the previous
  // bundle's text under NEW at unmount time.
  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      if (!bufferedDirtyRef.current) return;
      const { path, content: body } = bufferedRef.current;
      if (!path || !enabledRef.current) return;
      void writeNow(path, body);
    };
  }, [writeNow]);

  return { flush };
}
