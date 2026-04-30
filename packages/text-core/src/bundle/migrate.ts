/**
 * Bundle migration helpers
 *
 * Read-time migration of older bundle versions to the current version.
 * Validation calls this before structural checks, so existing v0.2 bundles
 * in user IndexedDB silently upgrade on read without a Dexie schema bump.
 */

export function migrateBundle(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const data = raw as Record<string, unknown>;
  if (data.version === '0.2') return migrateV02toV03(data);
  return data;
}

function migrateV02toV03(data: Record<string, unknown>): Record<string, unknown> {
  return { ...data, version: '0.3' };
}
