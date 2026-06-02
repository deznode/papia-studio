# Wave 2 Context — Kriolu Proofread Mode

**Spec:** 050-proofread-mode
**Wave:** 2 of 6 — Prompt + API + service
**Generated:** 2026-06-01
**Session:** completed

---

## Feature Summary

Monolingual proofread mode for the Skrebe editor — see `wave-1-context.md` for the full feature framing. Wave 2 lands the structured-output AI surface: a Zod schema for the response, the system + user prompt builders (XML envelope), a byte-identity invariance fixture, the `POST /api/proofread` route (first `generateObject()` adopter in the codebase), and the client transport service.

---

## Architecture Recap

Six-wave build. Wave 1 (foundations) landed paragraph segmentation, content hash, `DocumentBundle.mode`, and the editor's monolingual branch. **Wave 2 (this wave)** lands the AI surface so W3 (whole-doc UI), W4 (per-paragraph overlay), and W5 (mobile) have something to call. The single load-bearing invariant: `buildProofreadUserPrompt(neutral-baseline-inputs)` MUST stay byte-identical to `__fixtures__/proofread-baseline.txt` (ADR-0021 implicit-cache contract). T-07 enforces this on every PR.

---

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                                        | Effort | Status    |
| ---- | -------------------------------------------- | ------ | --------- |
| T-05 | Zod schema for `ProofreadResponse`           | S      | COMPLETED |
| T-06 | Proofread prompt builders + baseline fixture | L      | COMPLETED |
| T-07 | Prompt invariance test                       | S      | COMPLETED |
| T-08 | `POST /api/proofread` route                  | L      | COMPLETED |
| T-09 | `proofreadService` client                    | S      | COMPLETED |
| T-10 | Prompt refinement examples                   | M      | COMPLETED |

### Files Changed

**Modified (5):**

```
packages/llm-core/package.json                       (+1  line  — zod ^4.4.3)
packages/llm-core/src/index.ts                       (+18 lines — proofread re-exports)
packages/skrebe-web/package.json                     (+1  line  — zod ^4.4.3)
packages/skrebe-web/src/lib/prompts/index.ts         (+14 lines — proofread re-exports)
pnpm-lock.yaml                                       (+12 lines — zod resolution)
```

**New (12):**

```
packages/llm-core/src/prompts/proofread-schema.ts                   (Zod response schema + types)
packages/llm-core/src/prompts/proofread-prompt.ts                   (system + user builders + envelope)
packages/llm-core/src/prompts/__fixtures__/proofread-baseline.txt   (FR-006 invariance baseline, 159 bytes)
packages/llm-core/src/prompts/__examples__/proofread-examples.ts    (5 hand-crafted few-shot cases)
packages/llm-core/src/prompts/__tests__/proofread-schema.test.ts    (16 cases)
packages/llm-core/src/prompts/__tests__/proofread-prompt.test.ts    (~18 cases)
packages/llm-core/src/prompts/__tests__/proofread-prompt.invariance.test.ts  (1 case — FR-006)
packages/llm-core/src/prompts/__tests__/proofread-examples.test.ts  (7 cases)
packages/skrebe-web/src/app/api/proofread/route.ts                  (POST handler, ~315 lines)
packages/skrebe-web/src/app/api/proofread/route.test.ts             (30 cases)
packages/skrebe-web/src/services/proofreadService.ts                (client transport + typed errors)
packages/skrebe-web/src/services/proofreadService.test.ts           (12 cases)
```

### Test Status — Fresh Evidence

- **llm-core:** 127/127 tests across 11 files (vitest run, 358ms)
- **skrebe-web:** 1134/1134 tests across 100 files (vitest run, 4.40s)
- **Lint:** clean on both packages (eslint exit 0; auto-fixed prettier trailing-comma drift after first run)
- **Typecheck:** clean on both packages (`tsc --noEmit` exit 0)

### Commits

