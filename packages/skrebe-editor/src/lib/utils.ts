/**
 * Package-local pure utilities (spec 051, W2).
 *
 * Only the helpers the moved editor surface needs are copied here from
 * skrebe-web's `lib/utils.ts`, keeping the package free of host-only utilities
 * (className mergers, Dexie helpers, etc.).
 */

/**
 * Escape a string for safe use inside a `RegExp` source. Copied verbatim from
 * skrebe-web `lib/utils.ts` — used by the glossary decoration / gap extensions.
 */
export function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
