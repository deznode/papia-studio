/**
 * ALUPEC Linter Tests
 *
 * Tests for the ALUPEC linter with rules including word-list-aware digraph rules.
 * Converted from test-phase1b.ts validation script.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { createLinter, ALUPECLinter } from './linter.js';
import { ALL_ALUPEC_RULES } from './index.js';
import { getEntry } from './wordlist.js';
import { I_TO_E_RULE } from './rules/function-words.js';
import { J_TO_DJ_RULE } from './rules/digraphs.js';
import { PHONOLOGY_RULE } from './rules/phonology.js';

describe('ALUPECLinter', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
  });

  describe('Basic Operations', () => {
    it('should create a new linter instance', () => {
      expect(linter).toBeInstanceOf(ALUPECLinter);
    });

    it('should register a single rule', () => {
      linter.register(I_TO_E_RULE);
      expect(linter.getRules()).toHaveLength(1);
    });

    it('should register multiple rules', () => {
      linter.registerAll(ALL_ALUPEC_RULES);
      expect(linter.getRules().length).toBeGreaterThan(0);
    });

    it('should clear all rules', () => {
      linter.registerAll(ALL_ALUPEC_RULES);
      linter.clear();
      expect(linter.getRules()).toHaveLength(0);
    });
  });

  describe('All Rules Integration', () => {
    beforeEach(() => {
      linter.registerAll(ALL_ALUPEC_RULES);
    });

    it('should have multiple rules registered', () => {
      expect(linter.getRules().length).toBeGreaterThan(10);
    });

    it('should return annotations for text with violations', () => {
      // Text with forbidden character (cedilla)
      const annotations = linter.lint('N gosta di maçã');
      expect(annotations.length).toBeGreaterThan(0);
    });

    it('should return empty annotations for clean text', () => {
      // Clean ALUPEC text
      const annotations = linter.lint('N kume pan');
      // Should have no or minimal annotations
      expect(annotations.length).toBeLessThanOrEqual(1);
    });
  });
});

describe('DJ Digraph Rule', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(J_TO_DJ_RULE);
  });

  it('should flag j-words when dj-form exists in word list', () => {
    // The DJ rule consults findDjForm, which requires confidence >= 0.5.
    // Gate on usability so blanked entries (gloss-leakage cleanup) skip.
    const djantaEntry = getEntry('djanta');
    if (djantaEntry && djantaEntry.confidence >= 0.5) {
      const annotations = linter.lint('N kume janta na kasa.');
      const djAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_DIGRAPH_DJ'
      );

      expect(djAnnotation).toBeDefined();
      expect(djAnnotation?.data?.found).toBe('janta');
      expect(djAnnotation?.data?.expected).toBe('djanta');
    }
  });

  it('should NOT flag ja because it is a known exception', () => {
    // "ja" (already) is a known false positive — it should not be
    // suggested as "dja" even though "dja" exists in the word list
    const annotations = linter.lint('N ja kume.');
    const djAnnotation = annotations.find((a) =>
      a.data?.found === 'ja' && a.rule_id === 'ALUPEC_DIGRAPH_DJ'
    );

    expect(djAnnotation).toBeUndefined();
  });

  it('should not flag already correct dj-words', () => {
    const annotations = linter.lint('N kume djanta.');
    // djanta starts with dj, not j, so shouldn't match the j-pattern
    expect(
      annotations.filter((a) => a.rule_id === 'ALUPEC_DIGRAPH_DJ')
    ).toHaveLength(0);
  });
});

describe('i → e Conjunction Rule', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(I_TO_E_RULE);
  });

  it('should flag standalone i used as conjunction', () => {
    const annotations = linter.lint('N kume pan i kafe.');
    const iAnnotation = annotations.find(
      (a) => a.rule_id === 'ALUPEC_FUNC_I_TO_E'
    );

    expect(iAnnotation).toBeDefined();
    expect(iAnnotation?.data?.found).toBe('i');
    expect(iAnnotation?.data?.expected).toBe('e');
    expect(iAnnotation?.severity).toBe('warning');
  });

  it('should not flag i inside words', () => {
    // "mininu" contains i but it's part of the word
    const annotations = linter.lint('Mininu sta li.');
    const falsePositive = annotations.find(
      (a) =>
        a.rule_id === 'ALUPEC_FUNC_I_TO_E' &&
        a.data?.found !== 'i'
    );

    expect(falsePositive).toBeUndefined();
  });

  it('should flag multiple occurrences', () => {
    const annotations = linter.lint('pai i mae i fidju');
    const iAnnotations = annotations.filter(
      (a) => a.rule_id === 'ALUPEC_FUNC_I_TO_E'
    );

    expect(iAnnotations).toHaveLength(2);
  });

  it('should have correct range for autofix', () => {
    const annotations = linter.lint('pan i kafe');
    const iAnnotation = annotations.find(
      (a) => a.rule_id === 'ALUPEC_FUNC_I_TO_E'
    );

    if (iAnnotation) {
      const text = 'pan i kafe';
      const foundText = text.slice(
        iAnnotation.range.start,
        iAnnotation.range.end
      );
      expect(foundText).toBe('i');
    }
  });
});

describe('Autofix', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(I_TO_E_RULE);
  });

  it('should apply fix when expected value is different', () => {
    // Create a mock annotation with explicit expected value
    // This tests the applyFix mechanism works correctly
    const text = 'pan i kafe';
    const mockAnnotation = {
      id: 'test-fix',
      type: 'alupec' as const,
      severity: 'warning' as const,
      range: { side: 'target' as const, start: 4, end: 5 },
      message: 'Test',
      rule_id: 'ALUPEC_FUNC_I_TO_E',
      data: { found: 'i', expected: 'e' }, // Explicit expected
      createdAt: new Date().toISOString(),
    };

    const fixed = linter.applyFix(text, mockAnnotation);
    expect(fixed).toBe('pan e kafe');
  });

  it('should not apply fix if text has changed', () => {
    const text = 'pan i kafe';
    const annotations = linter.lint(text);
    const iAnnotation = annotations.find(
      (a) => a.rule_id === 'ALUPEC_FUNC_I_TO_E'
    );

    if (iAnnotation) {
      // Simulate text change
      const modifiedText = 'pan e kafe'; // already fixed
      const result = linter.applyFix(modifiedText, iAnnotation);
      // Should return original since text changed
      expect(result).toBe(modifiedText);
    }
  });

  it('should not apply fix without expected value', () => {
    const annotation = {
      id: 'test',
      type: 'alupec' as const,
      severity: 'warning' as const,
      range: { side: 'target' as const, start: 4, end: 5 },
      message: 'Test',
      rule_id: 'TEST',
      data: { found: 'i' }, // No expected
      createdAt: new Date().toISOString(),
    };

    const text = 'pan i kafe';
    const result = linter.applyFix(text, annotation);
    expect(result).toBe(text); // Unchanged
  });
});

describe('Annotation Structure', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(I_TO_E_RULE);
  });

  it('should produce annotations with required fields', () => {
    const annotations = linter.lint('pan i kafe');
    const annotation = annotations[0];

    expect(annotation).toHaveProperty('id');
    expect(annotation).toHaveProperty('type');
    expect(annotation).toHaveProperty('severity');
    expect(annotation).toHaveProperty('range');
    expect(annotation).toHaveProperty('message');
    expect(annotation).toHaveProperty('rule_id');
    expect(annotation).toHaveProperty('createdAt');
  });

  it('should have valid range with start and end', () => {
    const annotations = linter.lint('pan i kafe');
    const annotation = annotations[0];

    expect(annotation!.range.start).toBeGreaterThanOrEqual(0);
    expect(annotation!.range.end).toBeGreaterThan(annotation!.range.start);
    expect(annotation!.range.side).toBe('target');
  });

  it('should have unique IDs', () => {
    const annotations = linter.lint('pai i mae i fidju');
    const ids = annotations.map((a) => a.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });
});

describe('Phonology Rules', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(PHONOLOGY_RULE);
  });

  describe('Impossible sequences are flagged', () => {
    it('should flag adjacent digraphs txdj', () => {
      const annotations = linter.lint('txdjunta');
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE'
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe('txdj');
    });

    it('should flag adjacent digraphs lhnh', () => {
      const annotations = linter.lint('lhnha');
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE'
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe('lhnh');
    });

    it('should flag doubled digraph txtx', () => {
      const annotations = linter.lint('txtxuba');
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE'
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe('txtx');
    });

    it('should flag doubled digraph djdj', () => {
      const annotations = linter.lint('djdjanta');
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE'
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe('djdj');
    });

    it('should flag invalid cluster djch', () => {
      const annotations = linter.lint('djchuba');
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE'
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe('djch');
    });

    it('should flag impossible sequences inside words', () => {
      const annotations = linter.lint('palavranhnha');
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE'
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe('nhnh');
    });
  });

  describe('Valid sequences are NOT flagged', () => {
    it('should not flag valid tx word', () => {
      const annotations = linter.lint('txuba');
      expect(
        annotations.filter((a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE')
      ).toHaveLength(0);
    });

    it('should not flag valid dj word', () => {
      const annotations = linter.lint('djanta');
      expect(
        annotations.filter((a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE')
      ).toHaveLength(0);
    });

    it('should not flag valid lh', () => {
      const annotations = linter.lint('lhu');
      expect(
        annotations.filter((a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE')
      ).toHaveLength(0);
    });

    it('should not flag valid nh word', () => {
      const annotations = linter.lint('nha');
      expect(
        annotations.filter((a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE')
      ).toHaveLength(0);
    });

    it('should not flag clean text', () => {
      const annotations = linter.lint('N kume pan e kafe');
      expect(
        annotations.filter((a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE')
      ).toHaveLength(0);
    });
  });

  describe('Position accuracy', () => {
    it('should report correct start/end positions', () => {
      const text = 'kel txdjunta';
      const annotations = linter.lint(text);
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE'
      );

      expect(phonAnnotation).toBeDefined();
      if (phonAnnotation) {
        const found = text.slice(phonAnnotation.range.start, phonAnnotation.range.end);
        expect(found).toBe('txdj');
      }
    });

    it('should detect multiple impossible sequences', () => {
      const text = 'txtxuba djdjanta';
      const annotations = linter.lint(text);
      const phonAnnotations = annotations.filter(
        (a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE'
      );
      expect(phonAnnotations).toHaveLength(2);
    });
  });

  describe('Case insensitivity', () => {
    it('should flag uppercase impossible sequences', () => {
      const annotations = linter.lint('TXDJ');
      expect(
        annotations.some((a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE')
      ).toBe(true);
    });

    it('should flag mixed case impossible sequences', () => {
      const annotations = linter.lint('TxDj');
      expect(
        annotations.some((a) => a.rule_id === 'ALUPEC_PHON_IMPOSSIBLE')
      ).toBe(true);
    });
  });
});

describe('Safe Autofix - Position-Based Replacement', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(ALL_ALUPEC_RULES);
  });

  describe('DIGRAPH_TX Rule (Critical Bug Fix)', () => {
    /**
     * CRITICAL: The CH_TO_TX_RULE pattern matches only the 2-character
     * prefix "ch" (using lookahead for vowels). The replacement is thus
     * 2 characters "tx" that replace the matched "ch" at exact position.
     *
     * The old approach with `autofix: { search: /ch/gi, replace: 'tx' }`
     * was dangerous because if it had been applied to the full word,
     * it would replace ALL occurrences of "ch".
     *
     * The current safe approach:
     * - Pattern matches only word-initial "ch" (2 chars)
     * - computeExpected() returns "tx" (2 chars)
     * - applyFix() replaces at exact position, preserving rest of word
     *
     * Result: "chachado" → "txachado" (correct - only first "ch" replaced)
     */
    it('should fix only word-initial ch, not internal ch (chachado → txachado)', () => {
      const text = 'chachado';
      const annotations = linter.lint(text);
      const txAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_DIGRAPH_TX'
      );

      expect(txAnnotation).toBeDefined();
      if (txAnnotation) {
        // Pattern matches only "ch" at word start
        expect(txAnnotation.data?.found).toBe('ch');
        expect(txAnnotation.data?.expected).toBe('tx');
        expect(txAnnotation.range.start).toBe(0);
        expect(txAnnotation.range.end).toBe(2);

        const fixed = linter.applyFix(text, txAnnotation);
        expect(fixed).toBe('txachado');
        expect(fixed).not.toBe('txatxado'); // CRITICAL: must NOT corrupt internal "ch"
      }
    });

    it('should handle simple ch-word (chama → txama)', () => {
      const text = 'chama';
      const annotations = linter.lint(text);
      const txAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_DIGRAPH_TX'
      );

      expect(txAnnotation).toBeDefined();
      if (txAnnotation) {
        expect(txAnnotation.data?.found).toBe('ch');
        expect(txAnnotation.data?.expected).toBe('tx');
        const fixed = linter.applyFix(text, txAnnotation);
        expect(fixed).toBe('txama');
      }
    });

    it('should preserve case: Chama → Txama', () => {
      const text = 'Chama';
      const annotations = linter.lint(text);
      const txAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_DIGRAPH_TX'
      );

      expect(txAnnotation).toBeDefined();
      if (txAnnotation) {
        // "Ch" → "Tx" (preserve title case)
        expect(txAnnotation.data?.found).toBe('Ch');
        expect(txAnnotation.data?.expected).toBe('Tx');
        const fixed = linter.applyFix(text, txAnnotation);
        expect(fixed).toBe('Txama');
      }
    });

    it('should handle uppercase: CHAMA → TXAMA', () => {
      const text = 'CHAMA';
      const annotations = linter.lint(text);
      const txAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_DIGRAPH_TX'
      );

      expect(txAnnotation).toBeDefined();
      if (txAnnotation) {
        expect(txAnnotation.data?.found).toBe('CH');
        expect(txAnnotation.data?.expected).toBe('TX');
        const fixed = linter.applyFix(text, txAnnotation);
        expect(fixed).toBe('TXAMA');
      }
    });
  });

  describe('Cedilla Rule', () => {
    /**
     * The cedilla pattern matches individual ç characters.
     * Each ç gets its own annotation with 's' as expected value.
     * Applying all fixes results in full word correction.
     */
    it('should replace ç with s at character level', () => {
      // Use simple word without other diacritics to avoid multi-byte complexity
      const text = 'caça';
      const annotations = linter.lint(text);
      const cedillaAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_CHAR_CEDILLA'
      );

      expect(cedillaAnnotation).toBeDefined();
      expect(cedillaAnnotation?.data?.found).toBe('ç');
      expect(cedillaAnnotation?.data?.expected).toBe('s');

      // Applying fix replaces only the matched character
      if (cedillaAnnotation) {
        const fixed = linter.applyFix(text, cedillaAnnotation);
        expect(fixed).toBe('casa');
      }
    });

    it('should handle multiple ç in same word', () => {
      const text = 'caçaça';
      const annotations = linter.lint(text);
      const cedillaAnnotations = annotations.filter(
        (a) => a.rule_id === 'ALUPEC_CHAR_CEDILLA'
      );

      // Each ç generates a separate annotation
      expect(cedillaAnnotations).toHaveLength(2);

      // Apply fixes from end to start
      let fixed = text;
      const sorted = [...cedillaAnnotations].sort((a, b) => b.range.start - a.range.start);
      for (const annotation of sorted) {
        fixed = linter.applyFix(fixed, annotation);
      }
      expect(fixed).toBe('casasa');
    });
  });

  describe('Calque Rules - Case Preservation', () => {
    it('should preserve lowercase: mas → ma', () => {
      const text = 'mas';
      const annotations = linter.lint(text);
      const masAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_CALQUE_MAS'
      );

      if (masAnnotation) {
        expect(masAnnotation.data?.expected).toBe('ma');
      }
    });

    it('should preserve title case: Mas → Ma', () => {
      const text = 'Mas';
      const annotations = linter.lint(text);
      const masAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_CALQUE_MAS'
      );

      if (masAnnotation) {
        expect(masAnnotation.data?.expected).toBe('Ma');
      }
    });

    it('should preserve uppercase: MAS → MA', () => {
      const text = 'MAS';
      const annotations = linter.lint(text);
      const masAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_CALQUE_MAS'
      );

      if (masAnnotation) {
        expect(masAnnotation.data?.expected).toBe('MA');
      }
    });

    it('should handle porque → pamodi with case preservation', () => {
      const text = 'Porque';
      const annotations = linter.lint(text);
      const porqueAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_CALQUE_PORQUE'
      );

      if (porqueAnnotation) {
        expect(porqueAnnotation.data?.expected).toBe('Pamodi');
      }
    });
  });

  describe('Function Word Rules - Exact Replacement', () => {
    it("should fix pra → pa", () => {
      const text = 'pra kaza';
      const annotations = linter.lint(text);
      const praAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_FUNC_PRA'
      );

      if (praAnnotation) {
        expect(praAnnotation.data?.expected).toBe('pa');
        const fixed = linter.applyFix(text, praAnnotation);
        expect(fixed).toBe('pa kaza');
      }
    });

    it("should fix n' → na", () => {
      const text = "n' kasa";
      const annotations = linter.lint(text);
      const nAnnotation = annotations.find(
        (a) => a.rule_id === 'ALUPEC_FUNC_N_APOSTROPHE'
      );

      if (nAnnotation) {
        expect(nAnnotation.data?.expected).toBe('na');
      }
    });
  });

  describe('Position Accuracy', () => {
    it('should provide accurate start/end positions for fixes', () => {
      const text = 'N kume pan i kafe i leiti';
      const annotations = linter.lint(text);
      const iAnnotations = annotations.filter(
        (a) => a.rule_id === 'ALUPEC_FUNC_I_TO_E'
      );

      expect(iAnnotations).toHaveLength(2);

      // First "i" at position 11
      expect(text.slice(iAnnotations[0]!.range.start, iAnnotations[0]!.range.end)).toBe('i');

      // Second "i" at position 18
      expect(text.slice(iAnnotations[1]!.range.start, iAnnotations[1]!.range.end)).toBe('i');
    });

    it('should handle multi-byte characters correctly', () => {
      const text = 'coração e maçã';
      const annotations = linter.lint(text);

      // Each annotation's range should accurately slice the target character
      for (const annotation of annotations) {
        const found = text.slice(annotation.range.start, annotation.range.end);
        expect(found).toBe(annotation.data?.found);
      }
    });
  });

  describe('Batch Fix Safety', () => {
    it('should allow sequential fixes without corruption', () => {
      let text = 'N kume pan i kafe i leiti';
      const annotations = linter.lint(text);
      const iAnnotations = annotations
        .filter((a) => a.rule_id === 'ALUPEC_FUNC_I_TO_E')
        .sort((a, b) => b.range.start - a.range.start); // Sort descending for safe replacement

      expect(iAnnotations.length).toBeGreaterThanOrEqual(2);

      // Apply fixes from end to start to preserve positions
      for (const annotation of iAnnotations) {
        text = linter.applyFix(text, annotation);
      }

      expect(text).toBe('N kume pan e kafe e leiti');
    });

    it('should preserve earlier positions when fixing from end', () => {
      const original = 'pai i mae i fidju';
      const annotations = linter.lint(original);
      const iAnnotations = annotations
        .filter((a) => a.rule_id === 'ALUPEC_FUNC_I_TO_E')
        .sort((a, b) => b.range.start - a.range.start);

      // Verify positions before fixing
      expect(iAnnotations[0]!.range.start).toBeGreaterThan(iAnnotations[1]!.range.start);

      // First fix (second "i" in original text)
      let text = linter.applyFix(original, iAnnotations[0]!);
      // Second fix - position should still be valid
      text = linter.applyFix(text, iAnnotations[1]!);

      expect(text).toBe('pai e mae e fidju');
    });
  });

  describe('User Word Suppression', () => {
    /**
     * User words should suppress violations for words explicitly added
     * by the user to their custom dictionary. This prevents false positives
     * when the user knows a word is valid.
     */
    it('should not flag words in user word list', () => {
      const text = 'mas';
      const userWords = [
        {
          id: 'test-1',
          word: 'mas',
          createdAt: new Date().toISOString(),
          source: 'user' as const,
        },
      ];

      // Without user words, should flag
      const annotationsWithout = linter.lint(text);
      expect(annotationsWithout.some((a) => a.rule_id === 'ALUPEC_CALQUE_MAS')).toBe(true);

      // With user words, should NOT flag
      const annotationsWith = linter.lint(text, { userWords });
      expect(annotationsWith.some((a) => a.rule_id === 'ALUPEC_CALQUE_MAS')).toBe(false);
    });

    it('should be case-insensitive when checking user words', () => {
      const text = 'MAS';
      const userWords = [
        {
          id: 'test-1',
          word: 'mas', // lowercase
          createdAt: new Date().toISOString(),
          source: 'user' as const,
        },
      ];

      // User word "mas" should suppress "MAS" (case-insensitive)
      const annotations = linter.lint(text, { userWords });
      expect(annotations.some((a) => a.rule_id === 'ALUPEC_CALQUE_MAS')).toBe(false);
    });

    it('should still flag words not in user list', () => {
      const text = 'mas porque';
      const userWords = [
        {
          id: 'test-1',
          word: 'mas',
          createdAt: new Date().toISOString(),
          source: 'user' as const,
        },
      ];

      // "mas" is in user list (suppressed), but "porque" is not (should flag)
      const annotations = linter.lint(text, { userWords });
      expect(annotations.some((a) => a.rule_id === 'ALUPEC_CALQUE_MAS')).toBe(false);
      expect(annotations.some((a) => a.rule_id === 'ALUPEC_CALQUE_PORQUE')).toBe(true);
    });

    it('should suppress partial matches by full word in user dictionary', () => {
      // DIGRAPH_TX rule matches only "ch" (partial), but user adds full word "chachado"
      // The suppression should work by expanding the match to the full word
      const text = 'chachado';
      const userWords = [
        {
          id: 'test-1',
          word: 'chachado', // Full word, not just "ch"
          createdAt: new Date().toISOString(),
          source: 'user' as const,
        },
      ];

      // Without user words, should flag the "ch" at word start
      const annotationsWithout = linter.lint(text);
      expect(annotationsWithout.some((a) => a.rule_id === 'ALUPEC_DIGRAPH_TX')).toBe(true);

      // With user words containing full word, should NOT flag
      const annotationsWith = linter.lint(text, { userWords });
      expect(annotationsWith.some((a) => a.rule_id === 'ALUPEC_DIGRAPH_TX')).toBe(false);
    });

    it('should not suppress if different word contains same partial match', () => {
      // User adds "chachado" but text contains "chora" - should still flag "chora"
      const text = 'chora';
      const userWords = [
        {
          id: 'test-1',
          word: 'chachado',
          createdAt: new Date().toISOString(),
          source: 'user' as const,
        },
      ];

      // "chora" is NOT in user list, only "chachado" is
      const annotations = linter.lint(text, { userWords });
      expect(annotations.some((a) => a.rule_id === 'ALUPEC_DIGRAPH_TX')).toBe(true);
    });
  });
});

