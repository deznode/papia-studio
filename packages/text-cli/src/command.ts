import { defineCommand } from "citty";
import pkg from "../package.json" with { type: "json" };

const notImplemented = (name: string) =>
  defineCommand({
    meta: { name, description: `${name} (not yet implemented)` },
    run() {
      process.stderr.write(`papia ${name}: not implemented\n`);
      process.exitCode = 2;
    },
  });

export const main = defineCommand({
  meta: {
    name: "papia",
    version: pkg.version,
    description: "Papia Studio CLI for ALUPEC linting, fixing, and AI suggestions.",
  },
  subCommands: {
    lint: notImplemented("lint"),
    fix: notImplemented("fix"),
    suggest: notImplemented("suggest"),
  },
});
