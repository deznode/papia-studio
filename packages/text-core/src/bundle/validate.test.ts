import { describe, it, expect } from 'vitest';
import { validateBundle } from './validate';

/** Minimal valid bundle for testing */
function validBundle(overrides?: Record<string, unknown>) {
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

describe('validateBundle', () => {
  it('accepts a valid bundle', () => {
    const bundle = validBundle();
    expect(validateBundle(bundle)).toBe(bundle);
  });

  it('rejects null', () => {
    expect(() => validateBundle(null)).toThrow('expected object');
  });

  it('rejects non-object', () => {
    expect(() => validateBundle('string')).toThrow('expected object');
  });

  it('rejects wrong version', () => {
    expect(() => validateBundle(validBundle({ version: '0.1' }))).toThrow('Unsupported bundle version');
  });

  it('rejects missing meta', () => {
    expect(() => validateBundle(validBundle({ meta: undefined }))).toThrow('missing required fields');
  });

  it('rejects missing source', () => {
    expect(() => validateBundle(validBundle({ source: undefined }))).toThrow('missing required fields');
  });

  it('rejects missing target', () => {
    expect(() => validateBundle(validBundle({ target: undefined }))).toThrow('missing required fields');
  });

  it('rejects missing meta.id', () => {
    expect(() => validateBundle(validBundle({ meta: { sourceLanguage: 'en', targetLanguage: 'kea' } }))).toThrow('meta.id must be a non-empty string');
  });

  it('rejects empty meta.id', () => {
    const bundle = validBundle();
    (bundle.meta as Record<string, unknown>).id = '';
    expect(() => validateBundle(bundle)).toThrow('meta.id must be a non-empty string');
  });

  it('rejects numeric meta.id', () => {
    const bundle = validBundle();
    (bundle.meta as Record<string, unknown>).id = 123;
    expect(() => validateBundle(bundle)).toThrow('meta.id must be a non-empty string');
  });

  it('rejects missing meta.sourceLanguage', () => {
    const bundle = validBundle();
    delete (bundle.meta as Record<string, unknown>).sourceLanguage;
    expect(() => validateBundle(bundle)).toThrow('meta.sourceLanguage must be a string');
  });

  it('rejects missing meta.targetLanguage', () => {
    const bundle = validBundle();
    delete (bundle.meta as Record<string, unknown>).targetLanguage;
    expect(() => validateBundle(bundle)).toThrow('meta.targetLanguage must be a string');
  });

  it('rejects non-string source.text', () => {
    expect(() => validateBundle(validBundle({ source: { text: 42 } }))).toThrow('source.text must be a string');
  });

  it('rejects missing source.text', () => {
    expect(() => validateBundle(validBundle({ source: {} }))).toThrow('source.text must be a string');
  });

  it('rejects non-string target.text', () => {
    expect(() => validateBundle(validBundle({ target: { text: null } }))).toThrow('target.text must be a string');
  });

  it('accepts empty string source.text', () => {
    const bundle = validBundle({ source: { text: '' } });
    expect(validateBundle(bundle)).toBe(bundle);
  });

  it('accepts bundle with optional fields', () => {
    const bundle = validBundle({
      meta: {
        id: 'test-id',
        title: 'Test',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        sourceLanguage: 'en',
        targetLanguage: 'kea',
        dialect_preference: 'sotavento',
      },
    });
    expect(validateBundle(bundle)).toBe(bundle);
  });
});
