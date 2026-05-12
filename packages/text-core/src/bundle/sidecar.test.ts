import { describe, expect, it } from 'vitest';
import {
  SIDECAR_VERSION,
  migrateSidecar,
  sidecarSchema,
  splitBundleSidecar,
} from './sidecar.js';
import type { DocumentBundle } from './types.js';

function emptyBundle(overrides?: Partial<DocumentBundle>): DocumentBundle {
  return {
    version: '0.3',
    meta: {
      // Title intentionally equals id so `splitBundleSidecar` does NOT
      // force-emit a sidecar from the title-override path. Tests that need
      // a divergent title pass `meta` as an override explicitly.
      id: 'b-fixture',
      title: 'b-fixture',
      createdAt: '2026-04-01T00:00:00Z',
      updatedAt: '2026-04-01T00:00:00Z',
    },
    source: { text: 'Hello world' },
    target: { text: 'Olá mundu' },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  };
}

describe('sidecarSchema', () => {
  it('accepts a minimal valid v1.0 sidecar', () => {
    const result = sidecarSchema.safeParse({
      sidecarVersion: SIDECAR_VERSION,
      annotations: [],
      glossaryRefs: [],
      tmPointers: [],
      reviewLog: [],
    });
    expect(result.success).toBe(true);
  });

  it('applies defaults when arrays are missing', () => {
    const result = sidecarSchema.safeParse({ sidecarVersion: SIDECAR_VERSION });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.annotations).toEqual([]);
      expect(result.data.glossaryRefs).toEqual([]);
      expect(result.data.tmPointers).toEqual([]);
      expect(result.data.reviewLog).toEqual([]);
    }
  });

  it('accepts optional title and fileExtension fields', () => {
    const result = sidecarSchema.safeParse({
      sidecarVersion: SIDECAR_VERSION,
      title: 'My Story',
      fileExtension: 'mdx',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe('My Story');
      expect(result.data.fileExtension).toBe('mdx');
    }
  });

  it('rejects fileExtension other than md or mdx', () => {
    const result = sidecarSchema.safeParse({
      sidecarVersion: SIDECAR_VERSION,
      fileExtension: 'txt',
    });
    expect(result.success).toBe(false);
  });

  it('rejects unknown top-level fields (.strict)', () => {
    const result = sidecarSchema.safeParse({
      sidecarVersion: SIDECAR_VERSION,
      bogus: 'extra',
    });
    expect(result.success).toBe(false);
  });

  it('rejects missing sidecarVersion', () => {
    const result = sidecarSchema.safeParse({
      annotations: [],
      glossaryRefs: [],
      tmPointers: [],
      reviewLog: [],
    });
    expect(result.success).toBe(false);
  });

  it('rejects a sidecarVersion other than "1.0"', () => {
    const result = sidecarSchema.safeParse({ sidecarVersion: '2.0' });
    expect(result.success).toBe(false);
  });

  it('accepts realistic annotations and reviewLog entries', () => {
    const result = sidecarSchema.safeParse({
      sidecarVersion: SIDECAR_VERSION,
      annotations: [
        {
          id: 'a-1',
          type: 'alupec',
          severity: 'warning',
          message: 'Missing apostrophe',
          rule_id: 'ALUPEC_DIGRAPH_DJ',
          createdAt: '2026-04-15T10:00:00Z',
          range: { side: 'target', start: 0, end: 5 },
        },
      ],
      glossaryRefs: [{ id: 'g-1' }],
      tmPointers: [{ id: 't-1', sourceNormalized: 'hello' }],
      reviewLog: [
        {
          id: 'r-1',
          type: 'approved',
          timestamp: '2026-04-15T10:01:00Z',
          segmentId: 'seg-1',
        },
      ],
    });
    expect(result.success).toBe(true);
  });
});

