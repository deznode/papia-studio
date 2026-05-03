import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as vscode from 'vscode';
import type { Annotation } from '@papia/text-core';
import { DiagnosticCollectionMock } from '../../__tests__/vscode.mock.js';
import { buildFixAllEdit, fixAll, type FixAllDeps } from '../fix-all.js';
import type { AlupecDiagnostic } from '../../adapters/diagnostic-adapter.js';

function makeAnnotation(overrides: Partial<Annotation> = {}): Annotation {
  return {
    id: overrides.id ?? 'a1',
    type: 'alupec',
    severity: 'error',
    range: { side: 'target', start: 0, end: 1 },
    message: 'forbidden',
    rule_id: 'ALUPEC_CHAR_CEDILLA',
    data: { found: 'ç', expected: 'c' },
    createdAt: '2026-05-02T00:00:00.000Z',
    ...overrides,
  } as Annotation;
}

function makeDiagnostic(
  range: vscode.Range,
  annotation?: Annotation,
  source: string | undefined = 'alupec',
): AlupecDiagnostic {
  const d = new vscode.Diagnostic(range, annotation?.message ?? 'msg') as AlupecDiagnostic;
  d.source = source;
  if (annotation) d.alupecAnnotation = annotation;
  return d;
}

interface FakeDoc {
  uri: vscode.Uri;
  languageId: string;
  version: number;
  getText: (range?: vscode.Range) => string;
}

function makeDoc(text: string, path = '/tmp/doc.md'): FakeDoc {
  return {
    uri: vscode.Uri.file(path),
    languageId: 'markdown',
    version: 1,
    getText: (range?: vscode.Range): string => {
      if (!range) return text;
      const lines = text.split('\n');
      const line = lines[range.start.line] ?? '';
      return line.slice(range.start.character, range.end.character);
    },
  };
}

describe('buildFixAllEdit', () => {
  it('returns an empty edit when collection has no diagnostics', () => {
    const collection = new DiagnosticCollectionMock();
    const doc = makeDoc('hello');
    const edit = buildFixAllEdit(doc as unknown as vscode.TextDocument, collection as unknown as vscode.DiagnosticCollection);
    expect(edit.size).toBe(0);
  });

  it('collects engine-fixable diagnostics into a single WorkspaceEdit', () => {
    const text = 'mas com ç e ã.';
    const doc = makeDoc(text);
    const collection = new DiagnosticCollectionMock();

    const cIdx = text.indexOf('ç');
    const aIdx = text.indexOf('ã');
    const cAnn = makeAnnotation({
      range: { side: 'target', start: cIdx, end: cIdx + 1 },
      data: { found: 'ç', expected: 'c' },
    });
    const aAnn = makeAnnotation({
      id: 'a2',
      rule_id: 'ALUPEC_CHAR_TILDE',
      range: { side: 'target', start: aIdx, end: aIdx + 1 },
      data: { found: 'ã', expected: 'a' },
    });
    collection.set(doc.uri, [
      makeDiagnostic(new vscode.Range(0, cIdx, 0, cIdx + 1), cAnn),
      makeDiagnostic(new vscode.Range(0, aIdx, 0, aIdx + 1), aAnn),
    ]);

    const edit = buildFixAllEdit(
      doc as unknown as vscode.TextDocument,
      collection as unknown as vscode.DiagnosticCollection,
    );
    expect(edit.size).toBe(2);
    const entries = (edit as unknown as { entries(): { uri: vscode.Uri; range: vscode.Range; newText: string }[] }).entries();
    expect(entries.map((e) => e.newText).sort()).toEqual(['a', 'c']);
  });

  it('skips diagnostics from other sources', () => {
    const text = 'has ç';
    const doc = makeDoc(text);
    const collection = new DiagnosticCollectionMock();
    const cIdx = text.indexOf('ç');
    const ann = makeAnnotation({
      range: { side: 'target', start: cIdx, end: cIdx + 1 },
      data: { found: 'ç', expected: 'c' },
    });
    const range = new vscode.Range(0, cIdx, 0, cIdx + 1);
    collection.set(doc.uri, [
      makeDiagnostic(range, ann, 'eslint'),
      makeDiagnostic(range, ann, 'alupec'),
    ]);

    const edit = buildFixAllEdit(
      doc as unknown as vscode.TextDocument,
      collection as unknown as vscode.DiagnosticCollection,
    );
    expect(edit.size).toBe(1);
  });

  it('skips diagnostics without an alupecAnnotation stash', () => {
    const text = 'has ç';
    const doc = makeDoc(text);
    const collection = new DiagnosticCollectionMock();
    const range = new vscode.Range(0, 4, 0, 5);
    const naked = new vscode.Diagnostic(range, 'naked') as AlupecDiagnostic;
    naked.source = 'alupec';
    collection.set(doc.uri, [naked]);

    const edit = buildFixAllEdit(
      doc as unknown as vscode.TextDocument,
      collection as unknown as vscode.DiagnosticCollection,
    );
    expect(edit.size).toBe(0);
  });

  it('skips diagnostics whose range no longer matches data.found (drift guard)', () => {
    const doc = makeDoc('Eu vou a praca.'); // already fixed
    const collection = new DiagnosticCollectionMock();
    const ann = makeAnnotation({
      range: { side: 'target', start: 7, end: 8 },
      data: { found: 'ç', expected: 'c' },
    });
    collection.set(doc.uri, [makeDiagnostic(new vscode.Range(0, 7, 0, 8), ann)]);

    const edit = buildFixAllEdit(
      doc as unknown as vscode.TextDocument,
      collection as unknown as vscode.DiagnosticCollection,
    );
    expect(edit.size).toBe(0);
  });

  it('skips warnings without data.expected (suggest-only diagnostics)', () => {
    const doc = makeDoc('mas que coisa');
    const collection = new DiagnosticCollectionMock();
    const ann = makeAnnotation({
      severity: 'warning',
      rule_id: 'ALUPEC_CALQUE_MAS',
      range: { side: 'target', start: 0, end: 3 },
      data: { found: 'mas' },
    });
    collection.set(doc.uri, [makeDiagnostic(new vscode.Range(0, 0, 0, 3), ann)]);

    const edit = buildFixAllEdit(
      doc as unknown as vscode.TextDocument,
      collection as unknown as vscode.DiagnosticCollection,
    );
    expect(edit.size).toBe(0);
  });
});

