/**
 * Why this exists: when a user arrives at `/editor/[id]?file=<rel>` from an
 * external deep-link (e.g. the pipeline-app dashboard's "Editor → Skrebe"
 * affordance) in a fresh tab, `StorageModeProvider` defaults to `"idb"` and
 * the `?file=` payload is silently dropped because the FS adapter isn't
 * registered. The existing `showIdbDeepLinkFallbackToast` explains the
 * fallback but leaves the user to navigate back to `/skrebe` and click
 * Reopen — which loses the deep-link payload entirely.
 *
 * If the user has previously authorized a folder (saved handle survives in
 * the `dirHandles` IDB table), we can reuse that authorization in-place:
 *   - `queryPermission` returns `"granted"` → activate silently (zero UI).
 *     Browsers persist `readwrite` permission for the lifetime of the
 *     directory handle in many cases, especially within the same browsing
 *     session, so the common path after a recent Reopen is gesture-free.
 *   - otherwise we need a user gesture for `requestPermission`, so we
 *     surface a sticky actionable toast offering one-click reopen.
 *
 * The caller (the editor page) owns adapter registration + mode flip; this
 * helper only orchestrates the saved-handle check and the toast. Keeping
 * the React-state plumbing out of the helper makes it trivially testable
 * with a fake `activateFsMode` callback and a sonner mock.
 */
import { toast } from "sonner";
import { FilesystemStorageAdapter } from "@/lib/storage/fs-adapter";
import {
  loadSavedDirHandle,
  requestSavedDirPermission,
} from "@/lib/storage/dir-handle-store";

export const AUTO_REOPEN_TOAST_ID = "deep-link-auto-reopen";

export type AutoReopenOutcome =
  | "auto-granted"
  | "actionable-toast-shown"
  | "no-saved-handle";

interface ActivateFsModeArgs {
  fsAdapter: FilesystemStorageAdapter;
  handle: FileSystemDirectoryHandle;
}

interface TryAutoReopenArgs {
  /** Register the FS adapter + flip storage mode to `"fs"`. */
  activateFsMode: (args: ActivateFsModeArgs) => void;
  /**
   * Called when the user explicitly denies permission via the actionable
   * toast. Lets the caller clear the dangling `?file=` and reset state.
   */
  onPermissionDenied?: () => void;
}

export async function tryAutoReopenOnDeepLink(
  args: TryAutoReopenArgs
): Promise<AutoReopenOutcome> {
  const record = await loadSavedDirHandle();
  if (!record) return "no-saved-handle";

  // queryPermission does NOT require a user gesture — if the browser still
  // trusts us we can activate silently. requestPermission, on the other
  // hand, would be silently denied here because the React effect runs after
  // the navigation gesture has been consumed.
  let current: PermissionState | undefined;
  try {
    current = await record.handle.queryPermission({ mode: "readwrite" });
  } catch {
    // Permission API unavailable / handle invalid → fall through to the
    // generic fallback path. Mirrors the catch in `requestSavedDirPermission`.
    return "no-saved-handle";
  }

  if (current === "granted") {
    const fsAdapter = new FilesystemStorageAdapter(record.handle);
    args.activateFsMode({ fsAdapter, handle: record.handle });
    return "auto-granted";
  }

  // Sticky actionable toast — the user can click Reopen at any time. We
  // defer the toast call one animation frame for the same reason as
  // `showIdbDeepLinkFallbackToast`: SonnerToaster mounts as a sibling of
  // the editor route segment and a synchronous dispatch can land before
  // its store subscription.
  requestAnimationFrame(() => {
    toast(`Open from disk?`, {
      id: AUTO_REOPEN_TOAST_ID,
      description: `Reopen "${record.name}" to load the linked file.`,
      duration: Infinity,
      action: {
        label: `Reopen "${record.name}"`,
        onClick: async () => {
          const granted = await requestSavedDirPermission(record.handle);
          if (!granted) {
            toast.error(
              `Could not reopen "${record.name}". Permission was denied.`
            );
            args.onPermissionDenied?.();
            return;
          }
          const fsAdapter = new FilesystemStorageAdapter(granted);
          args.activateFsMode({ fsAdapter, handle: granted });
          toast.dismiss(AUTO_REOPEN_TOAST_ID);
        },
      },
    });
  });
  return "actionable-toast-shown";
}
