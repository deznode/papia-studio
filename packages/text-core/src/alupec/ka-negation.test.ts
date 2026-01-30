/**
 * ka Negation Rules Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { createLinter, ALUPECLinter } from './linter';
import {
  NPI_CONCORD_RULE,
  KA_POSITION_RULE,
  NEGATION_RULES,
} from './rules/ka-negation';

// ── NPI Concord Rule ─────────────────────────────────────────────

describe('NPI_CONCORD Rule', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(NPI_CONCORD_RULE);
  });

  const npiAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === 'ALUPEC_NEGATION_NPI');

  describe('Should Flag (NPI without ka)', () => {
    it('should flag ningen without ka', () => {
      const anns = npiAnns('Ningen ben.');
      expect(anns).toHaveLength(1);
      expect(anns[0].data?.found).toBe('Ningen');
      expect(anns[0].severity).toBe('error');
    });

    it('should flag nada without ka', () => {
      const anns = npiAnns('N kume nada.');
      expect(anns).toHaveLength(1);
      expect(anns[0].data?.found).toBe('nada');
    });

    it('should flag nunka without ka', () => {
      const anns = npiAnns('El nunka faze es.');
      expect(anns).toHaveLength(1);
      expect(anns[0].data?.found).toBe('nunka');
    });

    it('should flag ninhun without ka', () => {
      const anns = npiAnns('Ninhun omi ben.');
      expect(anns).toHaveLength(1);
      expect(anns[0].data?.found).toBe('Ninhun');
    });

    it('should flag multiple NPIs in same sentence', () => {
      const anns = npiAnns('Ningen kume nada.');
      expect(anns).toHaveLength(2);
    });
  });

  describe('Should NOT Flag (NPI with ka)', () => {
    it('should not flag ningen with ka', () => {
      expect(npiAnns('Ningen ka ben.')).toHaveLength(0);
    });

    it('should not flag nada with ka', () => {
      expect(npiAnns('N ka kume nada.')).toHaveLength(0);
    });

    it('should not flag nunka with ka', () => {
      expect(npiAnns('El ka nunka faze es.')).toHaveLength(0);
    });
  });

  describe('Sentence-Level Checking', () => {
    it('should check per-sentence, not per-document', () => {
      // ka in first sentence, but ningen in second sentence has no ka
      const anns = npiAnns('N ka kume. Ningen ben.');
      expect(anns).toHaveLength(1);
      expect(anns[0].data?.found).toBe('Ningen');
    });

    it('should handle sentences across multiple lines', () => {
      const anns = npiAnns('N ka kume.\nNingen ben.');
      expect(anns).toHaveLength(1);
    });

    it('should handle text without sentence-ending punctuation', () => {
      const anns = npiAnns('Ningen ben');
      expect(anns).toHaveLength(1);
    });
  });

  describe('Range Correctness', () => {
    it('should point to the NPI position', () => {
      const text = 'El nunka faze es.';
      const anns = npiAnns(text);
      expect(anns).toHaveLength(1);
      const slice = text.slice(anns[0].range.start, anns[0].range.end);
      expect(slice).toBe('nunka');
    });
  });
});

// ── ka Position Rule ─────────────────────────────────────────────

describe('KA_POSITION Rule', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(KA_POSITION_RULE);
  });

  const kaAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === 'ALUPEC_NEGATION_KA_POS');

  describe('Should NOT Flag (valid ka usage)', () => {
    it('should not flag ka + TMA marker ta', () => {
      expect(kaAnns('N ka ta kume.')).toHaveLength(0);
    });

    it('should not flag ka + TMA marker sta', () => {
      expect(kaAnns('N ka sta kume.')).toHaveLength(0);
    });

    it('should not flag ka + TMA marker dja', () => {
      expect(kaAnns('N ka dja kume.')).toHaveLength(0);
    });

    it('should not flag ka + unknown word (conservative)', () => {
      expect(kaAnns('N ka xyzabc.')).toHaveLength(0);
    });

    it('should be case-insensitive for ka', () => {
      expect(kaAnns('N Ka ta kume.')).toHaveLength(0);
    });

    it('should not flag ka at end of text', () => {
      expect(kaAnns('N ka')).toHaveLength(0);
    });
  });

  describe('Should Flag (ka + known non-verb)', () => {
    it('should flag ka + known noun', () => {
      // "konxi" is a noun in the word list
      const anns = kaAnns('N ka konxi.');
      expect(anns).toHaveLength(1);
      expect(anns[0].severity).toBe('warning');
      expect(anns[0].data?.found?.toLowerCase()).toBe('ka');
    });
  });

  describe('Should NOT Flag (ka + known verb)', () => {
    it('should not flag ka + known verb', () => {
      // "odja" is a verb in the word list
      expect(kaAnns('N ka odja.')).toHaveLength(0);
    });

    it('should not flag ka + another known verb', () => {
      // "sabe" is a verb in the word list
      expect(kaAnns('N ka sabe.')).toHaveLength(0);
    });
  });

  describe('Range Correctness', () => {
    it('should point to ka, not the following word', () => {
      // "konxi" is a known noun — ka will be flagged
      const text = 'N ka konxi.';
      const anns = kaAnns(text);
      expect(anns).toHaveLength(1);
      const slice = text.slice(anns[0].range.start, anns[0].range.end);
      expect(slice.toLowerCase()).toBe('ka');
    });
  });
});

// ── Integration ──────────────────────────────────────────────────

describe('All Negation Rules', () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(NEGATION_RULES);
  });

  it('should catch multiple negation issues', () => {
    // Sentence 1: ningen without ka. Sentence 2: correct.
    const text = 'Ningen ben. N ka ta kume.';
    const negAnns = linter
      .lint(text)
      .filter((a) => a.rule_id.startsWith('ALUPEC_NEGATION_'));
    expect(negAnns.length).toBeGreaterThanOrEqual(1);
    expect(negAnns.some((a) => a.rule_id === 'ALUPEC_NEGATION_NPI')).toBe(true);
  });

  it('should not flag correct negation patterns', () => {
    // Uses verbs known to the word list (odja, sabe) and TMA marker (ta)
    // Unknown words (kume, traba) are skipped by conservative ka position check
    const text = 'N ka odja. Ningen ka sabe. N ka ta kume.';
    const negAnns = linter
      .lint(text)
      .filter((a) => a.rule_id.startsWith('ALUPEC_NEGATION_'));
    expect(negAnns).toHaveLength(0);
  });
});
