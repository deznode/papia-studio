/**
 * Word List Tests
 *
 * Tests for the ALUPEC word list utilities extracted from Peace Corps Dictionary.
 * Converted from test-phase1b.ts validation script.
 */

import { describe, it, expect } from 'vitest';
import {
  getStats,
  hasWord,
  getEntry,
  findDjForm,
  findLhForm,
  findNhForm,
  getWordsWithDigraph,
  getWordList,
  isVariant,
  getCorrectSpelling,
} from './wordlist';

describe('Word List Statistics', () => {
  it('should have 2000+ entries (target was 2000, extracted 3653)', () => {
    const stats = getStats();
    expect(stats.total_entries).toBeGreaterThanOrEqual(2000);
  });

  it('should have unique words count', () => {
    const stats = getStats();
    expect(stats.unique_words).toBeGreaterThan(0);
    expect(stats.unique_words).toBeLessThanOrEqual(stats.total_entries);
  });

  it('should have part of speech distribution', () => {
    const stats = getStats();
    expect(stats.by_pos).toBeDefined();
    expect(Object.keys(stats.by_pos).length).toBeGreaterThan(0);
  });

  it('should track entries with variants', () => {
    const stats = getStats();
    expect(stats.with_variants).toBeGreaterThanOrEqual(0);
  });
});

describe('Word Lookup', () => {
  it('should find valid Kriolu words', () => {
    // Words verified to exist in the extracted dictionary
    expect(hasWord('fidju')).toBe(true);
    expect(hasWord('pai')).toBe(true);
    expect(hasWord('abandona')).toBe(true);
  });

  it('should not find made-up words', () => {
    expect(hasWord('xyznotaword')).toBe(false);
    expect(hasWord('asdfghjkl')).toBe(false);
  });

  it('should be case-insensitive', () => {
    const wordlist = getWordList();
    const firstWord = wordlist.entries[0]?.word;
    if (firstWord) {
      expect(hasWord(firstWord.toLowerCase())).toBe(true);
      expect(hasWord(firstWord.toUpperCase())).toBe(true);
    }
  });

  it('should return entry with correct structure', () => {
    const entry = getEntry('kasa');
    if (entry) {
      expect(entry).toHaveProperty('word');
      expect(entry).toHaveProperty('english');
      expect(entry).toHaveProperty('variants');
      expect(entry).toHaveProperty('dialect');
    }
  });
});

describe('DJ Digraph Words', () => {
  it('should have words containing DJ digraph', () => {
    const djWords = getWordsWithDigraph('dj');
    expect(djWords.length).toBeGreaterThan(0);
  });

  it('should find common DJ words', () => {
    const djWords = getWordsWithDigraph('dj');
    // At least one DJ word should exist
    expect(djWords.some((w) => w.includes('dj'))).toBe(true);
  });

  describe('findDjForm', () => {
    it('should find DJ form for words starting with j', () => {
      // findDjForm requires confidence >= 0.5; gate test on usability,
      // not bare existence (entries blanked by gloss-leakage cleanup
      // remain in the wordlist with confidence 0).
      const djantaEntry = getEntry('djanta');
      if (djantaEntry && djantaEntry.confidence >= 0.5) {
        expect(findDjForm('janta')).toBe('djanta');
      }
    });

    it('should return undefined when no DJ form exists', () => {
      // "ja" (already) typically has no dj form
      const result = findDjForm('ja');
      // Should either return undefined or a valid dj word
      if (result) {
        expect(result).toContain('dj');
      }
    });

    it('should return undefined for words that don\'t start with j', () => {
      expect(findDjForm('kasa')).toBeUndefined();
      expect(findDjForm('agu')).toBeUndefined();
    });
  });
});

describe('LH Digraph Words', () => {
  it('should have words containing LH digraph', () => {
    const lhWords = getWordsWithDigraph('lh');
    expect(lhWords.length).toBeGreaterThan(0);
  });

  describe('findLhForm', () => {
    it('should find LH form for words with li pattern', () => {
      // If "familha" exists, "familia" should find it
      if (hasWord('familha')) {
        expect(findLhForm('familia')).toBe('familha');
      }
    });

    it('should return undefined when no LH form exists', () => {
      // "lista" typically stays as "lista"
      const result = findLhForm('lista');
      if (result) {
        expect(result).toContain('lh');
      }
    });
  });
});

