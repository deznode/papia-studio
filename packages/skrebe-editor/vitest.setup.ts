/**
 * jsdom test setup (spec 051, W3). Component + controller tests (`*.test.tsx`)
 * mount real React trees — including CodeMirror via `EditorView` and the
 * `useIsMobile` matchMedia read — which jsdom does not fully implement. These
 * shims keep those mounts from throwing. Pure `*.test.ts` files (which run in
 * node per their own docblock) are unaffected.
 */

import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
});

// `useIsMobile` reads `window.matchMedia` on mount; jsdom omits it.
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
}

// CodeMirror measures with Range rects; jsdom returns nothing useful, so stub
// them to harmless zero-rects rather than let CM6 throw on mount.
if (typeof Range !== "undefined") {
  const zeroRect = (): DOMRect =>
    ({
      top: 0,
      left: 0,
      bottom: 0,
      right: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;

  Range.prototype.getBoundingClientRect = zeroRect;
  Range.prototype.getClientRects = function getClientRects() {
    return {
      length: 0,
      item: () => null,
      [Symbol.iterator]: function* () {},
    } as unknown as DOMRectList;
  };
}
