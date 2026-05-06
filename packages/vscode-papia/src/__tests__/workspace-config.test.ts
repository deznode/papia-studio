import { describe, expect, it, vi } from 'vitest';
import * as vscode from 'vscode';
import {
  createWorkspaceGlossaryWatcher,
  loadWorkspaceGlossary,
} from '../workspace-config.js';

const encoder = new TextEncoder();

const validGlossaryJson = JSON.stringify({
  version: '1.0',
  entries: [
    { id: 'g-1', source: 'world', targets: ['mundu'], policy: 'must' },
  ],
});

function makeFolder(): vscode.WorkspaceFolder {
  return {
    uri: vscode.Uri.file('/work/papia'),
    name: 'papia',
    index: 0,
  };
}

describe('loadWorkspaceGlossary', () => {
  it('returns null when no workspace folder is provided', async () => {
    const result = await loadWorkspaceGlossary(undefined, {
      readFile: async () => new Uint8Array(),
    });
    expect(result).toBeNull();
  });

  it('returns null when the glossary file is missing (readFile rejects)', async () => {
    const folder = makeFolder();
    const result = await loadWorkspaceGlossary(folder, {
      readFile: async () => {
        throw new Error('ENOENT');
      },
    });
    expect(result).toBeNull();
  });

  it('parses the glossary when present', async () => {
    const folder = makeFolder();
    const result = await loadWorkspaceGlossary(folder, {
      readFile: async () => encoder.encode(validGlossaryJson),
    });
    expect(result).not.toBeNull();
    expect(result?.entries).toHaveLength(1);
    expect(result?.entries[0]?.source).toBe('world');
  });

  it('returns null + logs on invalid JSON', async () => {
    const folder = makeFolder();
    const log = vi.fn();
    const result = await loadWorkspaceGlossary(folder, {
      readFile: async () => encoder.encode('{ not json'),
      log,
    });
    expect(result).toBeNull();
    expect(log).toHaveBeenCalled();
    expect(String(log.mock.calls[0]?.[0])).toMatch(/invalid JSON/i);
  });

  it('returns null + logs on schema violation', async () => {
    const folder = makeFolder();
    const log = vi.fn();
    const result = await loadWorkspaceGlossary(folder, {
      // Missing `version` literal — fails the strict Zod schema.
      readFile: async () => encoder.encode(JSON.stringify({ entries: [] })),
      log,
    });
    expect(result).toBeNull();
    expect(log).toHaveBeenCalled();
    expect(String(log.mock.calls[0]?.[0])).toMatch(/schema error/i);
  });
});

describe('createWorkspaceGlossaryWatcher', () => {
  it('returns a no-op disposable when no workspace folder is set', async () => {
    const onChange = vi.fn();
    const handle = createWorkspaceGlossaryWatcher(undefined, onChange, {
      readFile: async () => new Uint8Array(),
      createFileSystemWatcher: () => {
        throw new Error('should not be called when folder is undefined');
      },
    });
    await handle.reload();
    expect(onChange).toHaveBeenCalledWith(null);
    expect(() => handle.dispose()).not.toThrow();
  });

  it('reloads the glossary on watcher events and emits the parsed result', async () => {
    const folder = makeFolder();
    const onChange = vi.fn();

    type Listener = (uri: vscode.Uri) => void;
    let createdListener: Listener | undefined;
    let changedListener: Listener | undefined;
    let deletedListener: Listener | undefined;

    const watcherStub = {
      onDidCreate: (l: Listener) => {
        createdListener = l;
        return { dispose: () => undefined };
      },
      onDidChange: (l: Listener) => {
        changedListener = l;
        return { dispose: () => undefined };
      },
      onDidDelete: (l: Listener) => {
        deletedListener = l;
        return { dispose: () => undefined };
      },
      dispose: vi.fn(),
    };

    const handle = createWorkspaceGlossaryWatcher(folder, onChange, {
      readFile: async () => encoder.encode(validGlossaryJson),
      createFileSystemWatcher: () => watcherStub,
    });

    // Simulate a create event — the watcher should reload and surface the
    // parsed glossary via the onChange callback.
    expect(createdListener).toBeDefined();
    createdListener?.(vscode.Uri.file('/work/papia/papia.glossary.json'));
    // Allow the async reload to settle.
    await new Promise((resolve) => setImmediate(resolve));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        entries: expect.arrayContaining([
          expect.objectContaining({ id: 'g-1' }),
        ]),
      }),
    );

    // Change event — same path, same outcome.
    changedListener?.(vscode.Uri.file('/work/papia/papia.glossary.json'));
    await new Promise((resolve) => setImmediate(resolve));
    expect(onChange).toHaveBeenCalledTimes(2);

    // Delete event — emit null synchronously.
    deletedListener?.(vscode.Uri.file('/work/papia/papia.glossary.json'));
    expect(onChange).toHaveBeenLastCalledWith(null);

    handle.dispose();
    expect(watcherStub.dispose).toHaveBeenCalled();
  });
});
