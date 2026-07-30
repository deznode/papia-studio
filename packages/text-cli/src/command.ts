import { defineCommand } from "citty";
import pkg from "../package.json" with { type: "json" };
import { fixCommand } from "./commands/fix.js";
import { lintCommand } from "./commands/lint.js";
import { suggestCommand } from "./commands/suggest.js";
import { resolveIo, type ResolvedIO } from "./io.js";

export function buildMain(io: ResolvedIO = resolveIo({})) {
  return defineCommand({
    meta: {
      name: "papia",
      version: pkg.version,
      description:
        "Papia Studio CLI for ALUPEC linting, fixing, and AI suggestions.",
    },
    subCommands: {
      lint: lintCommand(io),
      fix: fixCommand(io),
      suggest: suggestCommand(io),
    },
  });
}

export const main = buildMain();
