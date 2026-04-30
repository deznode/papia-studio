"use client";

import { useState, useMemo, useCallback } from "react";
import type { DocumentBundle, Version } from "@papia/text-core";
import diff from "fast-diff";
import {
  createVersion,
  renameVersion as renameVersionHelper,
  restoreVersion as restoreVersionHelper,
  deleteVersion as deleteVersionHelper,
  hasContentChanged,
} from "@/lib/storage/versions";

/** Diff segment: [type, text] where -1=delete, 0=equal, 1=insert */
export type DiffSegment = [type: -1 | 0 | 1, text: string];

interface UseVersionHistoryOptions {
  bundle: DocumentBundle | null;
  onBundleChange: (bundle: DocumentBundle) => void;
}

interface UseVersionHistoryResult {
  /** Versions in reverse chronological order */
  versions: Version[];
  /** Currently selected version ID */
  selectedVersionId: string | null;
  /** Target text diff (selected version vs current) */
  targetDiff: DiffSegment[] | null;
  /** Source text diff (selected version vs current) */
  sourceDiff: DiffSegment[] | null;
  /** Create a snapshot of the current state */
  createSnapshot: (message?: string) => void;
  /** Rename a version */
  renameVersion: (versionId: string, message: string) => void;
  /** Restore from a version (creates safety snapshot first) */
  restoreVersion: (versionId: string) => void;
  /** Delete a version */
  deleteVersion: (versionId: string) => void;
  /** Select a version for diff viewing */
  selectVersion: (versionId: string | null) => void;
}

export function useVersionHistory({
  bundle,
  onBundleChange,
}: UseVersionHistoryOptions): UseVersionHistoryResult {
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    null
  );

  // Versions in reverse chronological order
  const versions = useMemo(() => {
    if (!bundle) return [];
    return [...bundle.versions].sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [bundle]);

  // Find selected version
  const selectedVersion = useMemo(() => {
    if (!selectedVersionId || !bundle) return null;
    return bundle.versions.find((v) => v.id === selectedVersionId) ?? null;
  }, [selectedVersionId, bundle]);

  // Target diff: selected version snapshot vs current text
  const targetDiff = useMemo<DiffSegment[] | null>(() => {
    if (!selectedVersion || !bundle) return null;
    return diff(
      selectedVersion.snapshot.target,
      bundle.target?.text ?? ""
    ) as DiffSegment[];
  }, [selectedVersion, bundle]);

  // Source diff: selected version snapshot vs current text
  const sourceDiff = useMemo<DiffSegment[] | null>(() => {
    if (!selectedVersion || !bundle) return null;
    return diff(
      selectedVersion.snapshot.source,
      bundle.source?.text ?? ""
    ) as DiffSegment[];
  }, [selectedVersion, bundle]);

  const createSnapshot = useCallback(
    (message?: string) => {
      if (!bundle) return;
      if (!hasContentChanged(bundle)) return;
      onBundleChange(createVersion(bundle, message));
    },
    [bundle, onBundleChange]
  );

  const renameVersion = useCallback(
    (versionId: string, message: string) => {
      if (!bundle) return;
      onBundleChange(renameVersionHelper(bundle, versionId, message));
    },
    [bundle, onBundleChange]
  );

  const restoreVersion = useCallback(
    (versionId: string) => {
      if (!bundle) return;
      const restored = restoreVersionHelper(bundle, versionId);
      if (restored) {
        onBundleChange(restored);
        setSelectedVersionId(null);
      }
    },
    [bundle, onBundleChange]
  );

  const deleteVersion = useCallback(
    (versionId: string) => {
      if (!bundle) return;
      if (selectedVersionId === versionId) {
        setSelectedVersionId(null);
      }
      onBundleChange(deleteVersionHelper(bundle, versionId));
    },
    [bundle, selectedVersionId, onBundleChange]
  );

  const selectVersion = useCallback((versionId: string | null) => {
    setSelectedVersionId(versionId);
  }, []);

  return {
    versions,
    selectedVersionId,
    targetDiff,
    sourceDiff,
    createSnapshot,
    renameVersion,
    restoreVersion,
    deleteVersion,
    selectVersion,
  };
}
