import { describe, it, expect } from 'vitest';
import { PeaceCorpsProvider } from '../peace-corps-provider.js';

describe('PeaceCorpsProvider', () => {
  const provider = new PeaceCorpsProvider();

  describe('meta', () => {
    it('has correct id and shortName', () => {
      expect(provider.meta.id).toBe('peace-corps');
      expect(provider.meta.shortName).toBe('PC');
    });

    it('has public-domain license', () => {
      expect(provider.meta.license).toBe('public-domain');
    });

    it('reports non-zero entry count', () => {
      expect(provider.meta.entryCount).toBeGreaterThan(0);
    });
  });

  describe('lookup()', () => {
    it('returns a DictEntry for a known word', () => {
      const entry = provider.lookup('abandona');
      expect(entry).toBeDefined();
      expect(entry!.headword).toBe('abandona');
      expect(entry!.sourceId).toBe('peace-corps');
      expect(entry!.definitions.length).toBeGreaterThan(0);
      expect(entry!.definitions[0]!.targetLang).toBe('en');
    });

    it('returns undefined for an unknown word', () => {
      expect(provider.lookup('xyznonexistent')).toBeUndefined();
    });

    it('is case-insensitive', () => {
      const lower = provider.lookup('abandona');
      const upper = provider.lookup('ABANDONA');
      expect(lower).toBeDefined();
      expect(upper).toBeDefined();
      expect(lower!.headword).toBe(upper!.headword);
    });

    it('maps dialect correctly', () => {
      const entry = provider.lookup('abandona');
      expect(entry).toBeDefined();
      expect(entry!.dialects).toBeDefined();
      expect(entry!.dialects.length).toBeGreaterThan(0);
    });
  });

  describe('search()', () => {
    it('returns entries matching a prefix', () => {
      const results = provider.search('ag');
      expect(results.length).toBeGreaterThan(0);
      for (const entry of results) {
        expect(entry.headword.toLowerCase().startsWith('ag')).toBe(true);
      }
    });

    it('respects limit option', () => {
      const results = provider.search('a', { limit: 5 });
      expect(results.length).toBeLessThanOrEqual(5);
    });

    it('returns empty array for no matches', () => {
      const results = provider.search('xyznonexistent');
      expect(results).toEqual([]);
    });
  });

  describe('listEntries()', () => {
    it('returns entries with default pagination', () => {
      const entries = provider.listEntries();
      expect(entries.length).toBe(50);
    });

    it('respects offset and limit', () => {
      const first = provider.listEntries(0, 10);
      const second = provider.listEntries(10, 10);
      expect(first.length).toBe(10);
      expect(second.length).toBe(10);
      // No overlap
      const firstWords = new Set(first.map((e) => e.headword));
      for (const entry of second) {
        expect(firstWords.has(entry.headword)).toBe(false);
      }
    });

    it('maps WordEntry fields to DictEntry correctly', () => {
      const entries = provider.listEntries(0, 1);
      const entry = entries[0];
      expect(entry!.headword).toBeDefined();
      expect(entry!.sourceId).toBe('peace-corps');
      expect(entry!.definitions).toBeDefined();
      expect(entry!.dialects).toBeDefined();
    });
  });

  describe('confidence propagation (ADR-0011 Phase 0 needs-review surfacing)', () => {
    it('propagates WordEntry.confidence onto DictEntry', () => {
      const sample = provider.listEntries(0, 50);
      for (const entry of sample) {
        expect(typeof entry.confidence).toBe('number');
      }
    });

    it('exposes at least some confidence:0 entries (gloss-leakage cleanup)', () => {
      // Phase 0 of ADR-0011 blanked 755 entries to confidence:0; the curator
      // UI's "Flagged only" filter relies on this signal to surface them.
      let zeroConfidenceCount = 0;
      const all = provider.listEntries(0, provider.meta.entryCount);
      for (const entry of all) {
        if (entry.confidence === 0) zeroConfidenceCount += 1;
      }
      expect(zeroConfidenceCount).toBeGreaterThan(0);
    });
  });
});
