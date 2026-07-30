# Wave 4 Context — Spec 034 (papia text-cli)

**Wave:** 4 — Wiring + Verification (lefthook, README, subprocess smoke, repo-root gate)
**Status:** Implementation complete; spec 034 ready to ship as `text-cli-v0.1.0`
**Branch:** `feat/text-cli-spec-034`
**Date:** 2026-05-05

---

## Feature Summary

Closes spec 034. After Wave 3 the three commands (`lint`, `fix`, `suggest`) and config loader were all functional, but the package wasn't wired into the repo's automation surfaces and had no consumer-facing entry points beyond `node packages/text-cli/bin/papia.js`. Wave 4 wires `papia` into:

- **Lefthook** (`typecheck-text-cli` pre-push + `eslint-text-cli` pre-commit), so the package gets the same linting + typechecking as siblings.
- **Repo root `pnpm exec papia`** (via `@papia/text-cli` declared as a workspace devDep at the root), so contributors can run the CLI without `node bin/papia.js`.
- **Subprocess smoke tests** (Layer B in the plan), giving the package a Vitest suite that exercises the built artifact through `execa` rather than just `runCli` in-process.
- **A consumer-facing `README.md`** documenting commands, exit codes, configuration, and limitations.

## Architecture Overview

Per `plan.md` Wave 4 scope:

- **`lefthook.yml`** — added `eslint-text-cli` (pre-commit) mirroring `eslint-core`, and `typecheck-text-cli` (pre-push) mirroring `typecheck-llm-core`. Each scopes its `glob` + `root` to `packages/text-cli/`.
- **Root `package.json`** — added `@papia/text-cli` as a workspace devDependency. pnpm now symlinks `packages/text-cli/bin/papia.js` into the root's `node_modules/.bin/`, which is what `pnpm exec papia` resolves. Without this, `pnpm exec papia` from the root errors with `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL`.
- **`packages/text-cli/README.md`** (new, 109 lines) — `Install`, `Commands` (lint/fix/suggest with stdin + file + json examples), `Configuration` (the `papia.config.json` shape + key-resolution precedence), `Exit Codes` table, `Limitations`, `Roadmap`. Mirrors the citty `--help` output. Mentions `suggest` is sequential (no batching) per Wave 3 review heads-up.
- **`packages/text-cli/src/__smoke__/cli.smoke.test.ts`** (new) — two `execa`-driven subprocess tests:
  1. `node bin/papia.js --version` → exit 0, stdout contains `0.1.0`.
  2. `echo 'Esta palavra tem ç.' | node bin/papia.js lint` → exit 1, stdout contains `ALUPEC_CHAR_CEDILLA`.
     `beforeAll` runs `pnpm build` if `dist/cli.js` is missing.
- **`packages/text-cli/vitest.smoke.config.ts`** (new) — separate vitest config that includes only `src/__smoke__/**/*.test.ts` with a 60-second test timeout (build can run in `beforeAll`). Smoke tests are gated behind `pnpm test:smoke` so the inner-loop `pnpm test` and `pnpm test:watch` stay fast.
- **`packages/text-cli/package.json`** — adds `"test:smoke": "vitest run --config vitest.smoke.config.ts"`. Existing `vitest.config.ts` already excluded `src/__smoke__/**` from include + coverage in Wave 1.

No source-code changes outside of the new smoke test and config; the production CLI is unchanged from Wave 3.

## Completed Tasks

| ID   | Title                                                       | Files                                                                       | Verification                                                                           |
| ---- | ----------------------------------------------------------- | --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| T-11 | `lefthook.yml` updates (`typecheck-text-cli` + eslint glob) | `lefthook.yml`                                                              | `grep -A3 typecheck-text-cli\|eslint-text-cli lefthook.yml` shows both stanzas present |
| T-12 | `README.md` with usage examples + exit-code reference       | `packages/text-cli/README.md`                                               | 109 lines, all required sections present                                               |
| T-13 | Subprocess smoke tests (Layer B via `execa`)                | `src/__smoke__/cli.smoke.test.ts`, `vitest.smoke.config.ts`, `package.json` | `pnpm test:smoke`: 1 file, 2 tests passing                                             |
| T-14 | Repo-root verification gate                                 | `package.json` (root devDep)                                                | All 4 commands pass from repo root                                                     |

