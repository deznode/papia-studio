/**
 * Vitest setup for DOM environment tests.
 *
 * Node 25+ exposes a broken `globalThis.localStorage` stub (plain object,
 * no Storage methods). This prevents happy-dom/jsdom from providing a
 * working implementation. We replace it with a spec-compliant in-memory
 * Storage before tests run.
 */

import { afterEach, vi } from "vitest";

/**
 * Next's app router, which is not mounted outside a real Next render.
 *
 * `useRouter()` throws `invariant expected app router to be mounted`, so any
 * component that navigates — `LocaleSwitcher`, and anything rendering it, which
 * now includes the marketing header and the app sidebar — fails to render at
 * all. Mocking it once here beats repeating the same stub in every suite that
 * happens to contain a navigating child.
 *
 * A test that asserts *on* navigation should still mock `@/i18n/navigation`
 * locally, so it holds its own spy (see `LocaleSwitcher.test.tsx`).
 */
vi.mock("next/navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/navigation")>();
  return {
    ...actual,
    useRouter: () => ({
      push: vi.fn(),
      replace: vi.fn(),
      refresh: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      prefetch: vi.fn(),
    }),
    usePathname: () => "/",
    useSearchParams: () => new URLSearchParams(),
    useParams: () => ({}),
  };
});

class MemoryStorage implements Storage {
  private store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.store.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, String(value));
  }
}

// Only replace if running in a DOM-like environment (happy-dom/jsdom)
if (typeof window !== "undefined") {
  // Unmount every React tree after each test. Testing Library only does this
  // by itself when vitest `globals` is on, and it is off here. A tree left
  // mounted can still have scheduler work queued (e.g. a setState in a mount
  // effect) when the environment is torn down, which then throws
  // "ReferenceError: window is not defined" as an unhandled error and fails
  // the run even though every test passed (EntryDetail.test.tsx on CI).
  const { cleanup } = await import("@testing-library/react");
  afterEach(() => {
    cleanup();
  });

  const storage = new MemoryStorage();
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    writable: true,
    configurable: true,
  });
  Object.defineProperty(window, "localStorage", {
    value: storage,
    writable: true,
    configurable: true,
  });
}
