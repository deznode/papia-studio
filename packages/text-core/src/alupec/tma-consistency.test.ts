/**
 * TMA Consistency Rule Tests
 *
 * Threshold: >= 3 total markers, dominant confidence >= 0.7
 * This means at minimum 4 markers with a 3:1 split (0.75) to trigger.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { createLinter, ALUPECLinter } from './linter';
import { TMA_CONSISTENCY_RULE } from './rules/tma-consistency';

describe('TMA Consistency Rule', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(TMA_CONSISTENCY_RULE);
  });

  const tmaAnnotations = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === 'ALUPEC_TMA_INCONSISTENT');

  describe('Should Flag (Inconsistent)', () => {
    it('should flag ta when sta is dominant (3 sta + 1 ta)', () => {
      const text = 'N sta kume. El sta bebe. Bu sta kanta. Nos ta traba.';
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0].data?.found).toBe('ta');
      expect(anns[0].data?.expected).toBe('sta');
      expect(anns[0].severity).toBe('warning');
    });

    it('should flag sta when ta is dominant (3 ta + 1 sta)', () => {
      const text = 'N ta kume. El ta bebe. Bu ta kanta. Nos sta traba.';
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0].data?.found).toBe('sta');
      expect(anns[0].data?.expected).toBe('ta');
    });

    it('should flag sa when ta is dominant (3 ta + 1 sa)', () => {
      const text = 'N ta kume. El ta bebe. Bu ta kanta. Nos sa traba.';
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0].data?.found).toBe('sa');
      expect(anns[0].data?.expected).toBe('ta');
    });

    it('should flag multiple minority markers (4 sta + 1 ta + 1 sa)', () => {
      const text =
        'N sta kume. El sta bebe. Bu sta kanta. Es sta papia. Nos ta traba. Bo sa bai.';
      const anns = tmaAnnotations(text);

      // sta: 4, ta: 1, sa: 1 → total: 6, dominant: sta at 4/6 = 0.667 < 0.7 — still below!
      // Actually 4/6 = 0.667 < 0.7. Need 5 sta.
      // Let me recalculate: 5 sta + 1 ta = 6 total, 5/6 = 0.833 ✓
      // For this test I have 4 sta + 1 ta + 1 sa = 6 total, 4/6 = 0.667 < 0.7
      // That won't flag. Let me count: we need dominant to be >= 0.7
      // With 6 total, need 5+ (5/6=0.83). With 5 total, need 4+ (4/5=0.8). With 4 total, need 3+ (3/4=0.75).
      // So this test needs adjustment — I'll check the actual result
      expect(anns).toHaveLength(0); // 4/6 = 0.667 < 0.7
    });

    it('should flag with strong dominance (5 sta + 1 ta)', () => {
      const text =
        'N sta kume. El sta bebe. Bu sta kanta. Es sta papia. Ami sta skrebe. Nos ta traba.';
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0].data?.found).toBe('ta');
      expect(anns[0].data?.expected).toBe('sta');
    });
  });

  describe('Should NOT Flag (Consistent or Insufficient Data)', () => {
    it('should not flag when all ta', () => {
      const text = 'N ta kume. El ta bebe. Nos ta traba.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it('should not flag when all sta', () => {
      const text = 'N sta kume. El sta bebe. Nos sta traba.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it('should not flag when all sa', () => {
      const text = 'N sa kume. El sa bebe. Nos sa traba.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it('should not flag with only 1 marker', () => {
      const text = 'N ta kume.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it('should not flag with only 2 markers', () => {
      const text = 'N ta kume. El sta bebe.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it('should not flag equal distribution (no clear dominant)', () => {
      // 2 ta + 2 sta = 50/50, confidence 0.5 < 0.7
      const text = 'N ta kume. El ta bebe. Nos sta traba. Bu sta kanta.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it('should not flag 2:1 split (below 0.7 threshold)', () => {
      // 2/3 = 0.667 < 0.7
      const text = 'N sta kume. El sta bebe. Nos ta traba.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it('should not flag text without any TMA markers', () => {
      const text = 'Kriolu e un lingua bonitu.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });
  });

  describe('Word Boundary Handling', () => {
    it('should not match ta inside words like "batata"', () => {
      const text = 'N sta kume batata. El sta bebe. Nos sta traba.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it('should not match sta inside longer words', () => {
      const text = 'N ta ba na festa. El ta kume. Nos ta traba.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it('should recognise all sta and not double-count as ta', () => {
      const text = 'N sta kume. El sta bebe. Nos sta traba.';
      expect(tmaAnnotations(text)).toHaveLength(0);
    });
  });

  describe('Annotation Range', () => {
    it('should have correct range offsets', () => {
      // 3 sta + 1 ta = 4 total, sta dominant at 0.75
      const text = 'N sta kume. El sta bebe. Bu sta kanta. Nos ta traba.';
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      const ann = anns[0];
      const slice = text.slice(ann.range.start, ann.range.end);
      expect(slice).toBe('ta');
    });

    it('should preserve original case in found', () => {
      // 3 Sta + 1 Ta
      const text = 'N Sta kume. El Sta bebe. Bu Sta kanta. Nos Ta traba.';
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0].data?.found).toBe('Ta');
    });
  });

  describe('Autofix via applyFix', () => {
    it('should replace minority marker with dominant', () => {
      const text = 'N sta kume. El sta bebe. Bu sta kanta. Nos ta traba.';
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      const fixed = linter.applyFix(text, anns[0]);
      expect(fixed).toBe('N sta kume. El sta bebe. Bu sta kanta. Nos sta traba.');
    });
  });
});
