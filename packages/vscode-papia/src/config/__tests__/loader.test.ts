import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as vscode from 'vscode';
import { loadConfig, type LoaderDeps } from '../loader.js';

interface FakeWorkspaceConfig {
  configPath?: string;
  dialect?: string;
}

function stubGetConfiguration(values: FakeWorkspaceConfig = {}): void {
  vi.spyOn(vscode.workspace, 'getConfiguration').mockReturnValue({
    get: vi.fn(<T>(key: string, defaultValue?: T): T | undefined => {
      const v = (values as Record<string, unknown>)[key];
      return (v ?? defaultValue) as T | undefined;
    }),
  } as unknown as ReturnType<typeof vscode.workspace.getConfiguration>);
}

function makeWorkspaceFolder(fsPath: string): vscode.WorkspaceFolder {
  return {
    uri: vscode.Uri.file(fsPath),
    name: 'fake-workspace',
    index: 0,
  };
}

function makeDeps(overrides: Partial<LoaderDeps> = {}): LoaderDeps & {
  log: ReturnType<typeof vi.fn>;
  readFile: ReturnType<typeof vi.fn>;
} {
  return {
    readFile: vi.fn(async () => {
      throw new Error('ENOENT');
    }),
    getEnv: () => undefined,
    log: vi.fn(),
    ...overrides,
  } as LoaderDeps & {
    log: ReturnType<typeof vi.fn>;
    readFile: ReturnType<typeof vi.fn>;
  };
}

const validConfigJson = JSON.stringify({
  version: 1,
  aiProvider: 'google',
  aiModel: 'gemini-2.5-flash',
  apiKey: { envVar: 'TEST_GOOGLE_KEY' },
});

const encoder = new TextEncoder();

describe('loadConfig', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns settings-default when no override and no workspace folder', async () => {
    stubGetConfiguration({ dialect: 'sotavento' });
    const deps = makeDeps();

    const result = await loadConfig(undefined, deps);

    expect(result.source).toBe('settings-default');
    expect(result.dialect).toBe('sotavento');
    expect(result.config).toBeUndefined();
    expect(result.apiKey).toBeUndefined();
    expect(result.configPath).toBeUndefined();
    expect(deps.readFile).not.toHaveBeenCalled();
  });

  it('returns settings-default when workspace folder has no papia.config.json', async () => {
    stubGetConfiguration({ dialect: 'general' });
    const deps = makeDeps();

    const result = await loadConfig(makeWorkspaceFolder('/tmp/no-config'), deps);

    expect(result.source).toBe('settings-default');
    expect(deps.readFile).toHaveBeenCalledTimes(1);
  });

  it('loads papia.config.json from the workspace root when present (config-file)', async () => {
    stubGetConfiguration({ dialect: 'barlavento' });
    const deps = makeDeps({
      readFile: vi.fn(async () => encoder.encode(validConfigJson)),
      getEnv: (name) => (name === 'TEST_GOOGLE_KEY' ? 'sk-test-from-env' : undefined),
    });

    const result = await loadConfig(makeWorkspaceFolder('/tmp/with-config'), deps);

    expect(result.source).toBe('config-file');
    expect(result.config?.aiProvider).toBe('google');
    expect(result.dialect).toBe('barlavento');
    expect(result.apiKey).toBe('sk-test-from-env');
    expect(result.configPath).toBe('/tmp/with-config/papia.config.json');
  });

  it('honors alupec.configPath override (override-path)', async () => {
    stubGetConfiguration({ dialect: 'general', configPath: '/custom/papia.config.json' });
    const deps = makeDeps({
      readFile: vi.fn(async (uri: vscode.Uri) => {
        if (uri.fsPath === '/custom/papia.config.json') {
          return encoder.encode(validConfigJson);
        }
        throw new Error('ENOENT');
      }),
      getEnv: () => 'sk-via-override',
    });

    const result = await loadConfig(makeWorkspaceFolder('/tmp/ws'), deps);

    expect(result.source).toBe('override-path');
    expect(result.configPath).toBe('/custom/papia.config.json');
    expect(result.apiKey).toBe('sk-via-override');
  });

  it('falls through to workspace discovery when override path fails', async () => {
    stubGetConfiguration({ dialect: 'general', configPath: '/missing/path.json' });
    const deps = makeDeps({
      readFile: vi.fn(async (uri: vscode.Uri) => {
        if (uri.fsPath === '/tmp/ws/papia.config.json') {
          return encoder.encode(validConfigJson);
        }
        throw new Error('ENOENT');
      }),
    });

    const result = await loadConfig(makeWorkspaceFolder('/tmp/ws'), deps);

    expect(result.source).toBe('config-file');
    expect(deps.log).toHaveBeenCalledWith(
      expect.stringContaining('alupec.configPath="/missing/path.json"'),
    );
  });

  it('logs and falls back when JSON is malformed', async () => {
    stubGetConfiguration({ dialect: 'general' });
    const deps = makeDeps({
      readFile: vi.fn(async () => encoder.encode('{ broken json')),
    });

    const result = await loadConfig(makeWorkspaceFolder('/tmp/ws'), deps);

    expect(result.source).toBe('settings-default');
    expect(deps.log).toHaveBeenCalledWith(expect.stringContaining('Failed to parse'));
  });

  it('logs and falls back when schema validation fails', async () => {
    stubGetConfiguration({ dialect: 'general' });
    const deps = makeDeps({
      readFile: vi.fn(async () => encoder.encode(JSON.stringify({ version: 999 }))),
    });

    const result = await loadConfig(makeWorkspaceFolder('/tmp/ws'), deps);

    expect(result.source).toBe('settings-default');
    expect(deps.log).toHaveBeenCalledWith(expect.stringContaining('Invalid papia.config.json'));
  });

  it('treats whitespace-only override path as "no override"', async () => {
    stubGetConfiguration({ dialect: 'general', configPath: '   ' });
    const deps = makeDeps();

    const result = await loadConfig(undefined, deps);

    expect(result.source).toBe('settings-default');
    expect(deps.readFile).not.toHaveBeenCalled();
  });

  it('returns no apiKey when resolveApiKey yields undefined', async () => {
    stubGetConfiguration({ dialect: 'general' });
    const configWithNoKey = JSON.stringify({
      version: 1,
      aiProvider: 'google',
    });
    const deps = makeDeps({
      readFile: vi.fn(async () => encoder.encode(configWithNoKey)),
      getEnv: () => undefined,
    });

    const result = await loadConfig(makeWorkspaceFolder('/tmp/ws'), deps);

    expect(result.source).toBe('config-file');
    expect(result.apiKey).toBeUndefined();
  });
});