describe('fixAll command runner', () => {
  let deps: FixAllDeps;

  beforeEach(() => {
    deps = {
      getActiveEditor: () => undefined,
      getDiagnostics: vi.fn(() => []),
      applyEdit: vi.fn(async () => true),
      showInfo: vi.fn(),
    };
  });

  it('shows an info toast and returns when no active editor', async () => {
    await fixAll(deps);
    expect(deps.applyEdit).not.toHaveBeenCalled();
    expect(deps.showInfo).toHaveBeenCalledWith(
      expect.stringContaining('No active'),
    );
  });

  it('shows info toast when no fixable diagnostics in active editor', async () => {
    const doc = makeDoc('clean');
    deps.getActiveEditor = () => ({ document: doc as unknown as vscode.TextDocument });
    deps.getDiagnostics = vi.fn(() => []);
    await fixAll(deps);
    expect(deps.applyEdit).not.toHaveBeenCalled();
    expect(deps.showInfo).toHaveBeenCalledWith(
      expect.stringContaining('No fixable'),
    );
  });

  it('applies a single WorkspaceEdit when fixes exist', async () => {
    const text = 'mas com ç';
    const doc = makeDoc(text);
    const cIdx = text.indexOf('ç');
    const ann = makeAnnotation({
      range: { side: 'target', start: cIdx, end: cIdx + 1 },
      data: { found: 'ç', expected: 'c' },
    });
    const diag = makeDiagnostic(new vscode.Range(0, cIdx, 0, cIdx + 1), ann);

    deps.getActiveEditor = () => ({ document: doc as unknown as vscode.TextDocument });
    deps.getDiagnostics = vi.fn(() => [diag]);

    await fixAll(deps);

    expect(deps.applyEdit).toHaveBeenCalledTimes(1);
    const editArg = (deps.applyEdit as ReturnType<typeof vi.fn>).mock.calls[0]![0] as vscode.WorkspaceEdit;
    expect(editArg.size).toBe(1);
  });
});
