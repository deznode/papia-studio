// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const toastFn = vi.fn();
const toastDismiss = vi.fn();
const toastError = vi.fn();
vi.mock("sonner", () => ({
  toast: Object.assign((...args: unknown[]) => toastFn(...args), {
    dismiss: (...args: unknown[]) => toastDismiss(...args),
    error: (...args: unknown[]) => toastError(...args),
  }),
}));

const loadSavedDirHandle = vi.fn();
const requestSavedDirPermission = vi.fn();
vi.mock("@/lib/storage/dir-handle-store", () => ({
  loadSavedDirHandle: (...a: unknown[]) => loadSavedDirHandle(...a),
  requestSavedDirPermission: (...a: unknown[]) =>
    requestSavedDirPermission(...a),
}));

const FilesystemStorageAdapter = vi.fn();
vi.mock("@/lib/storage/fs-adapter", () => ({
  FilesystemStorageAdapter: function (handle: FileSystemDirectoryHandle) {
    FilesystemStorageAdapter(handle);
    return { __kind: "fs-adapter", handle };
  },
}));

import {
  AUTO_REOPEN_TOAST_ID,
  tryAutoReopenOnDeepLink,
} from "./auto-reopen-on-deep-link";

function flushAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

function fakeHandle(name: string, permission: PermissionState | "throw") {
  return {
    name,
    queryPermission: vi.fn(async () => {
      if (permission === "throw") throw new Error("not supported");
      return permission;
    }),
  } as unknown as FileSystemDirectoryHandle;
}

describe("tryAutoReopenOnDeepLink", () => {
  beforeEach(() => {
    toastFn.mockClear();
    toastDismiss.mockClear();
    toastError.mockClear();
    loadSavedDirHandle.mockReset();
    requestSavedDirPermission.mockReset();
    FilesystemStorageAdapter.mockClear();
  });

  it("returns no-saved-handle and skips toast when no handle was ever stored", async () => {
    loadSavedDirHandle.mockResolvedValueOnce(null);
    const activateFsMode = vi.fn();

    const outcome = await tryAutoReopenOnDeepLink({ activateFsMode });

    expect(outcome).toBe("no-saved-handle");
    expect(activateFsMode).not.toHaveBeenCalled();
    await flushAnimationFrame();
    expect(toastFn).not.toHaveBeenCalled();
  });

  it("returns no-saved-handle when queryPermission throws (Permission API unavailable)", async () => {
    const handle = fakeHandle("topic", "throw");
    loadSavedDirHandle.mockResolvedValueOnce({ handle, name: "topic" });
    const activateFsMode = vi.fn();

    const outcome = await tryAutoReopenOnDeepLink({ activateFsMode });

    expect(outcome).toBe("no-saved-handle");
    expect(activateFsMode).not.toHaveBeenCalled();
    await flushAnimationFrame();
    expect(toastFn).not.toHaveBeenCalled();
  });

  it("silently activates FS mode when permission is still granted (no toast)", async () => {
    const handle = fakeHandle("intro-python", "granted");
    loadSavedDirHandle.mockResolvedValueOnce({ handle, name: "intro-python" });
    const activateFsMode = vi.fn();

    const outcome = await tryAutoReopenOnDeepLink({ activateFsMode });

    expect(outcome).toBe("auto-granted");
    expect(activateFsMode).toHaveBeenCalledTimes(1);
    expect(activateFsMode).toHaveBeenCalledWith({
      fsAdapter: expect.objectContaining({ __kind: "fs-adapter" }),
      handle,
    });
    await flushAnimationFrame();
    expect(toastFn).not.toHaveBeenCalled();
  });

  it("shows an actionable toast (deferred one frame) when permission needs re-granting", async () => {
    const handle = fakeHandle("intro-python", "prompt");
    loadSavedDirHandle.mockResolvedValueOnce({ handle, name: "intro-python" });
    const activateFsMode = vi.fn();

    const outcome = await tryAutoReopenOnDeepLink({ activateFsMode });

    expect(outcome).toBe("actionable-toast-shown");
    expect(activateFsMode).not.toHaveBeenCalled();
    expect(toastFn).not.toHaveBeenCalled();

    await flushAnimationFrame();

    expect(toastFn).toHaveBeenCalledTimes(1);
    const [message, opts] = toastFn.mock.calls[0]! as [
      string,
      { id: string; action: { label: string; onClick: () => Promise<void> } },
    ];
    expect(message).toBe("Open from disk?");
    expect(opts.id).toBe(AUTO_REOPEN_TOAST_ID);
    expect(opts.action.label).toBe('Reopen "intro-python"');
  });

  it("activates FS mode and dismisses the toast when the action click succeeds", async () => {
    const handle = fakeHandle("intro-python", "prompt");
    loadSavedDirHandle.mockResolvedValueOnce({ handle, name: "intro-python" });
    requestSavedDirPermission.mockResolvedValueOnce(handle);
    const activateFsMode = vi.fn();

    await tryAutoReopenOnDeepLink({ activateFsMode });
    await flushAnimationFrame();

    const opts = toastFn.mock.calls[0]![1] as {
      action: { onClick: () => Promise<void> };
    };
    await opts.action.onClick();

    expect(activateFsMode).toHaveBeenCalledTimes(1);
    expect(activateFsMode).toHaveBeenCalledWith({
      fsAdapter: expect.objectContaining({ __kind: "fs-adapter" }),
      handle,
    });
    expect(toastDismiss).toHaveBeenCalledWith(AUTO_REOPEN_TOAST_ID);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("calls onPermissionDenied and surfaces an error toast when the user denies the gesture prompt", async () => {
    const handle = fakeHandle("intro-python", "prompt");
    loadSavedDirHandle.mockResolvedValueOnce({ handle, name: "intro-python" });
    requestSavedDirPermission.mockResolvedValueOnce(null);
    const activateFsMode = vi.fn();
    const onPermissionDenied = vi.fn();

    await tryAutoReopenOnDeepLink({ activateFsMode, onPermissionDenied });
    await flushAnimationFrame();

    const opts = toastFn.mock.calls[0]![1] as {
      action: { onClick: () => Promise<void> };
    };
    await opts.action.onClick();

    expect(activateFsMode).not.toHaveBeenCalled();
    expect(onPermissionDenied).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastError.mock.calls[0]![0]).toContain(
      'Could not reopen "intro-python"'
    );
    expect(toastDismiss).not.toHaveBeenCalled();
  });
});
