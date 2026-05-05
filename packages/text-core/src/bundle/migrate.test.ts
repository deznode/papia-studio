import { describe, it, expect } from 'vitest';
import { migrateBundle } from './migrate.js';

function v02Bundle(overrides?: Record<string, unknown>) {
  return {
    version: '0.2',
    meta: {
      id: 'test-id',
      title: 'Test',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      sourceLanguage: 'en',
      targetLanguage: 'kea',
    },
    source: { text: 'Hello' },
    target: { text: 'Ola' },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  };
}

describe('migrateBundle', () => {
  it('upgrades a v0.2 bundle to v0.3', () => {
    const result = migrateBundle(v02Bundle()) as Record<string, unknown>;
    expect(result.version).toBe('0.3');
  });

  it('preserves all other fields when migrating v0.2 → v0.3', () => {
    const input = v02Bundle({
      reviewLog: [{ id: 'r1', type: 'created', timestamp: '2026-01-01T00:00:00Z' }],
      versions: [
        { id: 'v1', timestamp: '2026-01-01T00:00:00Z', snapshot: { source: 'Hello', target: 'Ola' } },
      ],
    });
    const result = migrateBundle(input) as Record<string, unknown>;

    expect(result.version).toBe('0.3');
    expect(result.meta).toEqual(input.meta);
    expect(result.source).toEqual(input.source);
    expect(result.target).toEqual(input.target);
    expect(result.reviewLog).toEqual(input.reviewLog);
    expect(result.versions).toEqual(input.versions);
    expect(result.glossary).toEqual(input.glossary);
  });

  it('returns a v0.3 bundle unchanged', () => {
    const input = { ...v02Bundle(), version: '0.3' };
    const result = migrateBundle(input);
    expect(result).toBe(input);
  });

  it('returns null unchanged (validation handles)', () => {
    expect(migrateBundle(null)).toBeNull();
  });

  it('returns undefined unchanged (validation handles)', () => {
    expect(migrateBundle(undefined)).toBeUndefined();
  });

  it('returns string input unchanged (validation handles)', () => {
    expect(migrateBundle('not an object')).toBe('not an object');
  });

  it('returns number input unchanged (validation handles)', () => {
    expect(migrateBundle(42)).toBe(42);
  });

  it('returns object without version field unchanged (validation handles)', () => {
    const input = { meta: { id: 'x' } };
    const result = migrateBundle(input);
    expect(result).toBe(input);
  });

  it('does not mutate the input bundle', () => {
    const input = v02Bundle();
    migrateBundle(input);
    expect(input.version).toBe('0.2');
  });
});
