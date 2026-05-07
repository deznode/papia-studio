import { db, type DirectoryHandleRecord } from "./db";

const LAST_OPENED_KEY = "lastOpened";

/**
 * Persist the user's last-opened folder handle so the home page can offer
 * a one-click "Reopen <name>" affordance on subsequent loads.
 *
 * Why a handle store, not just a remembered name:
 *   The browser's FileSystemDirectoryHandle is structured-cloneable and
 *   round-trips through IndexedDB intact. We store the live handle so
 *   `requestPermission()` can reopen the same folder without forcing the
 *   user back through the picker dialog.
 *
 * Best-effort: any failure (browser without IDB, quota error, handle no
 * longer valid) is swallowed — saved-handle UX is purely additive.
 */
export async function saveDirHandle(
  handle: FileSystemDirectoryHandle
): Promise<void> {
  try {
    await db.dirHandles.put({
      id: LAST_OPENED_KEY,
      handle,
      name: handle.name,
      savedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn("Failed to persist directory handle:", err);
  }
}

export async function loadSavedDirHandle(): Promise<DirectoryHandleRecord | null> {
  try {
    const record = await db.dirHandles.get(LAST_OPENED_KEY);
    return record ?? null;
  } catch {
    return null;
  }
}

export async function clearSavedDirHandle(): Promise<void> {
  try {
    await db.dirHandles.delete(LAST_OPENED_KEY);
  } catch {
    // best-effort
  }
}

/**
 * Re-acquire permission for a previously saved handle. Returns the handle
 * on success; null if permission was denied, the handle is invalid, or the
 * environment doesn't support the permission API.
 *
 * Must be invoked from a user gesture (click handler) — Chromium will
 * silently deny `requestPermission()` calls that aren't gesture-bound.
 */
export async function requestSavedDirPermission(
  handle: FileSystemDirectoryHandle
): Promise<FileSystemDirectoryHandle | null> {
  try {
    const current = await handle.queryPermission({ mode: "readwrite" });
    if (current === "granted") return handle;
    const result = await handle.requestPermission({ mode: "readwrite" });
    return result === "granted" ? handle : null;
  } catch {
    return null;
  }
}
