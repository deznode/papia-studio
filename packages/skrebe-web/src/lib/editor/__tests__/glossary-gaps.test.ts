import { describe, it, expect } from 'vitest';
import { computeCoveredSources, setsEqual } from '../glossary-gaps';
import type { GlossaryEntry } from '@papia/text-core';

function entry(
  source: string,
  targets: string[],
  policy: GlossaryEntry['policy'] = 'must'
): GlossaryEntry {
  return { id: '1', source, targets, policy };
}

describe('computeCoveredSources', () => {
  it('returns empty set for empty target text', () => {
    const result = computeCoveredSources(
      [entry('hello', ['oi'])],
      ''
    );
    expect(result.size).toBe(0);
  });

  it('returns empty set for whitespace-only target text', () => {
    const result = computeCoveredSources(
      [entry('hello', ['oi'])],
      '   '
    );
    expect(result.size).toBe(0);
  });

  it('must: covered when any target is present', () => {
    const result = computeCoveredSources(
      [entry('hello', ['oi', 'ola'], 'must')],
      'el dizi ola'
    );
    expect(result.has('hello')).toBe(true);
  });

  it('must: covered when first target is present', () => {
    const result = computeCoveredSources(
      [entry('hello', ['oi', 'ola'], 'must')],
      'oi ami'
    );
    expect(result.has('hello')).toBe(true);
  });

  it('must: uncovered when no target is present', () => {
    const result = computeCoveredSources(
      [entry('hello', ['oi', 'ola'], 'must')],
      'bon dia'
    );
    expect(result.has('hello')).toBe(false);
  });

  it('should: covered when preferred (first) target is present', () => {
    const result = computeCoveredSources(
      [entry('hello', ['oi', 'ola'], 'should')],
      'oi ami'
    );
    expect(result.has('hello')).toBe(true);
  });

  it('should: uncovered when only alternative target is present', () => {
    const result = computeCoveredSources(
      [entry('hello', ['oi', 'ola'], 'should')],
      'ola ami'
    );
    expect(result.has('hello')).toBe(false);
  });

  it('avoid: not included in coverage set', () => {
    const result = computeCoveredSources(
      [entry('bad', ['mau'], 'avoid')],
      'mau'
    );
    expect(result.has('bad')).toBe(false);
    expect(result.size).toBe(0);
  });

  it('case-insensitive matching', () => {
    const result = computeCoveredSources(
      [entry('hello', ['Oi'], 'must')],
      'OI ami'
    );
    expect(result.has('hello')).toBe(true);
  });

  it('whole-word boundary (no partial matches)', () => {
    const result = computeCoveredSources(
      [entry('cat', ['gatu'], 'must')],
      'concatengatu'
    );
    expect(result.has('cat')).toBe(false);
  });

  it('whole-word boundary matches standalone word', () => {
    const result = computeCoveredSources(
      [entry('cat', ['gatu'], 'must')],
      'un gatu bonitu'
    );
    expect(result.has('cat')).toBe(true);
  });

  it('handles multiple entries', () => {
    const result = computeCoveredSources(
      [
        entry('hello', ['oi'], 'must'),
        entry('world', ['mundu'], 'must'),
        entry('goodbye', ['adeus'], 'must'),
      ],
      'oi mundu'
    );
    expect(result.has('hello')).toBe(true);
    expect(result.has('world')).toBe(true);
    expect(result.has('goodbye')).toBe(false);
  });

  it('skips entries with empty source or targets', () => {
    const result = computeCoveredSources(
      [entry('', ['oi']), entry('hello', [])],
      'oi hello'
    );
    expect(result.size).toBe(0);
  });

  it('stores source keys as lowercase', () => {
    const result = computeCoveredSources(
      [entry('Hello', ['oi'], 'must')],
      'oi'
    );
    expect(result.has('hello')).toBe(true);
    expect(result.has('Hello')).toBe(false);
  });
});

describe('setsEqual', () => {
  it('returns true for two empty sets', () => {
    expect(setsEqual(new Set(), new Set())).toBe(true);
  });

  it('returns true for identical sets', () => {
    expect(setsEqual(new Set(['a', 'b']), new Set(['a', 'b']))).toBe(true);
  });

  it('returns false for different sizes', () => {
    expect(setsEqual(new Set(['a']), new Set(['a', 'b']))).toBe(false);
  });

  it('returns false for same size but different elements', () => {
    expect(setsEqual(new Set(['a', 'b']), new Set(['a', 'c']))).toBe(false);
  });
});
