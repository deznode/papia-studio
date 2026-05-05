import { defineCommand } from "citty";
import pkg from "../package.json" with { type: "json" };
import { fixCommand } from "./commands/fix.js";
import { lintCommand } from "./commands/lint.js";
import { resolveIo, type ResolvedIO } from "./io.js";

const notImplemented = (name: string) =>
  defineCommand({
    meta: { name, description: `${name} (not yet implemented)` },
    run() {
      process.stderr.write(`papia ${name}: not implemented\n`);
      process.exitCode = 2;
    },
  });

export function buildMain(io: ResolvedIO = resolveIo({})) {
  return defineCommand({
    meta: {
      name: "papia",
      version: pkg.version,
      description: "Papia Studio CLI for ALUPEC linting, fixing, and AI suggestions.",
    },
    subCommands: {
      lint: lintCommand(io),
      fix: fixCommand(io),
      suggest: notImplemented("suggest"),
    },
  });
}

export const main = buildMain();
