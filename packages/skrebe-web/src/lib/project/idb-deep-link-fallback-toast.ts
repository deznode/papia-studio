/**
 * Surface a one-time, deferred toast when the editor route receives a
 * `?file=` deep-link in IDB storage mode.
 *
 * Why the rAF defer: `<SonnerToaster />` is mounted as a sibling of the
 * editor route segment, so on cold deep-link arrival the editor's
 * `useEffect` runs before the toaster has subscribed to sonner's store.
 * A synchronous `toast()` lands in the void. Deferring one paint frame
 * lets the toaster's listener mount; microtask and `setTimeout(0)` defers
 * proved insufficient during Wave B development.
 */
import { toast } from "sonner";

export const IDB_DEEP_LINK_FALLBACK_TOAST_ID = "idb-deeplink-fallback";
export const IDB_DEEP_LINK_FALLBACK_MESSAGE =
  "Deep-link requires filesystem mode — opening the bundle by ID instead.";

export function showIdbDeepLinkFallbackToast(): void {
  requestAnimationFrame(() => {
    toast(IDB_DEEP_LINK_FALLBACK_MESSAGE, {
      id: IDB_DEEP_LINK_FALLBACK_TOAST_ID,
    });
  });
}
