import { describe, it, expect } from 'vitest';
// @ts-expect-error -- ESM .mjs sibling, no ambient types.
import { buildDictionary } from '../build-cspell-dict.mjs';

const fixture = {
  version: '2.0.0-test',
  entries: [
    {
      word: 'kasa',
      dialect_variants: { badiu: ['kaza'], sanpajudu: [] },
      orthographic_variants: ['casa'],
    },
    {
      word: 'kantu',
      dialect_variants: { badiu: [], sanpajudu: ['kuantu'] },
      orthographic_variants: [],
    },
    {
      // Forbidden char (ç) — must be dropped.
      word: 'açao',
      dialect_variants: { badiu: [], sanpajudu: [] },
      orthographic_variants: [],
    },
    {
      // Casing test — must be lowercased.
      word: 'BABU',
      dialect_variants: { badiu: [], sanpajudu: [] },
      orthographic_variants: [],
    },
    {
      // Duplicate — must be dedupped.
      word: 'kasa',
      dialect_variants: { badiu: [], sanpajudu: [] },
      orthographic_variants: [],
    },
    {
      // Forbidden char in a variant — variant dropped, but main word kept.
      word: 'praka',
      dialect_variants: { badiu: ['praça'], sanpajudu: [] },
      orthographic_variants: [],
    },
  ],
};

function bodyLines(output: string): string[] {
  return output.split('\n').filter((line) => line && !line.startsWith('#'));
}

describe('build-cspell-dict :: buildDictionary', () => {
  it('emits a header comment block on the first lines', () => {
    const output = buildDictionary(fixture);
    expect(output.startsWith('# Kriolu')).toBe(true);
    expect(output).toMatch(/wordlist v2\.0\.0-test/);
  });

  it('lowercases entries', () => {
    const lines = bodyLines(buildDictionary(fixture));
    expect(lines).toContain('babu');
    expect(lines).not.toContain('BABU');
  });

  it('deduplicates repeated entries', () => {
    const lines = bodyLines(buildDictionary(fixture));
    expect(lines.filter((l) => l === 'kasa')).toHaveLength(1);
  });

  it('drops words containing forbidden ALUPEC characters', () => {
    const lines = bodyLines(buildDictionary(fixture));
    expect(lines).not.toContain('açao');
    expect(lines).not.toContain('praça');
    // But 'praka' (the main word) survives even when its variant is dropped.
    expect(lines).toContain('praka');
  });

  it('flattens dialect variants and orthographic variants', () => {
    const lines = bodyLines(buildDictionary(fixture));
    expect(lines).toContain('kasa');
    expect(lines).toContain('kaza');
    expect(lines).toContain('casa');
    expect(lines).toContain('kantu');
    expect(lines).toContain('kuantu');
  });

  it('produces deterministic output across two runs', () => {
    const a = buildDictionary(fixture);
    const b = buildDictionary(fixture);
    expect(a).toBe(b);
  });

  it('returns no entries for an empty wordlist', () => {
    const lines = bodyLines(buildDictionary({ version: '0', entries: [] }));
    expect(lines).toEqual([]);
  });

  it('survives entries with missing fields without throwing', () => {
    const output = buildDictionary({
      version: '0',
      entries: [
        // @ts-expect-error -- intentionally malformed
        { word: undefined },
        // @ts-expect-error -- intentionally malformed
        null,
        { word: 'oki' },
      ],
    });
    const lines = bodyLines(output);
    expect(lines).toContain('oki');
    expect(lines).toHaveLength(1);
  });

  it('sorts entries deterministically', () => {
    const lines = bodyLines(buildDictionary(fixture));
    const sortedCopy = [...lines].sort((a, b) =>
      new Intl.Collator('pt', { sensitivity: 'base' }).compare(a, b),
    );
    expect(lines).toEqual(sortedCopy);
  });
});
