export interface BuildSkrebeUrlInput {
  /**
   * Host origin including scheme, no trailing slash required.
   * Defaults to "http://localhost:3001" — the Skrebe dev server.
   */
  host?: string;
  /**
   * Workspace-relative POSIX path (e.g. "drafts/microlearn/index.md").
   * Must not be absolute or contain ".." segments.
   */
  filePath: string;
}

export interface ParsedSkrebeUrl {
  /** POSIX basename without extension, decoded. */
  basename: string;
  /** Workspace-relative POSIX path from the `?file=` query, decoded. Undefined when absent. */
  filePath?: string;
}
