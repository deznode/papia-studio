import { describe, it, expect } from 'vitest';
import { deriveSegments, reconcileSegments } from './segments.js';
import type { Segment } from './types.js';

describe('deriveSegments', () => {
  it('returns empty array for empty string', () => {
    expect(deriveSegments('')).toEqual([]);
  });

  it('returns empty array for whitespace-only string', () => {
    expect(deriveSegments('   \n\n  ')).toEqual([]);
  });

  it('returns single paragraph for text without blank lines', () => {
    const result = deriveSegments('Hello world');
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      index: 0,
      text: 'Hello world',
      start: 0,
      end: 11,
    });
  });

  it('splits two paragraphs on \\n\\n', () => {
    const text = 'First paragraph\n\nSecond paragraph';
    const result = deriveSegments(text);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      index: 0,
      text: 'First paragraph',
      start: 0,
      end: 15,
    });
    expect(result[1]).toMatchObject({
      index: 1,
      text: 'Second paragraph',
      start: 17,
      end: 33,
    });
  });

  it('handles triple+ newlines as a single separator', () => {
    const text = 'Para one\n\n\n\nPara two';
    const result = deriveSegments(text);

    expect(result).toHaveLength(2);
    expect(result[0]!.text).toBe('Para one');
    expect(result[1]!.text).toBe('Para two');
  });

  it('handles trailing newlines', () => {
    const text = 'First\n\nSecond\n\n';
    const result = deriveSegments(text);

    expect(result).toHaveLength(2);
    expect(result[0]!.text).toBe('First');
    expect(result[1]!.text).toBe('Second');
  });

  it('handles leading newlines', () => {
    const text = '\n\nFirst\n\nSecond';
    const result = deriveSegments(text);

    expect(result).toHaveLength(2);
    expect(result[0]!.text).toBe('First');
    expect(result[1]!.text).toBe('Second');
  });

  it('preserves multi-line paragraphs (single newlines)', () => {
    const text = 'Line one\nLine two\n\nSecond para';
    const result = deriveSegments(text);

    expect(result).toHaveLength(2);
    expect(result[0]!.text).toBe('Line one\nLine two');
    expect(result[1]!.text).toBe('Second para');
  });

  it('computes correct offsets for three paragraphs', () => {
    const text = 'AAA\n\nBBB\n\nCCC';
    const result = deriveSegments(text);

    expect(result).toHaveLength(3);
    // Verify slicing the original text with offsets returns the paragraph
    for (const para of result) {
      expect(text.slice(para.start, para.end)).toBe(para.text);
    }
  });
});

describe('reconcileSegments', () => {
  function makeSegment(overrides: Partial<Segment> & { text: string }): Segment {
    return {
      id: overrides.id ?? `seg-${Math.random().toString(36).slice(2, 8)}`,
      text: overrides.text,
      status: overrides.status ?? 'draft',
    };
  }

  it('assigns draft status to all segments on first run (no stored)', () => {
    const paragraphs = deriveSegments('First\n\nSecond\n\nThird');
    const result = reconcileSegments(paragraphs, []);

    expect(result.segments).toHaveLength(3);
    for (const seg of result.segments) {
      expect(seg.status).toBe('draft');
    }
    expect(result.transitions).toHaveLength(0);
  });

  it('retains status for unchanged content', () => {
    const paragraphs = deriveSegments('Hello\n\nWorld');
    const stored: Segment[] = [
      makeSegment({ id: 'seg-1', text: 'Hello', status: 'approved' }),
      makeSegment({ id: 'seg-2', text: 'World', status: 'edited' }),
    ];

    const result = reconcileSegments(paragraphs, stored);

    expect(result.segments).toHaveLength(2);
    expect(result.segments[0]).toMatchObject({ id: 'seg-1', status: 'approved' });
    expect(result.segments[1]).toMatchObject({ id: 'seg-2', status: 'edited' });
    expect(result.transitions).toHaveLength(0);
  });

  it('marks new paragraphs as draft', () => {
    const paragraphs = deriveSegments('Existing\n\nBrand new');
    const stored: Segment[] = [
      makeSegment({ id: 'seg-1', text: 'Existing', status: 'approved' }),
    ];

    const result = reconcileSegments(paragraphs, stored);

    expect(result.segments).toHaveLength(2);
    expect(result.segments[0]).toMatchObject({ id: 'seg-1', status: 'approved' });
    expect(result.segments[1]!.status).toBe('draft');
  });

  it('drops deleted paragraphs', () => {
    const paragraphs = deriveSegments('Remaining');
    const stored: Segment[] = [
      makeSegment({ id: 'seg-1', text: 'Remaining', status: 'draft' }),
      makeSegment({ id: 'seg-2', text: 'Deleted', status: 'approved' }),
    ];

    const result = reconcileSegments(paragraphs, stored);

    expect(result.segments).toHaveLength(1);
    expect(result.segments[0]).toMatchObject({ id: 'seg-1' });
  });

  it('transitions approved → edited when content changes', () => {
    const paragraphs = deriveSegments('Modified content');
    const stored: Segment[] = [
      makeSegment({ id: 'seg-1', text: 'Original content', status: 'approved' }),
    ];

    const result = reconcileSegments(paragraphs, stored);

    expect(result.segments).toHaveLength(1);
    expect(result.segments[0]).toMatchObject({ id: 'seg-1', status: 'edited' });
    expect(result.transitions).toHaveLength(1);
    expect(result.transitions[0]).toEqual({
      segmentId: 'seg-1',
      from: 'approved',
      to: 'edited',
    });
  });

  it('matches case-insensitively', () => {
    const paragraphs = deriveSegments('Hello World');
    const stored: Segment[] = [
      makeSegment({ id: 'seg-1', text: 'hello world', status: 'approved' }),
    ];

    const result = reconcileSegments(paragraphs, stored);

    expect(result.segments[0]).toMatchObject({ id: 'seg-1', status: 'approved' });
  });

  it('matches with trimmed whitespace differences', () => {
    const paragraphs = deriveSegments('Hello');
    const stored: Segment[] = [
      makeSegment({ id: 'seg-1', text: '  Hello  ', status: 'approved' }),
    ];

    const result = reconcileSegments(paragraphs, stored);

    expect(result.segments[0]).toMatchObject({ id: 'seg-1', status: 'approved' });
  });

  it('handles paragraph insertion in the middle', () => {
    const paragraphs = deriveSegments('First\n\nInserted\n\nSecond');
    const stored: Segment[] = [
      makeSegment({ id: 'seg-1', text: 'First', status: 'approved' }),
      makeSegment({ id: 'seg-2', text: 'Second', status: 'approved' }),
    ];

    const result = reconcileSegments(paragraphs, stored);

    expect(result.segments).toHaveLength(3);
    expect(result.segments[0]).toMatchObject({ id: 'seg-1', status: 'approved' });
    expect(result.segments[1]!.status).toBe('draft'); // new
    expect(result.segments[2]).toMatchObject({ id: 'seg-2', status: 'approved' });
  });
});