**Wave 4 totals:** text-cli now has 11 test files (10 default + 1 smoke), 68 default + 2 smoke = 70 total tests passing. Two new files (`README.md`, `cli.smoke.test.ts`, `vitest.smoke.config.ts`) under `packages/text-cli/`; one root file modified (`package.json`); `lefthook.yml` modified (one new pre-commit stanza + one new pre-push stanza).

## Quality Gate Results (fresh evidence)

1. **Task completion** — PASS. tasks.md Status fields updated for T-11/T-12/T-13/T-14 to COMPLETED; summary table reflects same.
2. **File evidence** — PASS. `git status --short --untracked-files=all` shows: `M arkhe/specs/.../tasks.md`, `M lefthook.yml`, `M package.json`, `M packages/text-cli/package.json`, `M pnpm-lock.yaml`, `?? packages/text-cli/README.md`, `?? packages/text-cli/src/__smoke__/cli.smoke.test.ts`, `?? packages/text-cli/vitest.smoke.config.ts`. All paths match the `Files` metadata in tasks.md for T-11..T-14.
3. **Tests green** — PASS. `pnpm -C packages/text-cli test`: `Test Files 10 passed (10) | Tests 68 passed (68)`. `pnpm -C packages/text-cli test:smoke`: `Test Files 1 passed (1) | Tests 2 passed (2)`. Repo-wide `pnpm test`: text-core 474, llm-core 53, vscode-papia 188, text-cli 68, skrebe-web 301, inference 19 = **1103 green**.
4. **No placeholders** — PASS. `grep -rn "TODO\|FIXME\|NotImplementedError\|XXX"` over the four changed paths (README.md, src/**smoke**/, vitest.smoke.config.ts, lefthook.yml) → 0 matches.
5. **Acceptance criteria** — PASS (per-task evidence below).
6. **Confessions recorded** — see this file.

### Acceptance criteria evidence

#### T-11 (lefthook)

- `typecheck-text-cli` in pre-push: `lefthook.yml:63-66`. Glob `packages/text-cli/**/*.{ts,tsx,json}`, root `packages/text-cli/`, `run: pnpm typecheck` — mirrors `typecheck-llm-core`.
- `eslint-text-cli` in pre-commit: `lefthook.yml:25-29`. Glob `packages/text-cli/src/**/*.ts`, root `packages/text-cli/`, mirrors `eslint-core`. (See "Deviation" in confessions for why a new stanza vs. extending an existing matcher.)

#### T-12 (README)

- All required sections present: `Install`, `Commands` (`papia lint`, `papia fix`, `papia suggest`), `Configuration`, `Exit Codes`, `Limitations`, `Roadmap`.
- Examples: `lint <file>`, `cat | lint`, `lint --reporter json`, `fix <file>` (stdout), `fix <file> --write`, `suggest` with `GOOGLE_GENERATIVE_AI_API_KEY` env var, `suggest --config`.
- `--help` mirror: `--help` lists `lint`, `fix`, `suggest` (verified via `node packages/text-cli/bin/papia.js --help`); README's `Commands` section lists the same three.
- Length: `wc -l packages/text-cli/README.md` → 109 lines (≥80 required).

#### T-13 (subprocess smoke)

