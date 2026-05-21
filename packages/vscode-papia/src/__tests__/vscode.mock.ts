/**
 * Minimal `vscode` module mock for unit tests. The real module is provided by
 * the extension host at runtime; vitest aliases imports of `vscode` to this
 * file so adapter and command code can be unit-tested without launching VS Code.
 *
 * Only the surface our code actually touches is mocked. Add more as needed.
 */

export class Position {
  constructor(
    public readonly line: number,
    public readonly character: number
  ) {}

  isEqual(other: Position): boolean {
    return this.line === other.line && this.character === other.character;
  }
}

export class Range {
  public readonly start: Position;
  public readonly end: Position;

  constructor(
    startLineOrStart: number | Position,
    startCharOrEnd: number | Position,
    endLine?: number,
    endChar?: number
  ) {
    if (
      startLineOrStart instanceof Position &&
      startCharOrEnd instanceof Position
    ) {
      this.start = startLineOrStart;
      this.end = startCharOrEnd;
    } else {
      this.start = new Position(
        startLineOrStart as number,
        startCharOrEnd as number
      );
      this.end = new Position(endLine!, endChar!);
    }
  }

  isEqual(other: Range): boolean {
    return this.start.isEqual(other.start) && this.end.isEqual(other.end);
  }

  contains(other: Range | Position): boolean {
    if (other instanceof Position) {
      return positionLeq(this.start, other) && positionLeq(other, this.end);
    }
    return (
      positionLeq(this.start, other.start) && positionLeq(other.end, this.end)
    );
  }
}

function positionLeq(a: Position, b: Position): boolean {
  if (a.line < b.line) return true;
  if (a.line > b.line) return false;
  return a.character <= b.character;
}

export const DiagnosticSeverity = {
  Error: 0,
  Warning: 1,
  Information: 2,
  Hint: 3,
} as const;

export type DiagnosticSeverityValue =
  (typeof DiagnosticSeverity)[keyof typeof DiagnosticSeverity];

export class Diagnostic {
  public source?: string;
  public code?: string | number;
  // Custom property used by code-action provider to retrieve the original Annotation.
  public alupecAnnotation?: unknown;

  constructor(
    public range: Range,
    public message: string,
    public severity: DiagnosticSeverityValue = DiagnosticSeverity.Error
  ) {}
}

export class Uri {
  constructor(
    public readonly scheme: string,
    public readonly path: string
  ) {}
  static file(p: string): Uri {
    return new Uri("file", p);
  }
  static parse(value: string): Uri {
    const match = /^([a-z][a-z0-9+\-.]*):(?:\/\/)?(.*)$/i.exec(value);
    if (!match) return new Uri("file", value);
    return new Uri(match[1]!, match[2]!);
  }
  toString(): string {
    return `${this.scheme}://${this.path}`;
  }
  get fsPath(): string {
    return this.path;
  }
}

export const ConfigurationTarget = {
  Global: 1,
  Workspace: 2,
  WorkspaceFolder: 3,
} as const;

export type ConfigurationTargetValue =
  (typeof ConfigurationTarget)[keyof typeof ConfigurationTarget];

export interface WorkspaceFolder {
  readonly uri: Uri;
  readonly name: string;
  readonly index: number;
}

// Surface used by `loader.ts` and `lint-active.ts`. The test suite stubs the
// callable surfaces via `vi.spyOn` against the imported namespace; we only
// need the shape to exist here.
interface MutableWorkspaceConfig {
  get<T>(key: string, defaultValue?: T): T | undefined;
  update(
    key: string,
    value: unknown,
    target?: ConfigurationTargetValue | boolean
  ): Promise<void>;
}

export class RelativePattern {
  constructor(
    public readonly base: WorkspaceFolder | Uri | string,
    public readonly pattern: string
  ) {}
}

export interface FileSystemWatcher extends Disposable {
  onDidCreate(listener: (uri: Uri) => void): Disposable;
  onDidChange(listener: (uri: Uri) => void): Disposable;
  onDidDelete(listener: (uri: Uri) => void): Disposable;
}

