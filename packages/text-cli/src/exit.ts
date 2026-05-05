export const EXIT = {
  OK: 0,
  VIOLATIONS: 1,
  ERROR: 2,
} as const;

export type ExitCode = (typeof EXIT)[keyof typeof EXIT];

/**
 * Set the exit code via `process.exitCode`. Never use `process.exit(N)` —
 * it can truncate stdout under high write pressure (per oxlint research).
 * Letting Node flush naturally produces correct output every time.
 */
export function setExit(code: number): void {
  process.exitCode = code;
}
