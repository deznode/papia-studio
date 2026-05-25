"""
Rule-namespace partition shared by audit scripts.

The reserved partition is defined in
`pipeline-app/lib/cli-jobs/kriolu-contextual.ts` (`CANONICAL_PREFIXES`) and the
ADR-0009 same-commit invariant. The LLM contextual layer emits findings under
the contextual namespace; papia (the linter) emits findings under its own.

Keep both lists in sync with the TS source when prefixes are added or renamed.
"""

from __future__ import annotations

# Contextual (LLM) findings — synthesized from kriolu-contextual.ts.
CONTEXTUAL_PREFIXES: tuple[str, ...] = ("TMA_", "KA_", "DIALECT_", "STYLE_")

# Papia (mechanical lint) findings — synthesized from upstream rule IDs.
PAPIA_PREFIXES: tuple[str, ...] = ("CALQUE_", "DIGRAPH_", "FUNC_", "ALUPEC_CHAR_")


def is_papia_rule(rule_id: str) -> bool:
    return rule_id.startswith(PAPIA_PREFIXES)


def is_contextual_rule(rule_id: str) -> bool:
    return rule_id.startswith(CONTEXTUAL_PREFIXES)
