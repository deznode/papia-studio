/**
 * Version comparison helpers for the glossary marketplace (spec-043 T-04).
 *
 * Thin wrapper around `semver` for the two comparisons the marketplace
 * actually uses:
 *   - `hasUpdate(installed, latest)` — does the catalog ship a newer version
 *     than what the user has installed?
 *   - `compareSemver(a, b)` — total-order comparator returning a literal
 *     `-1 | 0 | 1` so callers can use it with `Array.prototype.sort`
 *     without re-narrowing.
 *
 * Pre-release semantics follow semver-2.0.0: `1.0.0-rc.1` is LESS than
 * `1.0.0`. Build metadata (`+abc`) is ignored. Invalid inputs throw a
 * `MarketplaceError` so the caller's typed-error funnel catches them
 * with the rest of the marketplace error family.
 *
 * No coercion — the catalog schemas already require strict semver, so
 * a lenient `coerce()` would only paper over an upstream bug.
 */

import { compare, valid } from "semver";
import { MarketplaceError } from "./types.js";

/**
 * Returns `true` when `latest` is strictly newer than `installed`.
 * Equal versions and downgrades both return `false`.
 *
 * Throws `MarketplaceError` if either input is not valid strict semver.
 */
export function hasUpdate(installed: string, latest: string): boolean {
  return compareSemver(installed, latest) === -1;
}

/**
 * Total-order comparison: returns `-1` when `a < b`, `0` when equal,
 * `1` when `a > b`. Suitable for `Array.prototype.sort` directly.
 *
 * Throws `MarketplaceError` if either input is not valid strict semver.
 */
export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  assertSemver(a, "a");
  assertSemver(b, "b");
  // `semver.compare` already returns -1 | 0 | 1, but its declared return
  // type is `1 | 0 | -1` ordered differently and the JSDoc allows wider
  // numbers in some forks — re-narrow defensively so the literal union
  // is preserved at our boundary.
  const result = compare(a, b);
  if (result < 0) return -1;
  if (result > 0) return 1;
  return 0;
}

function assertSemver(value: string, label: string): void {
  if (typeof value !== "string" || valid(value) === null) {
    throw new MarketplaceError(
      `invalid semver for ${label}: ${JSON.stringify(value)}`
    );
  }
}