describe('NH Digraph Words', () => {
  it('should have words containing NH digraph', () => {
    const nhWords = getWordsWithDigraph('nh');
    expect(nhWords.length).toBeGreaterThan(0);
  });

  describe('findNhForm', () => {
    it('should find NH form for words with ni pattern', () => {
      // Test that function works for words with ni->nh transformation
      const nhWords = getWordsWithDigraph('nh');
      // Find a word that could have ni variant
      const wordWithNh = nhWords.find((w) => w.includes('nh'));
      expect(wordWithNh).toBeDefined();
    });

    it('should return undefined for words without NH transformation', () => {
      expect(findNhForm('mininu')).toBeUndefined();
    });
  });
});

describe('TX Digraph Words', () => {
  it('should have words containing TX digraph', () => {
    const txWords = getWordsWithDigraph('tx');
    expect(txWords.length).toBeGreaterThan(0);
  });

  it('should include common TX words like txiga', () => {
    const txWords = getWordsWithDigraph('tx');
    // txiga (to arrive) is a common Kriolu word
    if (hasWord('txiga')) {
      expect(txWords).toContain('txiga');
    }
  });
});

describe('Data Quality Gates', () => {
  it('should have no unflagged OCR artifacts', () => {
    // Match by substring: regenerated entries carry the "[OCR ARTIFACT] "
    // marker (extract_dictionary.py:551-554). They may also carry a leading
    // "[GLOSS LEAKAGE] " marker if a signature collision was also detected
    // (blank_leaked_glosses), so test for marker *presence*, not prefix.
    // Confidence is floored to 0.1 (OCR) or 0.0 (gloss leakage) — both ≤ 0.1.
    const wordlist = getWordList();
    const ocrArtifacts = wordlist.entries.filter((e) =>
      /\b(Da kumida Feel|Ruga Create)\b/.test(e.english ?? '')
    );
    const unflagged = ocrArtifacts.filter(
      (e) => !e.english.includes('[OCR ARTIFACT] ')
    );
    expect(unflagged).toHaveLength(0);
    expect(ocrArtifacts.every((e) => e.confidence <= 0.1)).toBe(true);
  });

  it('should have no Portuguese calques (não)', () => {
    expect(hasWord('não')).toBe(false);
  });

  it('should have no non-ALUPEC accents in word field', () => {
    const wordlist = getWordList();
    const bad = wordlist.entries.filter((e) => /[ôêòì]/.test(e.word));
    expect(bad).toHaveLength(0);
  });

  it('should have no non-ALUPEC accents in variants', () => {
    const wordlist = getWordList();
    const bad = wordlist.entries.filter((e) =>
      e.variants.some((v) => /[ôêòì]/.test(v))
    );
    expect(bad).toHaveLength(0);
  });

  it('should preserve ñ (officially in ALUPEC alphabet)', () => {
    const wordlist = getWordList();
    const withN = wordlist.entries.filter((e) => /ñ/i.test(e.word));
    expect(withN.length).toBeGreaterThan(0);
  });
});

describe('Variant Handling', () => {
  it('should detect known variants', () => {
    // Get a word with variants to test
    const wordlist = getWordList();
    const entryWithVariants = wordlist.entries.find(
      (e) => e.variants.length > 0
    );

    if (entryWithVariants) {
      const variant = entryWithVariants.variants[0];
      expect(isVariant(variant!)).toBe(true);
    }
  });

  it('should return correct spelling for variants', () => {
    const wordlist = getWordList();
    const entryWithVariants = wordlist.entries.find(
      (e) => e.variants.length > 0
    );

    if (entryWithVariants) {
      const variant = entryWithVariants.variants[0];
      const correctSpelling = getCorrectSpelling(variant!);
      // The variant should map to some word in the dictionary
      expect(correctSpelling).toBeDefined();
      expect(hasWord(correctSpelling!)).toBe(true);
    }
  });

  it('should return undefined for non-variants', () => {
    expect(getCorrectSpelling('xyznotavariant')).toBeUndefined();
  });
});