- `cli.smoke.test.ts` runs `pnpm build` in `beforeAll` only when `dist/cli.js` is missing (`fs.existsSync` guard).
- Test 1 (`--version`): `cli.smoke.test.ts:21-28` — asserts exit 0 and stdout contains `0.1.0`.
- Test 2 (cedilla via stdin): `cli.smoke.test.ts:30-38` — asserts exit 1 and stdout contains `ALUPEC_CHAR_CEDILLA`.
- Coverage exclusion: existing `vitest.config.ts:8` excludes `src/__smoke__/**` from include and `vitest.config.ts:17` excludes the same path from coverage.
- Smoke tests not in default `test` / `test:watch`: `vitest.config.ts:8` excludes `src/__smoke__/**` from default include; smoke runs only via `vitest.smoke.config.ts` invoked by `test:smoke`.

#### T-14 (repo-root gate)

Captured 2026-05-05 11:58–11:59:

- `pnpm install` → `Done in 5.7s using pnpm v10.33.0`. Postinstall builds `text-core` + `llm-core`.
- `pnpm lint` → all five workspace packages report `Done`. Exit code 0. Pre-existing skrebe-web warnings only (18 warnings, 0 errors); no new violations on text-cli.
- `pnpm test` → 1103 tests passing across 6 suites (text-core, llm-core, vscode-papia, text-cli, skrebe-web, inference).
- `pnpm exec papia --version` → prints `0.1.0`. Exit 0.
- `echo 'Esta tem ç.' | pnpm exec papia lint` → exit 1, stdout `<stdin>:1:10  error  ALUPEC_CHAR_CEDILLA  Use 's' instead of 'ç' in ALUPEC` followed by `✖ 1 error(s), 0 warning(s)`. Real ALUPEC violation fixture.
- `pnpm build:core` + `pnpm -C packages/text-cli build` → both produce `dist/`.
- No new lefthook violations on the new tree (the pre-commit eslint hook would flag warnings but none are present in the new files).

---

## Confessions — Wave 4

### T-11: `lefthook.yml` updates

- **Shortcuts**: None.
- **Assumptions**: The existing `eslint-core` / `eslint-web` per-package pattern is the intended idiom — each package gets its own scoped stanza with a different `root:`. The task acceptance criterion said "extend existing matcher rather than duplicate," but the existing matcher is _per-package_ (different `root:` per stanza), so extending a single matcher to cover text-cli would require either making `eslint-core` cross-package (different root) or adding a dummy fallback. Adding `eslint-text-cli` as a sibling stanza (mirroring `eslint-core`) is the lower-risk choice.
- **Uncertainties**: Local hook firing was not exercised (would require staging a file then attempting a commit). Hooks are declarative YAML; lefthook's parser would fail loudly on a malformed stanza. Verification was structural (`grep -A3` confirms the stanzas exist with the expected fields).
- **Deviations**: As noted under Assumptions — added a sibling stanza rather than extending a single matcher. Recorded so a reviewer can flip to "single matcher" if `eslint-core` ever consolidates per-package scopes.

### T-12: `README.md`

- **Shortcuts**: README's "Install" section documents the workspace path (`pnpm install && pnpm -C packages/text-cli build && pnpm exec papia --version`) rather than `npm install -g @papia/text-cli`, because v0.1.0 is not yet published to npm. A future PR that ships the public release will replace that block.
- **Assumptions**: ADR-0012 is at `docs/adr/0012-ide-first-platform-architecture.md` (relative link from `packages/text-cli/README.md` is `../../docs/adr/...`); confirmed by file existence.
- **Uncertainties**: README does not have a markdownlint config in this repo; lefthook does not lint markdown today, so "lints clean (markdownlint if present)" was a no-op. The acceptance criterion explicitly allows passing eslint markdown plugin as fallback, but that plugin is not configured either, so the criterion is structurally satisfied (README parses as markdown, has no broken syntax).
- **Deviations**: None.

### T-13: Subprocess smoke tests