export const workspace = {
  getConfiguration: (_section?: string): MutableWorkspaceConfig => ({
    get: <T>(_key: string, defaultValue?: T): T | undefined => defaultValue,
    update: async (
      _key: string,
      _value: unknown,
      _target?: ConfigurationTargetValue | boolean
    ): Promise<void> => undefined,
  }),
  fs: {
    readFile: async (_uri: Uri): Promise<Uint8Array> => new Uint8Array(),
    writeFile: async (_uri: Uri, _content: Uint8Array): Promise<void> =>
      undefined,
    stat: async (_uri: Uri): Promise<{ size: number; type: number }> => ({
      size: 0,
      type: 1,
    }),
  },
  workspaceFolders: undefined as readonly WorkspaceFolder[] | undefined,
  isTrusted: true,
  textDocuments: [] as unknown[],
  applyEdit: async (_edit: WorkspaceEdit): Promise<boolean> => true,
  openTextDocument: async (_uri: Uri | string): Promise<unknown> => ({}),
  onDidOpenTextDocument: (
    _listener: (doc: unknown) => void
  ): { dispose: () => void } => ({
    dispose: () => undefined,
  }),
  onDidChangeTextDocument: (
    _listener: (event: { document: unknown }) => void
  ): { dispose: () => void } => ({ dispose: () => undefined }),
  onDidSaveTextDocument: (
    _listener: (doc: unknown) => void
  ): { dispose: () => void } => ({
    dispose: () => undefined,
  }),
  onDidCloseTextDocument: (
    _listener: (doc: unknown) => void
  ): { dispose: () => void } => ({
    dispose: () => undefined,
  }),
  onDidGrantWorkspaceTrust: (
    _listener: () => void
  ): { dispose: () => void } => ({
    dispose: () => undefined,
  }),
  createFileSystemWatcher: (_pattern: RelativePattern): FileSystemWatcher => ({
    onDidCreate: (_l: (uri: Uri) => void): Disposable => ({
      dispose: () => undefined,
    }),
    onDidChange: (_l: (uri: Uri) => void): Disposable => ({
      dispose: () => undefined,
    }),
    onDidDelete: (_l: (uri: Uri) => void): Disposable => ({
      dispose: () => undefined,
    }),
    dispose: () => undefined,
  }),
};

export const ProgressLocation = {
  SourceControl: 1,
  Window: 10,
  Notification: 15,
} as const;

export type ProgressLocationValue =
  (typeof ProgressLocation)[keyof typeof ProgressLocation];

export interface Progress<T> {
  report(value: T): void;
}

export interface ProgressOptions {
  location: ProgressLocationValue;
  title?: string;
  cancellable?: boolean;
}

export interface MessageItem {
  title: string;
  isCloseAffordance?: boolean;
}

export const StatusBarAlignment = {
  Left: 1,
  Right: 2,
} as const;

export type StatusBarAlignmentValue =
  (typeof StatusBarAlignment)[keyof typeof StatusBarAlignment];

export interface StatusBarItem {
  text: string;
  tooltip?: string | unknown;
  command?: string | unknown;
  alignment: StatusBarAlignmentValue;
  priority?: number;
  show(): void;
  hide(): void;
  dispose(): void;
}

export const window = {
  activeTextEditor: undefined as unknown,
  visibleTextEditors: [] as unknown[],
  createOutputChannel: (_name: string) => ({
    appendLine: (_msg: string): void => undefined,
    append: (_msg: string): void => undefined,
    show: (): void => undefined,
    hide: (): void => undefined,
    dispose: (): void => undefined,
    name: _name,
  }),
  createStatusBarItem: (
    alignment?: StatusBarAlignmentValue,
    priority?: number
  ): StatusBarItem => ({
    text: "",
    tooltip: undefined,
    command: undefined,
    alignment: alignment ?? StatusBarAlignment.Right,
    priority,
    show: (): void => undefined,
    hide: (): void => undefined,
    dispose: (): void => undefined,
  }),
  onDidChangeActiveTextEditor: (
    _listener: (editor: unknown) => void
  ): { dispose: () => void } => ({ dispose: () => undefined }),
  showQuickPick: async <T>(
    items: T[] | Promise<T[]>,
    _options?: unknown
  ): Promise<T | undefined> => {
    const resolved = await items;
    return resolved[0];
  },
  showInformationMessage: async <T extends string | MessageItem>(
    _message: string,
    ..._items: T[]
  ): Promise<T | undefined> => undefined,
  showWarningMessage: async <T extends string | MessageItem>(
    _message: string,
    ..._items: T[]
  ): Promise<T | undefined> => undefined,
  showErrorMessage: async <T extends string | MessageItem>(
    _message: string,
    ..._items: T[]
  ): Promise<T | undefined> => undefined,
  showTextDocument: async (_doc: unknown): Promise<unknown> => ({}),
  withProgress: async <R>(
    _options: ProgressOptions,
    task: (
      progress: Progress<{ message?: string; increment?: number }>,
      token: CancellationToken
    ) => Promise<R>
  ): Promise<R> => {
    const tokenSource = new CancellationTokenSource();
    const progress: Progress<{ message?: string; increment?: number }> = {
      report: () => undefined,
    };
    try {
      return await task(progress, tokenSource.token);
    } finally {
      tokenSource.dispose();
    }
  },
};

// Minimal Disposable / EventEmitter / DiagnosticCollection surface for unit tests.

export interface Disposable {
  dispose(): void;
}

export class EventEmitter<T> {
  private listeners: Array<(value: T) => void> = [];
  readonly event = (listener: (value: T) => void): Disposable => {
    this.listeners.push(listener);
    return {
      dispose: () => {
        this.listeners = this.listeners.filter((l) => l !== listener);
      },
    };
  };
  fire(value: T): void {
    for (const l of this.listeners) l(value);
  }
  dispose(): void {
    this.listeners = [];
  }
}

