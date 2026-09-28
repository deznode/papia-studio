/**
 * Preserve the case pattern of the source word when replacing with target.
 * Handles ALL CAPS, Title Case, and lowercase patterns.
 * Single uppercase letters are treated as Title Case, not ALL CAPS.
 */
export function preserveCase(source: string, target: string): string {
  // Empty source or target means there is no case pattern to preserve.
  // Return target unchanged rather than dereferencing index 0.
  if (source.length === 0 || target.length === 0) return target;

  // Only treat as ALL CAPS if at least 2 uppercase letters
  const uppercaseCount = (source.match(/[A-Z]/g) || []).length;
  const isAllCaps = uppercaseCount >= 2 && source === source.toUpperCase();
  if (isAllCaps) return target.toUpperCase();

  const sourceFirst = source[0]!;
  const isTitleCase = sourceFirst === sourceFirst.toUpperCase();
  if (isTitleCase) return target[0]!.toUpperCase() + target.slice(1);

  return target;
}
