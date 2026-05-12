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
  /**
   * Workspace-relative POSIX path from the `?file=` query, decoded. Undefined when absent.
   *
   * **Untrusted input.** The parser deliberately does NOT reject `..` or absolute paths
   * (the build helper does, but the parse helper stays non-throwing so unrelated routes
   * can read it without surfacing errors). Consumers passing this value to filesystem
   * sinks — CLI deep-link openers, LSP probes, anything outside skrebe-web's FS adapter,
   * which already re-validates via `splitRelativePath` — MUST re-validate before use.
   */
  filePath?: string;
}