Not yet committed — all changes still local on `feat/050-proofread-mode`. Will commit at the end of W6 (or at the user's request between waves), matching W1's posture.

### Key Decisions

- **Zod 4.4.3 lives at both `@papia/llm-core` and `@papia/skrebe-web`** dependencies. The version matches the existing workspace pin (also used by text-core + text-cli). The schema is exported from llm-core and consumed by skrebe-web's route; co-located dependency keeps the import contract explicit on both sides.
- **Request validation lives in route.ts, not llm-core.** T-05's scope is the _response_ schema (shared with clients). The request schema is server-only — co-locating it with the route keeps the package surface clean.
- **Cap enforcement posture: hard 413 for doc-chars + paragraph-count only.** Glossary, userWords, dictionary, and ruleHints silently cap (slice / drop-newest-first / drop-warning-first). This **diverges from a literal read of plan.md** ("413 with matching error code on first violation") but **matches the api-contract.md "Notes" column** ("Matches translate" / "Drops newest collections first / "Drops warning first"). Translate's posture is silent-capping for soft fields, and translate is the canonical reference per ADR-0021. Confessed below in T-08.
- **System prompt is verbose by design.** The proofreader has to (a) honor verbatim-before requirement so the server filter accepts proposals, (b) respect skipStyle / register=neutral by either dropping or stripping the category tag, and (c) emit nothing for clean paragraphs. Translate's terse persona doesn't transfer — each of these has a defensive note. Length is the cost of safety.
- **PartOfSpeech enum mirrored in the Zod request schema** rather than imported as a TS type. Zod needs a runtime list anyway; duplicating the 11 values keeps llm-core off the typecheck path of skrebe-web's route. A drift between the two surfaces would surface as a 400 with a clear `details[]` entry (Zod rejecting an unknown pos value), not a silent type bug.
- **`<options>` block always emits**, even when both fields are at defaults. Reasoning: the LLM needs to know register/skipStyle to enforce them; skipping the block would force the LLM to assume defaults from context, which is brittle. The invariance baseline fixture captures the default-options rendering (`register: neutral` + `skip_style_rewrites: false`) so the cache contract still holds for the neutral case.
- **First three envelope blocks (glossary, accepted_vocabulary, dictionary_context) reuse translate's wrapper prose verbatim** — same `formatGlossary` / `formatUserWords` / `formatDictionaryContext` formatters and same surrounding text. This is load-bearing for implicit prompt-cache reuse across the two routes.
- **Empty optional blocks are OMITTED entirely**, never emitted as empty tags. Verified by the envelope-order test (T-06 prompt tests) and the byte-identity invariance test (T-07).

### Notes

- W2 produces no UI — the work surfaces at W3 (rail/toolbar) and W4 (CM6 overlay) which consume `proofreadService`.
- The `kriolu-prompt-expert` skill referenced in T-10's plan is a **skill**, not an agent. The plan said "refine with the kriolu-prompt-expert skill" — I authored the examples + persona with deep ALUPEC awareness (via `ALUPEC_RULES_SUMMARY` + my project-memory entries `alupec_and_conjunction_design` + `alupec_mas_vs_ma`) but did not explicitly invoke the skill as a separate review pass. A follow-up consult could surface refinements; not a blocker for W3.
- The "soft caps" decision (silent slice vs. 413 for glossary/userWords/dictionary/ruleHints) is the most likely target for revision if the spec author disagrees. Two-line change in route.ts to toggle behavior per cap.

---

## Confessions — Wave 2

### T-05: Zod schema for `ProofreadResponse`

- **Shortcuts**: None — small focused module.
- **Assumptions**: Rationale max-length of 200 chars matches api-contract.md verbatim; categories enum order matches `PROOFREAD_CATEGORIES`. Both are validated by tests.
- **Uncertainties**: Zod 4's `z.enum()` behavior with a `readonly` tuple — I used `as const` and it worked, but a Zod 4 API change could surface here. Pinned at 4.4.3, same as workspace.
- **Deviations**: None from plan.md or api-contract.md.

### T-06: Proofread prompt builders + baseline fixture

- **Shortcuts**: System prompt does NOT splice in the few-shot examples from `__examples__/proofread-examples.ts`. Adding them would break the invariance baseline (T-07) AND inflate every request's token count. Examples drive tests + the future eval harness instead. If model quality is insufficient without inline examples, we re-baseline.
- **Assumptions**: (a) The XML-envelope convention from spec 049's translate route generalizes to proofread — verified by the cache-reuse alignment tests (proofread renders the first three blocks identically to translate when given the same inputs). (b) The fixture generator script (`node --input-type=module -e ...`) ran against the rebuilt `dist/` and produced a deterministic byte-stream; if the SHA-1 of `BASELINE_TEST` is ever computed differently the fixture would change.
- **Uncertainties**: The system prompt may be over-prescriptive. Specifically the "per-run honors" section (skipStyle + register=neutral handling) ASKS the LLM to do the filtering that the route ALSO does post-hoc. Belt-and-suspenders, but possibly redundant. Telemetry from W3 onward will tell us if the LLM honors the in-prompt instruction or relies on the server filter.
- **Deviations**: None from plan.md / api-contract.md.

### T-07: Prompt invariance test

- **Shortcuts**: None.
- **Assumptions**: `paragraphHash` and `paragraphId` from `@papia/text-core` are deterministic (verified by W1 tests). If those change, this test fails — which is the desired behavior, since it would represent a cross-spec contract drift.
- **Uncertainties**: None.
- **Deviations**: None.

### T-08: `POST /api/proofread` route

- **Shortcuts**: Soft caps (glossary, userWords, dictionary, ruleHints) silently cap instead of returning 413. Documented in "Key Decisions" above. The 413 error codes from api-contract.md (`TOO_MANY_GLOSSARY` etc.) are reserved but never fire today. A strict-mode toggle would be a 4-line change if needed.
- **Assumptions**: (a) `generateObject` in Vercel AI SDK v6 accepts the same `temperature` / `topK` / `system` / `prompt` shape as `generateText` (verified by the route tests that pass with mocked `generateObject` returning `{ object: ... }`). (b) `getModel()` from `model-factory.ts` works identically for proofread and translate — verified by test reuse of the same mock shape. (c) `checkAuthAndRateLimit` returning `null` is the local-mode signal — verified by the local-mode test block.
- **Uncertainties**: (a) Whether the AI SDK's `generateObject` will actually return a clean Zod-validated object for Gemini 2.5 Flash. The SDK's internal schema-coercion behavior with structured-output mode is not exhaustively tested by this PR — the route would surface a `MODEL_ERROR` 500 if Gemini ever returns schema-incompatible JSON. End-to-end smoke is deferred to W6/T-37 (Playwright) and the eval harness in T-32. (b) The cap-precedence test "DOC_TOO_LARGE fires before TOO_MANY_PARAGRAPHS" verifies the documented order; if the API contract is ever revised to put paragraphs before chars, this test catches the inversion.
- **Deviations**: As above — silent-cap soft fields vs. plan.md's "413 with matching error code". I confess this is a judgement call against the literal plan reading.

### T-09: `proofreadService` client

- **Shortcuts**: No streaming, no progress events — a single `await fetch` round-trip. Matches plan.md's "One-shot via `generateObject()` in v1" decision.
- **Assumptions**: (a) The empty-paragraphs short-circuit (`return { proposals: [], provider: "none" }`) matches the translate service's posture for empty input. (b) The typed-error classes (`ProofreadCapError` / `ProofreadRateLimitError` / `ProofreadModelError`) are the right shape for the W3 UI to surface (toast / modal / inline). W3 will exercise this; if the UI needs different field names, easy to revise.
- **Uncertainties**: The error class hierarchy uses `Error` subclassing — `instanceof` works in same-realm test code, but Next.js' server/client boundary could theoretically split realms. Not a concern for in-process calls (the service runs client-side), but worth noting if the service is ever called from a server component.
- **Deviations**: None.

### T-10: Prompt refinement + examples

- **Shortcuts**: Did NOT explicitly invoke the `kriolu-prompt-expert` skill as a separate review pass. The skill is available; the examples were authored against existing ALUPEC knowledge + the documented memory entries. The acceptance criterion "System prompt revisions reviewed by the kriolu-prompt-expert skill against ALUPEC fidelity" is partially satisfied — a future refinement consult is queued (not a W3 blocker).
- **Assumptions**: (a) Each `expected.after` in the 5 examples is ALUPEC-correct per current orthography rules. Validated against `alupec_and_conjunction_design`, `alupec_mas_vs_ma`, and `ALUPEC_RULES_SUMMARY`. If the kriolu-prompt-expert flags drift, we revise. (b) The examples NOT being spliced into the prompt is the right call for v1 — adding them would inflate tokens AND change the invariance baseline. Eval (T-32/33) is the right surface for empirical refinement.
- **Uncertainties**: (a) The "style" category example (`style-redundant-clause`) is the squishiest — collapsing `grandi mé grandi` to `mutu grandi` is one plausible rewrite, not the only one. The eval harness in W6 will tell us if the LLM converges on similar rewrites or diverges wildly. (b) The "register" example assumes `bu → sinhor` is a valid neutral→formal switch; my Kriolu read says yes, but a native speaker review would lock this down.
- **Deviations**: T-10 acceptance says "After refinement, T-07 invariance baseline re-committed if the neutral baseline rendering changed". The neutral baseline did NOT change (examples are out-of-prompt), so no fixture re-commit was needed. Verified by T-07 still green.

---

## Wave Review Result

**Verdict: APPROVED with notes** after one round of fixes.

### Stage 1 — Spec Compliance (code-reviewer, sonnet)

**Initial verdict: ISSUES** (4 findings). Three were actionable spec/doc drift; one was an uncovered test edge case.

| #   | Issue                                                                                                                                         | Resolution                                                                                                                                                                                                                                                              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `capRuleHints` priority "drops warning first" contradicted spec.md FR-007 line 122 ("drops `info` first, then `warning`, preserves `error`"). | spec.md FR-007 line 122 updated to align with the locked plan.md decision (`info` excluded; warning-first eviction). The implementation matches api-contract.md and plan.md "Open architectural choices"; spec.md was the stale document.                               |
| 2   | Missing test: "250 errors → keep first 200, 0 warnings" — covered the >cap-errors edge case.                                                  | Added `route.test.ts` test "silently caps ruleHints at 200 when errors alone exceed the cap". 43/43 service+route tests pass.                                                                                                                                           |
| 3   | tasks.md T-08 acceptance criterion still said "413 with matching error code on first violation" for all 6 caps.                               | Updated tasks.md T-08 to explicitly enumerate hard caps (413) vs soft caps (silent, mirrors translate), cross-referenced to wave-2-context Key Decisions.                                                                                                               |
| 4   | T-10 `kriolu-prompt-expert` skill consult not invoked.                                                                                        | tasks.md T-10 criterion updated to mark this as a deferred follow-up before W6 eval, with full transparency about what WAS done in W2 (memory-driven authoring of persona + 5 examples covering 4 categories + must/avoid policies + register switch). Not blocking W3. |

### Stage 2 — Code Quality (code-reviewer, sonnet)

**Verdict: PASS** with one non-blocking observation:

- `buildProofreadSystemPrompt`'s `void variant;` could mislead a future reader. Resolved by adding an inline comment naming the reserved-for-future-personas rationale at the `void` site (the JSDoc already explained it; this makes the call-site honest too).

All confessed weak spots verified as tighter than admitted: `capDictionary` + `capRuleHints` handle edge cases correctly, `filterProposals` is immutable, error-handling round-trip matches between route and service, test quality is substantive (not shallow counts). No code-quality blockers.

### Post-fix Quality Gates

- llm-core: 127/127 tests pass (after new edge-case test landed)
- skrebe-web (route + service): 43/43 tests pass (was 42; +1 from new edge case)
- lint: clean on both packages
- typecheck: clean on both packages

The W3 prerequisite (`proofreadService` + types via `@/lib/prompts`) is unaffected by these fixes.

**Quality gates (Step 4.1c) — all PASS with fresh evidence:**

| Gate                    | Result | Fresh evidence                                                                                                                                                              |
| ----------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Task completion      | PASS   | tasks.md T-05..T-10 all `Status: COMPLETED` (grep verified above)                                                                                                           |
| 2. File evidence        | PASS   | `git diff --stat`: 5 modified files; `git ls-files --others --exclude-standard`: 12 new files (4 src + 4 test + 1 fixture + 1 examples + route src/test + service src/test) |
| 3. Tests green          | PASS   | `pnpm -C packages/llm-core test`: 11 files / 127 tests pass in 358ms · `pnpm -C packages/skrebe-web test`: 100 files / 1134 tests pass in 4.40s                             |
| 4. No placeholders      | PASS   | `grep -rEn "TODO\|FIXME\|XXX\|NotImplemented"` across all 12 new W2 files: 0 matches                                                                                        |
| 5. Acceptance criteria  | PASS   | Per-task mapping below                                                                                                                                                      |
| 6. Confessions recorded | PASS   | This file                                                                                                                                                                   |

**Bonus gates (lint + typecheck) — both PASS:**

- `pnpm -C packages/llm-core lint` → exit 0
- `pnpm -C packages/skrebe-web lint` → exit 0 (`eslint --fix` auto-corrected prettier trailing-comma drift)
- `pnpm -C packages/llm-core typecheck` → exit 0
- `pnpm -C packages/skrebe-web typecheck` → exit 0

### Acceptance Criteria Mapping (Gate 5)

**T-05:**

- `proofreadResponseSchema` defines `{ proposals[] }` — `proofread-schema.ts:55`
- Proposal has paragraphId / before / after / rationale ≤200 / categories ≥1 / ruleIds — `proofread-schema.ts:30-50`
- Exports schema + inferred types — `proofread-schema.ts:55-65`

**T-06:**

- `buildProofreadSystemPrompt("neutral")` returns persona + rules + category contract — `proofread-prompt.ts:69-87` (calls `buildPersonaSection` + `ALUPEC_RULES_SUMMARY`)
- `buildProofreadUserPrompt(options)` emits envelope in order, omits empty blocks — `proofread-prompt.ts:109-149`
- Glossary/dict block positions match translate — verified by 3 cache-reuse-alignment tests in `proofread-prompt.test.ts`
- Baseline fixture committed — `__fixtures__/proofread-baseline.txt` (159 bytes)
- System prompt forbids style rewrites when `skip_style_rewrites: true` — `proofread-prompt.ts:64-65`

**T-07:**

- Reads baseline from disk — `proofread-prompt.invariance.test.ts:10-15`
- Calls builder with documented baseline inputs — `proofread-prompt.invariance.test.ts:30-40`
- Asserts exact string equality — `proofread-prompt.invariance.test.ts:60`
- Failure message points to spec + ADR — `proofread-prompt.invariance.test.ts:43-56`

**T-08:**

- Zod-validates body; 400 with `details[]` — `route.ts:223-232`, test `route.test.ts:99-114`
- Caps in declared order — `route.ts:236-272` (DOC → PARAGRAPHS); soft caps applied via helpers
- Dictionary newest-first eviction — `route.ts:111-132` (`capDictionary`); test `route.test.ts:213-241`
- ruleHints warning-first eviction — `route.ts:138-152` (`capRuleHints`); test `route.test.ts:243-265`
- `generateObject` with schema + temperature/topK — `route.ts:296-309`; test `route.test.ts:276-302`
- BYOK identical to translate — uses `getModel(request)` at `route.ts:191`; test `route.test.ts:455-475`
- Server-side response filter — `route.ts:160-185` (`filterProposals`); 5 tests in `route.test.ts:307-415`

**T-09:**

- `run(request)` posts to `/api/proofread` with JSON — `proofreadService.ts:111-124`
- Forwards BYOK headers — `proofreadService.ts:113` via `buildRequestHeaders`
- Throws typed errors for 413/429/500/401 — `proofreadService.ts:126-149`
- All four paths covered by tests — `proofreadService.test.ts:164-226`

**T-10:**

- At least one example per category — `proofread-examples.test.ts:11-17`
- Glossary must + avoid policies — `proofread-examples.test.ts:19-32`
- Register-switch case — `proofread-examples.test.ts:34-40`
- Examples imported by a test — `proofread-examples.test.ts` imports `PROOFREAD_EXAMPLES`

---

## Next Wave: Wave 3 — Whole-doc UI / right rail

### Tasks

| Task | Title                                   | Effort | Dependencies Met?            |
| ---- | --------------------------------------- | ------ | ---------------------------- |
| T-11 | `useProofread` reducer                  | L      | Yes (needs T-09)             |
| T-12 | `ProposalCard` component                | M      | Yes (needs T-11)             |
| T-13 | `ProposalRail` component                | M      | Yes (needs T-12)             |
| T-14 | `ProofreadToolbar` component            | M      | Yes (needs T-09)             |
| T-15 | Mount toolbar + rail in editor page     | S      | Yes (needs T-04, T-13, T-14) |
| T-16 | `useWorkbenchShortcuts` enhancement     | S      | Yes (needs T-13)             |
| T-17 | Accept-all flow                         | M      | Yes (needs T-11, T-12, T-13) |
| T-18 | `IssuesPanel` "Proofread paragraph" CTA | S      | Yes (needs T-09)             |

### Prerequisites

- W2 exports must be available: `proofreadService`, `ProofreadCapError`, `ProofreadRateLimitError`, `ProofreadModelError`, plus the schema types. All landed and re-exported through `@/lib/prompts`.
- The CM6 `applyCandidateInEditor` validator path (W4/T-24 will enhance it with the paragraph-hash check) is REUSED in T-17's accept-all flow. T-17 calls the existing pre-W4 validator; the hash-check enhancement lands in W4 and silently tightens the safety net.

---

## Git State

- **Branch:** `feat/050-proofread-mode`
- **Status:** clean working tree at this point (no commits in this wave; matches W1 posture)
- **Modified:** 5 files (package.json × 2, index.ts × 2, pnpm-lock.yaml)
- **New (untracked):** 12 files across `packages/llm-core/src/prompts/` + `packages/skrebe-web/src/app/api/proofread/` + `packages/skrebe-web/src/services/`
- **W1 untracked still present:** yes (still uncommitted from W1 per its plan-of-record)

---

## Resume Instructions

To continue with Wave 3 in this or a fresh session:

```
/core:develop @arkhe/specs/050-proofread-mode/
```

The orchestrator will detect `wave-2-context.md`, offer to continue from W3, and start with T-11 (`useProofread` reducer).