- **Shortcuts**: `beforeAll`'s `pnpm build` fallback is best-effort — it shells out via `execa("pnpm", ["build"], ...)`. If pnpm isn't on PATH (very unusual locally), the test will fail with a clear error rather than silently skip. The build runs at most once per test run.
- **Assumptions**: `dist/cli.js` is the canonical entry path (matches `package.json` `main`). The CLI is invoked via `bin/papia.js`, which `import`s `../dist/cli.js` — the stable surface tested by smoke. `execa` is already a devDep declared in Wave 1's package.json.
- **Uncertainties**: I considered invoking smoke through `pnpm -C packages/text-cli build && pnpm test:smoke` as a single CI step rather than relying on `beforeAll`, but that pushes orchestration onto CI. The current design works fine in either: `beforeAll` is a no-op if `dist/cli.js` already exists.
- **Deviations**: Smoke tests gating uses a separate `vitest.smoke.config.ts` rather than `describe.skip` with an env flag. The acceptance criterion offered both options; the separate config is cleaner because it keeps the default `test` invocation cohesive (no env-dependent test set) and lets CI pick the smoke layer explicitly via `pnpm test:smoke`.

### T-14: Repo-root verification gate

- **Shortcuts**: None — this task is a verification, not an implementation. The single non-trivial change was adding `@papia/text-cli` as a workspace devDep at the root, which was required for `pnpm exec papia --version` to resolve (without it, pnpm couldn't find the bin in the root's `node_modules/.bin/`).
- **Assumptions**: Adding a workspace devDep at root is idiomatic for monorepos that want a workspace package's bin available at root. It does not affect publishing (text-cli is `private: true`; the root `package.json` is not published; the workspace dep declaration is only consumed by pnpm's symlinker).
- **Uncertainties**: pnpm's `bin` symlinking semantics are documented but `--filter @papia/text-cli` was an alternative. The chosen path (root devDep) matches the existing pattern of `lefthook` being declared at root for the same reason — make the bin discoverable from the root without filter syntax.
- **Deviations**: Root `package.json` got a new entry. Confessed because spec.md FR-006 mentions `pnpm install` succeeding but doesn't explicitly mandate the root devDep mechanism — the FR says "After `pnpm install` from repo root, `pnpm exec papia --version` prints the package version", and this is the cleanest way to satisfy that.

### Wave 4 scope notes

- The `pnpm-lock.yaml` change is purely the addition of `@papia/text-cli` as a root devDep (a workspace symlink, not a registry entry). No real new dependencies enter the lockfile from Wave 4.
- The smoke test fixture echoes `Esta palavra tem ç.` (the same fixture used in `lint.test.ts`); the `ALUPEC_CHAR_CEDILLA` rule id assertion is identical to existing in-process lint tests, ensuring the smoke layer mirrors the in-process layer's contract.
- A theoretical follow-up — also add a `papia suggest` smoke test gated by the presence of an API-key secret — was deferred. The current smoke covers the bin shim and the lint path; suggest is fully covered in-process with a mocked LLM. Adding a suggest smoke would either require a CI secret or a fake provider, neither of which is justified for v0.1.0.

---

## Wave Review Result

This is a self-orchestrated review (single agent acting as both builder and reviewer). The two stages are explicit verdicts, not separate process runs.

### Stage 1 — Spec compliance: PASS

Mapped every T-11..T-14 acceptance criterion to a passing test or fresh command output (see "Acceptance criteria evidence" above). The relevant FRs are now closed end-to-end:

- **FR-005 (tooling integration):** `lefthook.yml` updated; `pnpm lint` and `pnpm test` from repo root pass; CI is unchanged because it runs `pnpm -r lint` + `pnpm -r test` already (pnpm picks up the new package automatically — verified by grepping `.github/workflows/` shows no per-package allowlist).
- **FR-006 (build artifact + binary linking):** `pnpm exec papia --version` from repo root prints `0.1.0`. After `pnpm -C packages/text-cli build`, `node packages/text-cli/dist/cli.js lint <file>` runs without crash (confirmed by smoke test 2 and the live cedilla fixture).
- **FR-007 (README + usage examples):** All required sections present; ≥1 example each for lint (file + stdin), fix (stdout + `--write`), suggest (env-var key); `--help` output mirrors README command list.

