"use client";

import { useCallback, useEffect, useState } from "react";
import type { WordAlternative } from "@papia/text-core";
import {
  alternativesBridge,
  insertAlternative,
  type AlternativesRequest,
} from "./alternatives";

export interface AlternativesPopoverState {
  word: string;
  alternatives: WordAlternative[];
  anchor: { top: number; left: number } | null;
  onInsert: (alt: WordAlternative) => void;
  onClose: () => void;
}

/**
 * Owns the active Alternatives request and patches the module-level
 * `alternativesBridge` so the CM6 keymap can hand off to React (mirrors the
 * `suggestionBridge` / proofread wiring). Returns null when no popover is open.
 */
export function useAlternativesPopover(): AlternativesPopoverState | null {
  const [request, setRequest] = useState<AlternativesRequest | null>(null);

  useEffect(() => {
    alternativesBridge.open = (req) => setRequest(req);
    alternativesBridge.close = () => setRequest(null);
    return () => {
      alternativesBridge.open = () => {};
      alternativesBridge.close = () => {};
    };
  }, []);

  const onClose = useCallback(() => setRequest(null), []);

  if (!request) return null;

  return {
    word: request.word,
    alternatives: request.alternatives,
    anchor: request.coords,
    // The side effect (insertAlternative) must run OUTSIDE any setState updater:
    // React StrictMode double-invokes updaters in dev, which would dispatch the
    // replace twice — the second time against a now-stale range and crash CM6.
    onInsert: (alt: WordAlternative) => {
      insertAlternative(request.view, request.from, request.to, alt.word);
      setRequest(null);
    },
    onClose,
  };
}
