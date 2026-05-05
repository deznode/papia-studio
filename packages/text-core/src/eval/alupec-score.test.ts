import { describe, it, expect } from 'vitest';
import { scoreALUPECCompliance } from './alupec-score.js';

describe('scoreALUPECCompliance', () => {
  it('returns 1.0 for clean Kriolu text with no violations', () => {
    const result = scoreALUPECCompliance('Bon dia, kumu bu sta?');
    expect(result.score).toBe(1.0);
    expect(result.violationCount).toBe(0);
    expect(result.wordCount).toBeGreaterThan(0);
  });

  it('returns score < 1.0 for text with ALUPEC violations', () => {
    // "ção" contains forbidden cedilla (ç) — triggers FORBIDDEN_CHAR rule
    const result = scoreALUPECCompliance('E un situação difisil.');
    expect(result.score).toBeLessThan(1.0);
    expect(result.violationCount).toBeGreaterThan(0);
  });

  it('returns ruleBreakdown with violation counts per rule', () => {
    // "ção" → forbidden-char-cedilla, "não" → calque-nao
    const result = scoreALUPECCompliance('Não e un situação.');
    expect(result.violationCount).toBeGreaterThan(0);
    expect(Object.keys(result.ruleBreakdown).length).toBeGreaterThan(0);
  });

  it('returns score 1.0 for empty string', () => {
    const result = scoreALUPECCompliance('');
    expect(result.score).toBe(1.0);
    expect(result.violationCount).toBe(0);
    expect(result.wordCount).toBe(0);
  });

  it('returns score 1.0 for whitespace-only string', () => {
    const result = scoreALUPECCompliance('   \n  ');
    expect(result.score).toBe(1.0);
    expect(result.wordCount).toBe(0);
  });

  it('clamps score to 0.0 minimum', () => {
    const result = scoreALUPECCompliance('ção não ação');
    expect(result.score).toBeGreaterThanOrEqual(0.0);
    expect(result.score).toBeLessThanOrEqual(1.0);
  });

  it('accepts optional dialect parameter', () => {
    const result = scoreALUPECCompliance('Bon dia', { dialect: 'sotavento' });
    expect(result.score).toBe(1.0);
  });
});