describe('Glossary Fold (Pattern A — Spec 036 W5)', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(ALL_ALUPEC_RULES);
  });

  it('regression guard: identical output when glossary is undefined', () => {
    const text = 'N kume pan';
    const a = linter.lint(text);
    const b = linter.lint(text, { glossary: undefined });
    expect(b).toHaveLength(a.length);
    // Compare positionally since nanoid IDs and timestamps differ.
    for (const [i, ann] of b.entries()) {
      expect(ann.rule_id).toBe(a[i]!.rule_id);
      expect(ann.range.start).toBe(a[i]!.range.start);
      expect(ann.range.end).toBe(a[i]!.range.end);
    }
  });

  it('regression guard: identical output when glossary is empty', () => {
    const text = 'N kume pan';
    const a = linter.lint(text);
    const b = linter.lint(text, { glossary: [], source: 'I eat bread' });
    expect(b).toHaveLength(a.length);
  });

  it('must-policy violation produces a glossary annotation', () => {
    const annotations = linter.lint('Bom dia mundo', {
      glossary: [
        {
          id: 'g-must-1',
          source: 'world',
          targets: ['mundu'],
          policy: 'must',
        },
      ],
      source: 'Good morning world',
    });

    const glossaryAnns = annotations.filter((a) => a.type === 'glossary');
    expect(glossaryAnns).toHaveLength(1);
    expect(glossaryAnns[0]!.rule_id).toBe('GLOSSARY_MUST_g-must-1');
    expect(glossaryAnns[0]!.severity).toBe('error');
  });

  it('should-policy violation produces a glossary warning', () => {
    const annotations = linter.lint('N gosta di mundo', {
      glossary: [
        {
          id: 'g-should-1',
          source: 'world',
          targets: ['mundu', 'mundo'],
          policy: 'should',
        },
      ],
      source: 'I like the world',
    });

    const glossaryAnns = annotations.filter((a) => a.type === 'glossary');
    expect(glossaryAnns).toHaveLength(1);
    expect(glossaryAnns[0]!.rule_id).toBe('GLOSSARY_SHOULD_g-should-1');
    expect(glossaryAnns[0]!.severity).toBe('warning');
  });

  it('avoid-policy violation produces a glossary annotation', () => {
    const annotations = linter.lint('N kume pan', {
      glossary: [
        {
          id: 'g-avoid-1',
          source: 'bread',
          targets: ['pan'],
          policy: 'avoid',
        },
      ],
      source: 'I eat bread',
    });

    const glossaryAnns = annotations.filter((a) => a.type === 'glossary');
    expect(glossaryAnns).toHaveLength(1);
    expect(glossaryAnns[0]!.rule_id).toBe('GLOSSARY_AVOID_g-avoid-1');
  });

  it('glossary provided + source missing: ALUPEC-only, no error', () => {
    const text = 'Bom dia mundo';
    const baseline = linter.lint(text);
    const withGlossaryNoSource = linter.lint(text, {
      glossary: [
        {
          id: 'g-1',
          source: 'world',
          targets: ['mundu'],
          policy: 'must',
        },
      ],
      // no source
    });

    expect(withGlossaryNoSource).toHaveLength(baseline.length);
    expect(withGlossaryNoSource.every((a) => a.type === 'alupec')).toBe(true);
  });

  it('de-dup: collapses overlapping annotations sharing (start, end, type, severity)', () => {
    // Two avoid entries pointing at the same target term. GlossaryCheck would
    // emit two annotations on the same span with the same type+severity; the
    // fold collapses to one.
    const annotations = linter.lint('N kume pan', {
      glossary: [
        {
          id: 'g-1',
          source: 'bread',
          targets: ['pan'],
          policy: 'avoid',
        },
        {
          id: 'g-2',
          source: 'loaf',
          targets: ['pan'],
          policy: 'avoid',
        },
      ],
      source: 'I eat bread loaf',
    });

    const onPan = annotations.filter(
      (a) => a.range.start === 7 && a.range.end === 10 && a.type === 'glossary'
    );
    expect(onPan).toHaveLength(1);
  });

  it('preserves ALUPEC annotations alongside glossary annotations', () => {
    const annotations = linter.lint('N gosta di maçã', {
      glossary: [
        {
          id: 'g-1',
          source: 'apple',
          targets: ['maçan'],
          policy: 'avoid',
        },
      ],
      source: 'I like apple',
    });

    expect(annotations.some((a) => a.type === 'alupec')).toBe(true);
  });
});
