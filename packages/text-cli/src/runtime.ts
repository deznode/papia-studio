import { runCommand } from "citty";
import pkg from "../package.json" with { type: "json" };
import { buildMain } from "./command.js";
import { EXIT } from "./exit.js";
import { resolveIo, type IO } from "./io.js";

export type { IO } from "./io.js";

/**
 * In-process CLI entry. Returns the exit code; never calls `process.exit`.
 * Production callers (cli.ts via runMain) handle process termination naturally
 * by setting `process.exitCode`.
 *
 * Subcommand handlers receive `io` via the `buildMain(io)` factory closure
 * (citty's `runCommand` does not inject streams). Callers can pass in-memory
 * streams to capture stdout/stderr or feed stdin without subprocess spawns.
 */
export async function runCli(argv: string[], io: IO = {}): Promise<number> {
  const previousExitCode = process.exitCode;
  process.exitCode = EXIT.OK;
  const streams = resolveIo(io);

  // Handle root-level meta-flags ourselves: citty's `runMain` intercepts these
  // before delegating to `runCommand`, so we replicate that behavior here.
  // Only honor `--version`/`-v` in the leading position so a subcommand can
  // still own the flag — e.g., `papia lint --version` is routed to `lint`.
  if (argv[0] === "--version" || argv[0] === "-v") {
    streams.stdout.write(`${pkg.version}\n`);
    const code = EXIT.OK;
    process.exitCode = previousExitCode;
    return code;
  }

  try {
    await runCommand(buildMain(streams), { rawArgs: argv });
  } catch (err) {
    process.exitCode = EXIT.ERROR;
    const message = err instanceof Error ? err.message : String(err);
    streams.stderr.write(`papia: ${message}\n`);
  }
  const code =
    typeof process.exitCode === "number" ? process.exitCode : EXIT.OK;
  process.exitCode = previousExitCode;
  return code;
}
