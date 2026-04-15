import { describe, it, expect } from 'vitest';
import {
  variantToPreference,
  preferenceToVariant,
  preferenceToWordlistDialects,
  isDialectCompatible,
  filterByDialect,
} from './mapping';
import { getWordList } from '../alupec/wordlist';

describe('variantToPreference', () => {
  it('maps Sotavento to sotavento', () => {
    expect(variantToPreference('Sotavento')).toBe('sotavento');
  });

  it('maps Barlavento to barlavento', () => {
    expect(variantToPreference('Barlavento')).toBe('barlavento');
  });
});

describe('preferenceToVariant', () => {
  it('maps sotavento to Sotavento', () => {
    expect(preferenceToVariant('sotavento')).toBe('Sotavento');
  });

  it('maps barlavento to Barlavento', () => {
    expect(preferenceToVariant('barlavento')).toBe('Barlavento');
  });

  it('maps general to Sotavento (default)', () => {
    expect(preferenceToVariant('general')).toBe('Sotavento');
  });
});

describe('preferenceToWordlistDialects', () => {
  it('sotavento includes badiu and common', () => {
    expect(preferenceToWordlistDialects('sotavento')).toEqual(['badiu', 'common']);
  });

  it('barlavento includes sanpajudu and common', () => {
    expect(preferenceToWordlistDialects('barlavento')).toEqual(['sanpajudu', 'common']);
  });

  it('general includes all three', () => {
    expect(preferenceToWordlistDialects('general')).toEqual(['badiu', 'sanpajudu', 'common']);
  });
});

describe('isDialectCompatible', () => {
  it('badiu is compatible with sotavento', () => {
    expect(isDialectCompatible('badiu', 'sotavento')).toBe(true);
  });

  it('sanpajudu is compatible with barlavento', () => {
    expect(isDialectCompatible('sanpajudu', 'barlavento')).toBe(true);
  });

  it('common is compatible with any preference', () => {
    expect(isDialectCompatible('common', 'sotavento')).toBe(true);
    expect(isDialectCompatible('common', 'barlavento')).toBe(true);
    expect(isDialectCompatible('common', 'general')).toBe(true);
  });

  it('badiu is NOT compatible with barlavento', () => {
    expect(isDialectCompatible('badiu', 'barlavento')).toBe(false);
  });

  it('sanpajudu is NOT compatible with sotavento', () => {
    expect(isDialectCompatible('sanpajudu', 'sotavento')).toBe(false);
  });

  it('everything is compatible with general', () => {
    expect(isDialectCompatible('badiu', 'general')).toBe(true);
    expect(isDialectCompatible('sanpajudu', 'general')).toBe(true);
    expect(isDialectCompatible('common', 'general')).toBe(true);
  });
});

describe('filterByDialect', () => {
  const entries = [
    { word: 'djanta', dialect: 'badiu' as const },
    { word: 'seita', dialect: 'sanpajudu' as const },
    { word: 'kasa', dialect: 'common' as const },
  ];

  it('sotavento returns badiu + common', () => {
    const result = filterByDialect(entries, 'sotavento');
    const words = result.map((e) => e.word);
    expect(words).toContain('djanta');
    expect(words).toContain('kasa');
    expect(words).not.toContain('seita');
  });

  it('barlavento returns sanpajudu + common', () => {
    const result = filterByDialect(entries, 'barlavento');
    const words = result.map((e) => e.word);
    expect(words).toContain('seita');
    expect(words).toContain('kasa');
    expect(words).not.toContain('djanta');
  });

  it('general returns all entries', () => {
    const result = filterByDialect(entries, 'general');
    expect(result).toHaveLength(3);
  });

  it('barlavento returns >0 entries from live wordlist', () => {
    const wordlist = getWordList();
    const barlavento = filterByDialect(wordlist.entries, 'barlavento');
    expect(barlavento.length).toBeGreaterThan(0);

    const sanpajudu = barlavento.filter((e) => e.dialect === 'sanpajudu');
    expect(sanpajudu.length).toBeGreaterThan(0);
  });
});
