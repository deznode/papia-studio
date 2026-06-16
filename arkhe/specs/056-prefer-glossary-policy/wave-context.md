# Implementation Context — 056-prefer-glossary-policy

**Branch:** `feat/056-prefer-glossary-policy` · **Date:** 2026-06-15
**Mode:** Orchestrator-implemented (no `--subagent`), wave-by-wave with quality gates.

## Completed waves (all 11 tasks → COMPLETED)

| Wave | Tasks      | Result                                                                               |
| ---- | ---------- | ------------------------------------------------------------------------------------ |
| W1   | T-01/02/03 | Policy surface (type, Zod, JSON schema, llm-core type, PolicyChip, preset-bundle-io) |
| W2   | T-04/05    | `checkPreferPolicy` + autofix data; linter dedup suppression                         |
| W3   | T-06/07    | Formatter PREFER section + proofread system-prompt clause                            |
| W4   | T-08/09    | SegmentedPolicy 4th option; GlossaryEntryModal `FIELD_LABELS` relabel                |
| W5   | T-10       | useAnnotations editor-side collision suppression                                     |
| W6   | T-11       | ADR-0028, CLAUDE.md, spec status                                                     |

## Quality gates (fresh evidence, this session)

- **text-core:** `pnpm test:core` → 995 passed (incl. 6 prefer unit + 3 collision + 1 schema)
- **llm-core:** 129 passed (incl. formatter prefer + empty-invariance; RISK-7 + proofread invariance unchanged)
- **skrebe-editor:** 72 passed (incl. 2 new suppression tests)
- **skrebe-web:** 1584 passed (SegmentedPolicy default-arity tests updated to 4)
- **typecheck:** clean · **lint:** clean (1 prettier nit auto-fixed)
- **placeholders:** 0 TODO/FIXME/NotImplementedError in changed src

## Confessions

### T-01..03 (policy surface)

- **Deviation (handled):** the reuse matrix listed 6 policy-surface sites; typecheck surfaced a **7th** — `GlossaryPanel.tsx` `POLICY_STYLES` (a `Record<GlossaryPolicy,…>`). Added `prefer` (blue `--primary` tint). No other exhaustive maps remain (grepped `Record<GlossaryPolicy|Policy>`).
- **Assumption:** keeping glossary `version: "1.0"` while widening the enum means a `prefer`-bearing file is rejected by pre-056 readers — accepted as graceful degradation per ADR-0028 (Fork 1 = Option B). Not exercised against an actual old reader.

### T-04/05 (linter + autofix + collision)

- **Assumption (verified by code-trace, not e2e):** autofix works for `prefer` via the existing `diagnostic.ts:74-90` → `applyFix` chain because `data.found`+`data.expected` are set. The unit test asserts the annotation data; I did **not** run an end-to-end `papia fix` on a prefer entry.
- **Scope note:** `linter.lint` only folds GlossaryCheck when `source` is provided. CLI always passes source, so `prefer` fires there; the editor uses `pipeline.run` directly (covered by T-10). Target-only `linter.lint` callers (spec-029) won't see prefer — unchanged, out of scope.
- **Known carried bug (intentional):** `must`/`should`/`avoid` branches still use JS `\b`; only the new `prefer` branch uses `unicodeWord`. Out of scope per spec.

### T-06/07 (prompt)

- **Decision:** the translate **system** prompt does not enumerate policies (persona relies on the formatter's self-describing labels), so only the `PREFER` formatter label was needed there; the explicit policy clause exists only in the proofread system prompt, which I extended. The system-prompt edit is a documented cache-bust (ADR-0021 protects the user-prompt envelope, which stays byte-identical for empty `prefer`).

### T-09 (modal)

- **Uncertainty / gap:** the modal was verified via unit tests + typecheck + lint only — **not visually in-browser**. The `FIELD_LABELS` relabel, mono font, `--primary` segment tint, and info-banner copy match the handoff spec by construction but were not screenshot-verified. → candidate for the gate's VERIFY UI step.

### T-10 (editor collision)

- **Assumption:** containment overlap (`alupec.start >= prefer.start && alupec.end <= prefer.end`) is sufficient because colliding tokens (`y`/`i`/`e`) are single-char exact matches. Partial-overlap cases are not handled (none expected).

## Not done (deliberately deferred)

- Two-stage independent subagent review (recommended Tier-2) — folded into self-review; offered at the completion gate.
- Live LLM eval (`pnpm eval` / `eval:proofread`) — not run; no prompt-output regression expected (empty-prefer invariance holds).
- Playwright UI smoke of the prefer modal — offered at the gate.
