/**
 * Vitest setup for DOM environment tests.
 *
 * Node 25+ exposes a broken `globalThis.localStorage` stub (plain object,
 * no Storage methods). This prevents happy-dom/jsdom from providing a
 * working implementation. We replace it with a spec-compliant in-memory
 * Storage before tests run.
 */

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
