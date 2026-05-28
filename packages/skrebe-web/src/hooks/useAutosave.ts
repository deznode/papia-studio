import { useEffect, useRef, useState, useCallback } from "react";

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface UseAutosaveOptions<T> {
  data: T;
  onSave: (data: T) => Promise<void>;
  delay?: number;
  enabled?: boolean;
}

interface UseAutosaveResult {
  status: SaveStatus;
  save: () => Promise<void>;
}

export function useAutosave<T>({
  data,
  onSave,
  delay = 500,
  enabled = true,
}: UseAutosaveOptions<T>): UseAutosaveResult {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const dataRef = useRef<T>(data);
  const isMountedRef = useRef(true);
  const pendingSaveRef = useRef(false);

  // Keep data ref updated. Effect (not render) write so we don't violate
  // the "no refs during render" rule; reads of `dataRef.current` in the
  // debounced save / unmount-save closures still see the latest commit.
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Manual save function
  const save = useCallback(async () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }

    setStatus("saving");
    try {
      await onSave(dataRef.current);
      if (isMountedRef.current) {
        setStatus("saved");
        // Reset to idle after showing "saved" briefly
        setTimeout(() => {
          if (isMountedRef.current) {
            setStatus("idle");
          }
        }, 2000);
      }
    } catch (err) {
      console.error("Autosave failed:", err);
      if (isMountedRef.current) {
        setStatus("error");
      }
    }
  }, [onSave]);

  // Debounced autosave effect
  useEffect(() => {
    if (!enabled) return;

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Don't save on initial mount
    if (!pendingSaveRef.current) {
      pendingSaveRef.current = true;
      return;
    }

    // Schedule new save
    timeoutRef.current = setTimeout(save, delay);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [data, delay, enabled, save]);

  // Cleanup and save on unmount
  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;

      // Save immediately on unmount if there's pending changes
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        // Fire and forget save
        onSave(dataRef.current).catch(console.error);
      }
    };
  }, [onSave]);

  return { status, save };
}
