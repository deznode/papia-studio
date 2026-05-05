import { runCommand } from "citty";
import type { Readable, Writable } from "node:stream";
import pkg from "../package.json" with { type: "json" };
import { main } from "./command.js";
import { EXIT } from "./exit.js";

export interface IO {
  stdin?: Readable | NodeJS.ReadableStream;
  stdout?: Writable | NodeJS.WritableStream;
  stderr?: Writable | NodeJS.WritableStream;
}

/**
 * In-process CLI entry. Returns the exit code; never calls `process.exit`.
 * Production callers (cli.ts via runMain) handle process termination naturally
 * by setting `process.exitCode`.
 *
 * Tests pass an in-memory `io` to capture output; the `io` plumbing is consumed
 * by command handlers added in later waves. For now, citty's `runCommand`
 * delegates to process streams for built-in flags like `--version` / `--help`,
 * so tests should spy on `process.stdout.write` for those paths.
 */
export async function runCli(argv: string[], _io: IO = {}): Promise<number> {
  const previousExitCode = process.exitCode;
  process.exitCode = EXIT.OK;

  // Handle global meta-flags ourselves: citty's `runMain` intercepts these
  // before delegating to `runCommand`, so we replicate that behavior here
  // rather than rely on a handler the parent command doesn't have. Only
  // honor `--version`/`-v` in the leading position (matching citty's
  // root-level meta-flag semantics) so a subcommand can still own the flag
  // — e.g., `papia lint --version` is routed to `lint` in production.
  if (argv[0] === "--version" || argv[0] === "-v") {
    process.stdout.write(`${pkg.version}\n`);
    const code = EXIT.OK;
    process.exitCode = previousExitCode;
    return code;
  }

  try {
    await runCommand(main, { rawArgs: argv });
  } catch (err) {
    process.exitCode = EXIT.ERROR;
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`papia: ${message}\n`);
  }
  const code = typeof process.exitCode === "number" ? process.exitCode : EXIT.OK;
  process.exitCode = previousExitCode;
  return code;
}