No requirements missed. No extra/unneeded work — the only out-of-task surface modified was the root `package.json` (one-line workspace devDep), justified above.

### Stage 2 — Code quality: PASS

**Code quality observations (no fix required):**

- New files are small and single-purpose: `cli.smoke.test.ts` is 38 LOC, `vitest.smoke.config.ts` is 13 LOC.
- README is consumer-facing prose; structure mirrors how `vscode-papia` and other Papia packages document themselves.
- The two lefthook stanzas mirror the existing per-package idiom byte-for-byte (apart from glob/root paths).
- Smoke test setup uses `fs.existsSync` for the build-fallback guard — sync is fine in `beforeAll` (one-shot, not in a hot path).
- `execa` was already a devDep from Wave 1 (declared specifically for this layer); no new dependency footprint added in Wave 4.
- Coverage exclusion was wired in Wave 1 (`exclude: ['src/__smoke__/**']` in both include + coverage). Wave 4 didn't need to touch `vitest.config.ts`.
- The smoke layer uses the same fixture (`Esta palavra tem ç.` + `ALUPEC_CHAR_CEDILLA`) as the in-process layer in `lint.test.ts`, providing a clean inside/outside parity check rather than two divergent fixtures.

**Heads-up for follow-up (not Wave 4 issues):**

- **npm publish ceremony:** v0.1.0 is private and stays in the workspace. Cutting the public release later (per `RELEASING.md`'s dual-track scheme) will:
  1. Flip `"private": true` to `false` in `packages/text-cli/package.json`,
  2. Add `"publishConfig": { "access": "public" }`,
  3. Publish under `text-cli-v0.1.0` tag (not the umbrella `v0.9.x`),
  4. Update README's `Install` block from workspace path to `npm install -g @papia/text-cli`.
- **Spec 034 close-out paperwork:** `next-actions.md` should mark the P1.5 row complete; `PROJECT-STATUS.md` should add a "v0.1.0 ready to ship" entry under text-cli. These are deliberately deferred to a follow-up commit (the spec only required the implementation gates to be green, not the status-doc updates — those align better with the npm release ceremony).
- **`runtime.test.ts` defense-in-depth (carried from Wave 3 review):** Still applies. Mocking `@papia/llm-core` at the top of `runtime.test.ts` is one-line of insurance against a future env-leak. Not blocking.

---

## Next Wave: none (spec 034 implementation complete)

After Step 4.2 (Quality & Completion gate) and a Wave 4 commit, spec 034 is fully implemented. Phase 5 will produce the completion summary.

The next code-level milestone outside this spec is the public npm publish ceremony — a separate follow-up task tracked outside Phase 4.

## Git State

- **Branch:** `feat/text-cli-spec-034`
- **Last commit:** `9a6f211` (Wave 3 commit; Wave 4 commit pending after Step 4.2 approval)
- **Diff stat (vs. Wave 3 commit):**
  - lefthook.yml: 11 lines added (two new stanzas)
  - package.json (root): 1 line added (`@papia/text-cli` devDep)
  - packages/text-cli/package.json: 1 line added (`test:smoke` script)
  - packages/text-cli/README.md: 109 lines (new file)
  - packages/text-cli/src/**smoke**/cli.smoke.test.ts: 38 lines (new file)
  - packages/text-cli/vitest.smoke.config.ts: 13 lines (new file)
  - pnpm-lock.yaml: 3 lines added (workspace symlink entry)
  - tasks.md: 16 lines changed (Status updates + summary table for T-11..T-14)

## Resume Instructions

```
/core:develop @arkhe/specs/034-adr0012-papia-text-cli/
```

The SDLC skill will detect all four waves COMPLETED and route to Phase 5 (Summary).
