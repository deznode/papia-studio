import {
  DEFAULT_LINT_POLICY,
  type LintPolicy,
  type PapiaConfig,
} from "@papia/text-core";

/**
 * Shared `--strict-spec` flag definition, spread into the `args` of every
 * command that builds a linter. Keeping one copy is what stops the three
 * commands from drifting on wording, type, or default.
 */
export const STRICT_SPEC_ARG = {
  "strict-spec": {
    type: "boolean",
    description:
      "Opt-in to spec-strict orthography rules (AND_COPULA and AND_NP_NUDGE)",
  },
} as const;

/** The subset of a citty args object `resolveLintPolicy` reads. */
export interface LintPolicyArgs {
  "strict-spec"?: boolean;
}

/**
 * Resolve the linter policy from CLI flags plus `papia.config.json`. The flags
 * are opt-ins, so either source turning one on wins — there is no way to spell
 * "off" that a config file could override.
 *
 * `LintPolicy` exists so each new toggle lands in one type and one resolver;
 * this is that resolver for the CLI. Read only the kebab-case key: citty
 * registers the camelCase spelling as an alias and its args proxy falls back to
 * it, so `args.strictSpec` would be the same value under a second name.
 */
export function resolveLintPolicy(
  args: LintPolicyArgs,
  config: PapiaConfig | null
): LintPolicy {
  return {
    ...DEFAULT_LINT_POLICY,
    strictSpec:
      args["strict-spec"] === true || (config?.alupec?.strictSpec ?? false),
  };
}