describe('migrateSidecar', () => {
  it('passes through an already-v1.0 sidecar', () => {
    const input = { sidecarVersion: '1.0', annotations: [] };
    expect(migrateSidecar(input)).toEqual(input);
  });

  it('stamps sidecarVersion when missing on unversioned input', () => {
    const out = migrateSidecar({ annotations: [] }) as Record<string, unknown>;
    expect(out.sidecarVersion).toBe('1.0');
    expect(out.annotations).toEqual([]);
  });

  it('returns non-objects untouched', () => {
    expect(migrateSidecar(null)).toBeNull();
    expect(migrateSidecar(42)).toBe(42);
    expect(migrateSidecar('string')).toBe('string');
  });

  it('migrated unversioned input parses cleanly through sidecarSchema', () => {
    const migrated = migrateSidecar({});
    const result = sidecarSchema.safeParse(migrated);
    expect(result.success).toBe(true);
  });
});

describe('splitBundleSidecar (lazy-create)', () => {
  it('returns markdown only when bundle has no sidecar payload', () => {
    const out = splitBundleSidecar(emptyBundle());
    expect(out.sidecar).toBeUndefined();
    expect(out.markdown).toBe('Olá mundu');
  });

  it('uses target text as the markdown payload', () => {
    const out = splitBundleSidecar(
      emptyBundle({ target: { text: 'Kriolu side wins' } }),
    );
    expect(out.markdown).toBe('Kriolu side wins');
  });

  it('falls back to source text when target is missing', () => {
    const out = splitBundleSidecar(
      emptyBundle({ target: undefined, source: { text: 'English fallback' } }),
    );
    expect(out.markdown).toBe('English fallback');
  });

  it('falls back to empty string when neither side is present', () => {
    const out = splitBundleSidecar(
      emptyBundle({ source: undefined, target: undefined }),
    );
    expect(out.markdown).toBe('');
  });

  it('emits a sidecar when the bundle has at least one annotation', () => {
    const out = splitBundleSidecar(
      emptyBundle({
        annotations: [
          {
            id: 'a-1',
            type: 'alupec',
            severity: 'warning',
            range: { side: 'target', start: 0, end: 1 },
            message: 'x',
            rule_id: 'r',
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      }),
    );
    expect(out.sidecar).toBeDefined();
    expect(out.sidecar?.annotations).toHaveLength(1);
  });

  it('emits a sidecar when reviewLog has a non-"created" entry (lazy-create boundary)', () => {
    const out = splitBundleSidecar(
      emptyBundle({
        reviewLog: [
          { id: 'r-1', type: 'approved', timestamp: '2026-01-01T00:00:00Z' },
        ],
      }),
    );
    expect(out.sidecar).toBeDefined();
    expect(out.sidecar?.reviewLog).toHaveLength(1);
  });

  it('does NOT emit a sidecar when reviewLog only has the auto-injected "created" event (AC-5.2)', () => {
    const out = splitBundleSidecar(
      emptyBundle({
        reviewLog: [
          { id: 'r-1', type: 'created', timestamp: '2026-01-01T00:00:00Z' },
        ],
      }),
    );
    expect(out.sidecar).toBeUndefined();
    expect(out.markdown).toBe('Olá mundu');
  });

  it('flattens glossary entries into glossaryRefs (id only)', () => {
    const out = splitBundleSidecar(
      emptyBundle({
        glossary: [
          { id: 'g-1', source: 'cat', targets: ['gatu'], policy: 'must' },
        ],
      }),
    );
    expect(out.sidecar?.glossaryRefs).toEqual([{ id: 'g-1' }]);
  });

  it('flattens TM entries into tmPointers (id only)', () => {
    const out = splitBundleSidecar(
      emptyBundle({
        translationMemory: [
          {
            id: 't-1',
            sourceText: 'Hello',
            targetText: 'Olá',
            sourceNormalized: 'hello',
            confidence: 1,
            approved: true,
            bundleId: 'b-fixture',
            createdAt: '2026-01-01T00:00:00Z',
            updatedAt: '2026-01-01T00:00:00Z',
            sourceLanguage: 'en',
            targetLanguage: 'kea',
          },
        ],
      }),
    );
    expect(out.sidecar?.tmPointers).toEqual([{ id: 't-1' }]);
  });

  it('emits a sidecar when title differs from id (no other payload)', () => {
    const out = splitBundleSidecar(
      emptyBundle({
        meta: {
          id: 'b-fixture',
          title: 'Brava Story',
          createdAt: '2026-04-01T00:00:00Z',
          updatedAt: '2026-04-01T00:00:00Z',
        },
      }),
    );
    expect(out.sidecar).toBeDefined();
    expect(out.sidecar?.title).toBe('Brava Story');
    expect(out.sidecar?.fileExtension).toBeUndefined();
  });

  it('does NOT include title field when title equals id', () => {
    const out = splitBundleSidecar(
      emptyBundle({
        meta: {
          id: 'b-fixture',
          title: 'b-fixture',
          createdAt: '2026-04-01T00:00:00Z',
          updatedAt: '2026-04-01T00:00:00Z',
        },
        annotations: [
          {
            id: 'a-1',
            type: 'alupec',
            severity: 'warning',
            range: { side: 'target', start: 0, end: 1 },
            message: 'x',
            rule_id: 'r',
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
      }),
    );
    expect(out.sidecar).toBeDefined();
    expect(out.sidecar?.title).toBeUndefined();
  });

  it('emits a sidecar when fileExtension is "mdx" (no other payload)', () => {
    const out = splitBundleSidecar(
      emptyBundle({
        meta: {
          id: 'b-fixture',
          title: 'b-fixture',
          createdAt: '2026-04-01T00:00:00Z',
          updatedAt: '2026-04-01T00:00:00Z',
          fileExtension: 'mdx',
        },
      }),
    );
    expect(out.sidecar).toBeDefined();
    expect(out.sidecar?.fileExtension).toBe('mdx');
  });

  it('omits fileExtension when "md" (default — no override needed)', () => {
    const out = splitBundleSidecar(
      emptyBundle({
        meta: {
          id: 'b-fixture',
          title: 'Brava',
          createdAt: '2026-04-01T00:00:00Z',
          updatedAt: '2026-04-01T00:00:00Z',
          fileExtension: 'md',
        },
      }),
    );
    expect(out.sidecar).toBeDefined();
    expect(out.sidecar?.fileExtension).toBeUndefined();
  });

  it('does NOT write meta.path into the sidecar payload (Wave B in-memory-only)', () => {
    // meta.path is an in-memory marker set by StorageAdapter.loadByPath().
    // It must never round-trip through the serializer. This test locks the
    // structural guarantee that splitBundleSidecar reads a fixed field
    // whitelist that excludes `path`.
    const out = splitBundleSidecar(
      emptyBundle({
        meta: {
          id: 'b-fixture',
          title: 'Microlearning Lesson 1', // forces sidecar via title != id
          createdAt: '2026-04-01T00:00:00Z',
          updatedAt: '2026-04-01T00:00:00Z',
          path: 'drafts/microlearn/index.md',
        },
      }),
    );
    expect(out.sidecar).toBeDefined();
    expect(out.sidecar).not.toHaveProperty('path');
    expect(JSON.stringify(out.sidecar)).not.toContain(
      'drafts/microlearn/index.md',
    );
  });

  it('produced sidecar parses cleanly through sidecarSchema', () => {
    const out = splitBundleSidecar(
      emptyBundle({
        annotations: [
          {
            id: 'a-1',
            type: 'alupec',
            severity: 'warning',
            range: { side: 'target', start: 0, end: 1 },
            message: 'x',
            rule_id: 'r',
            createdAt: '2026-01-01T00:00:00Z',
          },
        ],
        glossary: [
          { id: 'g-1', source: 'cat', targets: ['gatu'], policy: 'must' },
        ],
      }),
    );
    expect(out.sidecar).toBeDefined();
    const result = sidecarSchema.safeParse(out.sidecar);
    expect(result.success).toBe(true);
  });
});