export class DiagnosticCollectionMock implements Disposable {
  private store = new Map<string, Diagnostic[]>();
  constructor(public readonly name = "alupec") {}
  set(uri: Uri, diagnostics: Diagnostic[] | undefined): void {
    if (diagnostics === undefined) {
      this.store.delete(uri.toString());
    } else {
      this.store.set(uri.toString(), diagnostics);
    }
  }
  get(uri: Uri): readonly Diagnostic[] | undefined {
    return this.store.get(uri.toString());
  }
  delete(uri: Uri): void {
    this.store.delete(uri.toString());
  }
  clear(): void {
    this.store.clear();
  }
  dispose(): void {
    this.store.clear();
  }
  has(uri: Uri): boolean {
    return this.store.has(uri.toString());
  }
}

export const languages = {
  createDiagnosticCollection: (name?: string): DiagnosticCollectionMock =>
    new DiagnosticCollectionMock(name),
  registerCodeActionsProvider: (
    _selector: unknown,
    _provider: unknown,
    _metadata?: unknown
  ): Disposable => ({ dispose: () => undefined }),
  onDidChangeDiagnostics: (
    _listener: (event: { uris: readonly Uri[] }) => void
  ): Disposable => ({ dispose: () => undefined }),
};

interface CommandRunner {
  (...args: unknown[]): unknown;
}

export interface CommandsAPI {
  registerCommand(command: string, callback: CommandRunner): Disposable;
  executeCommand<T>(
    command: string,
    ...args: unknown[]
  ): Promise<T | undefined>;
}

export const commands: CommandsAPI = {
  registerCommand: (_command, _callback) => ({ dispose: () => undefined }),
  executeCommand: async <T>(_command: string, ..._args: unknown[]) =>
    undefined as T | undefined,
};

export interface TextDocument {
  readonly uri: Uri;
  readonly languageId: string;
  readonly version: number;
  getText(): string;
}

export interface CancellationToken {
  isCancellationRequested: boolean;
  onCancellationRequested: (listener: () => void) => Disposable;
}

export class CancellationTokenSource implements Disposable {
  private cancelled = false;
  private listeners: Array<() => void> = [];
  readonly token: CancellationToken = {
    get isCancellationRequested(): boolean {
      return false;
    },
    onCancellationRequested: () => ({ dispose: () => undefined }),
  };
  constructor() {
    Object.defineProperty(this.token, "isCancellationRequested", {
      get: () => this.cancelled,
    });
    this.token.onCancellationRequested = (listener: () => void): Disposable => {
      this.listeners.push(listener);
      return {
        dispose: () => {
          this.listeners = this.listeners.filter((l) => l !== listener);
        },
      };
    };
  }
  cancel(): void {
    if (this.cancelled) return;
    this.cancelled = true;
    for (const l of this.listeners) l();
  }
  dispose(): void {
    this.listeners = [];
  }
}

// --- Code Action surfaces (Wave 3) ---

export const CodeActionKind = {
  Empty: { value: "" },
  QuickFix: { value: "quickfix" },
  Refactor: { value: "refactor" },
  Source: { value: "source" },
  SourceFixAll: { value: "source.fixAll" },
} as const;

export type CodeActionKindValue =
  (typeof CodeActionKind)[keyof typeof CodeActionKind];

export interface CodeActionContext {
  readonly diagnostics: readonly Diagnostic[];
  readonly only?: CodeActionKindValue;
  readonly triggerKind?: number;
}

export class CodeAction {
  edit?: WorkspaceEdit;
  diagnostics?: Diagnostic[];
  command?: { command: string; title: string; arguments?: unknown[] };
  isPreferred?: boolean;
  disabled?: { reason: string };
  constructor(
    public title: string,
    public kind?: CodeActionKindValue
  ) {}
}

interface WorkspaceEditEntry {
  uri: Uri;
  range: Range;
  newText: string;
}

export class WorkspaceEdit {
  private edits: WorkspaceEditEntry[] = [];

  replace(uri: Uri, range: Range, newText: string): void {
    this.edits.push({ uri, range, newText });
  }

  insert(uri: Uri, position: Position, newText: string): void {
    this.edits.push({ uri, range: new Range(position, position), newText });
  }

  delete(uri: Uri, range: Range): void {
    this.edits.push({ uri, range, newText: "" });
  }

  createFile(
    uri: Uri,
    options?: {
      contents?: Uint8Array;
      ignoreIfExists?: boolean;
      overwrite?: boolean;
    }
  ): void {
    const newText = options?.contents
      ? new TextDecoder("utf-8").decode(options.contents)
      : "";
    this.edits.push({
      uri,
      range: new Range(new Position(0, 0), new Position(0, 0)),
      newText,
    });
  }

  get size(): number {
    return this.edits.length;
  }

  entries(): readonly WorkspaceEditEntry[] {
    return [...this.edits];
  }

  has(uri: Uri): boolean {
    return this.edits.some((e) => e.uri.toString() === uri.toString());
  }
}

export default {
  Position,
  Range,
  DiagnosticSeverity,
  Diagnostic,
  Uri,
  workspace,
  window,
  languages,
  commands,
  EventEmitter,
  CancellationTokenSource,
  ConfigurationTarget,
  ProgressLocation,
  StatusBarAlignment,
  CodeActionKind,
  CodeAction,
  WorkspaceEdit,
  RelativePattern,
};
