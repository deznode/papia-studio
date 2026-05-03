/**
 * Trailing-edge debounce: only the last call within `ms` runs after the window settles.
 * Returned function carries a `cancel()` method that clears any pending invocation.
 */
export interface DebouncedFn<T extends unknown[]> {
  (...args: T): void;
  cancel(): void;
}

export function debounce<T extends unknown[]>(
  fn: (...args: T) => void | Promise<void>,
  ms: number,
): DebouncedFn<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  const wrapped = ((...args: T) => {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      timer = undefined;
      void fn(...args);
    }, ms);
  }) as DebouncedFn<T>;

  wrapped.cancel = () => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  };

  return wrapped;
}
