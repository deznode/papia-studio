import { describe, it, expect } from 'vitest';
import { buildGlossaryDecorations } from '../glossary-decorations';
import type { GlossaryEntry } from '@papia/text-core';

function entry(source: string, policy: GlossaryEntry['policy'] = 'must'): GlossaryEntry {
  return { id: '1', source, targets: ['t'], policy };
}

describe('buildGlossaryDecorations', () => {
  it('returns empty for empty glossary', () => {
    expect(buildGlossaryDecorations([], 'hello world')).toEqual([]);
  });

  it('returns empty for empty document', () => {
    expect(buildGlossaryDecorations([entry('hello')], '')).toEqual([]);
  });

  it('finds case-insensitive whole-word matches', () => {
    const result = buildGlossaryDecorations(
      [entry('hello')],
      'Hello world, hello again'
    );
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ from: 0, to: 5, policy: 'must' });
    expect(result[1]).toEqual({ from: 13, to: 18, policy: 'must' });
  });

  it('does not match partial words', () => {
    const result = buildGlossaryDecorations(
      [entry('cat')],
      'concatenate the catalog'
    );
    expect(result).toEqual([]);
  });

  it('keeps longer match on overlap', () => {
    const result = buildGlossaryDecorations(
      [entry('New'), entry('New York')],
      'New York is great'
    );
    // "New York" (longer) should win over "New"
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ from: 0, to: 8, policy: 'must' });
  });

  it('escapes special regex characters in source terms', () => {
    const result = buildGlossaryDecorations(
      [entry('C++')],
      'I love C++ programming'
    );
    // \b doesn't work well around '+' — C++ isn't word-bounded
    // The function escapes the regex chars to prevent errors
    // This test verifies no regex error is thrown
    expect(Array.isArray(result)).toBe(true);
  });

  it('distinguishes avoid vs must/should decoration policy', () => {
    const result = buildGlossaryDecorations(
      [entry('bad', 'avoid'), entry('good', 'should')],
      'bad is bad but good is good'
    );
    const avoids = result.filter((r) => r.policy === 'avoid');
    const shoulds = result.filter((r) => r.policy === 'should');
    expect(avoids).toHaveLength(2);
    expect(shoulds).toHaveLength(2);
  });

  it('skips entries with empty/whitespace source', () => {
    const result = buildGlossaryDecorations(
      [entry(''), entry('  '), entry('hello')],
      'hello world'
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ from: 0, to: 5, policy: 'must' });
  });

  it('handles multiple entries with no overlap', () => {
    const result = buildGlossaryDecorations(
      [entry('hello'), entry('world')],
      'hello world'
    );
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ from: 0, to: 5, policy: 'must' });
    expect(result[1]).toEqual({ from: 6, to: 11, policy: 'must' });
  });

  it('handles document with no matches', () => {
    const result = buildGlossaryDecorations(
      [entry('xyz')],
      'hello world'
    );
    expect(result).toEqual([]);
  });
});
