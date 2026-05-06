import { describe, expect, it } from 'vitest';
import { slugifyTitle } from './slugify.js';

describe('slugifyTitle', () => {
  it('passes through ASCII alphanumerics with dashes', () => {
    expect(slugifyTitle('Brava Story')).toBe('brava-story');
    expect(slugifyTitle('lesson 01')).toBe('lesson-01');
  });

  it('strips combining diacritics via NFKD', () => {
    expect(slugifyTitle('Manhã')).toBe('manha');
    expect(slugifyTitle('Conversação')).toBe('conversacao');
    expect(slugifyTitle('Niño')).toBe('nino');
  });

  it('collapses runs of non-alphanumerics into a single dash', () => {
    expect(slugifyTitle('foo___bar  baz')).toBe('foo-bar-baz');
    expect(slugifyTitle('a/b/c')).toBe('a-b-c');
    expect(slugifyTitle('hello!!! world???')).toBe('hello-world');
  });

  it('trims leading and trailing dashes', () => {
    expect(slugifyTitle('   spaced   ')).toBe('spaced');
    expect(slugifyTitle('---wrap---')).toBe('wrap');
  });

  it('caps at 80 characters', () => {
    const long = 'a'.repeat(200);
    expect(slugifyTitle(long)).toHaveLength(80);
  });

  it('returns empty string when nothing survives', () => {
    expect(slugifyTitle('')).toBe('');
    expect(slugifyTitle('   ')).toBe('');
    expect(slugifyTitle('!!!---???')).toBe('');
    // Only combining diacritics — strip leaves an empty string
    expect(slugifyTitle('́̂̃')).toBe('');
  });

  it('preserves Kriolu basenames untouched (no diacritics expected)', () => {
    expect(slugifyTitle('mininu di brava')).toBe('mininu-di-brava');
  });
});
