/**
 * File System Access API ambient types.
 *
 * `FileSystemDirectoryHandle` and friends ship in the TypeScript DOM lib
 * (we explicitly add `dom.asynciterable` in `tsconfig.json` to enable
 * `dirHandle.values()`), but `window.showDirectoryPicker()` is not exposed
 * by `lib.dom.d.ts` at our current TS version. This file augments `Window`
 * so the call site in `app/page.tsx` typechecks without `// @ts-expect-error`
 * scaffolding.
 *
 * Spec: https://wicg.github.io/file-system-access/
 */

interface DirectoryPickerOptions {
  id?: string;
  startIn?:
    | "desktop"
    | "documents"
    | "downloads"
    | "music"
    | "pictures"
    | "videos"
    | FileSystemHandle;
  mode?: "read" | "readwrite";
}

interface Window {
  showDirectoryPicker(
    options?: DirectoryPickerOptions
  ): Promise<FileSystemDirectoryHandle>;
}
