/**
 * Pure version-snapshot helpers (spec 051, T-15).
 *
 * Relocated verbatim from skrebe-web's `lib/storage/versions.ts`. These operate
 * on `DocumentBundle` and depend only on `nanoid` + `@papia/text-core` — no
 * Dexie, no `StorageAdapter`. `useVersionHistory` (also moved in T-15) imports
 * them from here so the package's version-history surface resolves internally.
 */

import { nanoid } from "nanoid";
import type { DocumentBundle, Version } from "@papia/text-core";

/**
 * Create a version snapshot of the current bundle state.
 * Returns a new bundle with the version appended.
 */
export function createVersion(
  bundle: DocumentBundle,
  message?: string
): DocumentBundle {
  const version: Version = {
    id: nanoid(),
    timestamp: new Date().toISOString(),
    snapshot: {
      source: bundle.source?.text ?? "",
      target: bundle.target?.text ?? "",
    },
    ...(message !== undefined && { message }),
  };

  return {
    ...bundle,
    versions: [...bundle.versions, version],
  };
}

/**
 * Set or update the message on a version (makes it "named").
 */
export function renameVersion(
  bundle: DocumentBundle,
  versionId: string,
  message: string
): DocumentBundle {
  return {
    ...bundle,
    versions: bundle.versions.map((v) =>
      v.id === versionId ? { ...v, message } : v
    ),
  };
}

/**
 * Restore bundle content from a version.
 * Creates a safety snapshot of the current state first,
 * then replaces source + target from the selected version.
 *
 * An empty snapshot string for a side that was absent on the live bundle
 * is treated as the "absent at snapshot time" sentinel — leave the side
 * undefined rather than materializing { text: "" }, which would silently
 * flip a single-pane bundle (target-only or source-only) to bilingual.
 */
export function restoreVersion(
  bundle: DocumentBundle,
  versionId: string
): DocumentBundle | null {
  const version = bundle.versions.find((v) => v.id === versionId);
  if (!version) return null;

  // Create safety snapshot before restoring
  const withSafety = createVersion(bundle, "Before restore");

  const restored: DocumentBundle = {
    ...withSafety,
  };

  if (withSafety.source) {
    restored.source = { ...withSafety.source, text: version.snapshot.source };
  } else if (version.snapshot.source !== "") {
    restored.source = { text: version.snapshot.source };
  } else {
    delete restored.source;
  }

  if (withSafety.target) {
    restored.target = { ...withSafety.target, text: version.snapshot.target };
  } else if (version.snapshot.target !== "") {
    restored.target = { text: version.snapshot.target };
  } else {
    delete restored.target;
  }

  return restored;
}

/**
 * Remove a version by ID.
 */
export function deleteVersion(
  bundle: DocumentBundle,
  versionId: string
): DocumentBundle {
  return {
    ...bundle,
    versions: bundle.versions.filter((v) => v.id !== versionId),
  };
}

/**
 * Remove unnamed auto-snapshots older than the cutoff.
 * Named versions (with a message) are kept forever.
 * Returns the original bundle if nothing was pruned.
 */
export function pruneVersions(
  bundle: DocumentBundle,
  maxAgeDays: number = 30
): DocumentBundle {
  const cutoff = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;

  const pruned = bundle.versions.filter((v) => {
    // Named versions are never pruned
    if (v.message) return true;
    // Keep unnamed versions newer than cutoff
    return new Date(v.timestamp).getTime() > cutoff;
  });

  // Return original bundle if nothing changed
  if (pruned.length === bundle.versions.length) return bundle;

  return {
    ...bundle,
    versions: pruned,
  };
}

/**
 * Check whether the bundle content has changed since the latest version snapshot.
 * Returns true if content differs (a new snapshot should be created).
 * Returns true if there are no versions (first snapshot needed).
 */
export function hasContentChanged(bundle: DocumentBundle): boolean {
  if (bundle.versions.length === 0) return true;

  // Find the most recent version by timestamp
  const latest = [...bundle.versions].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  )[0];

  // versions.length > 0 was checked above, so latest is defined; guard
  // explicitly to satisfy noUncheckedIndexedAccess and fail-safe on corrupt data.
  if (!latest) return true;

  return (
    latest.snapshot.source !== (bundle.source?.text ?? "") ||
    latest.snapshot.target !== (bundle.target?.text ?? "")
  );
}
