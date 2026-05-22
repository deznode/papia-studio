# ADR-0018: Sunset `@papia/cspell-kea` npm publication; keep source as internal build artifact

**Date:** 2026-05-22
**Status:** Accepted (2026-05-22)
**Deciders:** Joaquim Costa
**Related ADRs:** [ADR-0016](0016-bundle-kriolu-dictionary-via-cspell-extension-api.md) (Bundle Kriolu dictionary via cSpell extension API — this ADR reverses ADR-0016's §"Alternatives Considered" #3 rejection)
**Affected packages:** `packages/cspell-kea`, `packages/vscode-papia`

---

## Context

`@papia/cspell-kea` is a CSpell-format Kriolu dictionary (3267 ALUPEC entries — `kea.txt` + `cspell-ext.json`), generated from `@papia/text-core`'s `alupec-wordlist.json`. It was first published to npm on 2026-05-13. Current version `2.0.2`; three releases total, all within an 8-day window.

The package was created under a **mistaken architectural assumption**: that publishing to npm was the only path for a Kriolu dictionary to integrate with the `streetsidesoftware.code-spell-checker` VS Code extension. The intended user flow was: `vscode-papia` setup command → `npm install @papia/cspell-kea` in the user's workspace → patch `.cspell.json` with `"import": ["@papia/cspell-kea/cspell-ext.json"]` → cSpell resolves the import through local Node module resolution and loads the dictionary.

[ADR-0016](0016-bundle-kriolu-dictionary-via-cspell-extension-api.md) (Accepted 2026-05-21) corrected the architectural assumption. The cSpell extension exposes a public `registerConfig(absolutePath: string)` API used by ~50 official companion language extensions. `vscode-papia@0.3.2` now bundles `kea.txt` directly into the .vsix and registers it via `registerConfig()` at activation. The npm package is no longer load-bearing for the VS Code path.

ADR-0016 §"Alternatives Considered" #3 explicitly considered and rejected _"Deprecate `@papia/cspell-kea` entirely; ship the dictionary only via `vscode-papia`."_ The rejection rationale invoked _"CLI / CI / non-VS Code consumers (teams running `cspell` in GitHub Actions, JetBrains cSpell users, terminal-first workflows). The npm package and the extension serve different surfaces; both should exist."_ Reviewing that rejection with one additional day of perspective:

1. **The "CLI/CI consumer" audience was retrofitted, not the design intent.** The package was built to solve VS Code integration. The audience cited in ADR-0016 §Alt#3 was a substitute justification invented after the original purpose was resolved by `registerConfig()`. No requirement, spec, or prior discussion identified that audience as the design target.

2. **No such audience is observed.** This monorepo contains no `.cspell.json` — the author does not dogfood the package. No CI workflow in the repository runs `cspell`. The package is 8 days old with no observed external installs, issues, or PRs. The "JetBrains cSpell users, Sublime/Neovim cspell setups" personas exist somewhere on Earth but have not materialized.

3. **`@papia/text-cli` dominates the ALUPEC-validation use case ADR-0016 actually had in mind.** For anyone wanting Kriolu rule enforcement in CI or a terminal, `@papia/text-cli` (already published, currently v0.2.0) ships a self-contained `papia` binary with `lint`, `fix`, and `suggest` commands — a complete ALUPEC rule engine (digraphs, forbidden chars, conjunction rules, `mas`/`ma` false-friend, `nau` crossover, etc.). The retrofitted "CLI/CI consumer" rationale in ADR-0016 §Alt#3 was implicitly about catching Kriolu errors in CI; `papia lint` is a strictly stronger answer for that goal because it runs orthography rules, not just wordlist membership.

   The narrower "I run cspell in CI and just want valid Kriolu words to stop being flagged" use case is _not_ dominated by `text-cli` — `text-cli` has a runtime dependency on `@google/generative-ai` (used by `papia suggest`) and is not a drop-in cspell substitute for an offline, no-API-key spell-check pipeline. For that specific narrow user, `@papia/cspell-kea` does serve a purpose `text-cli` cannot. No such user is observed (see #2 above); this ADR accepts the trade-off and discusses revival conditions below.

4. **Strategic direction: cSpell is value-add, not substrate.** The persisted [`vscode_papia_cspell_optional_principle`](../../`) memory captures an intended next move on `vscode-papia`: soften the `extensionDependencies: ["streetsidesoftware.code-spell-checker"]` hard-block that ADR-0016 introduced (anticipated landing as `vscode-papia@0.4.1`). No spec exists for that work yet, so the framing here is direction-of-travel rather than committed in-flight work. The direction is what matters for this ADR: if cSpell is becoming a value-add path in vscode-papia rather than a required substrate, continuing to publish a public artifact whose entire reason to exist is membership in the cSpell ecosystem is at minimum a misaligned signal. The strength of this argument depends on whether the principled direction holds — if a future decision restores cSpell-as-substrate, this argument weakens proportionally.

The `packages/cspell-kea/` source directory still has a continuing job inside the repo: `vscode-papia`'s `scripts/bundle-cspell-kea.mjs` reads `kea.txt` at build time and copies it into the .vsix. Only the **npm publication channel** is in question, not the source artifact.

---

## Decision

Stop publishing `@papia/cspell-kea` to npm. Keep `packages/cspell-kea/` as an internal build artifact consumed by `vscode-papia`'s `prebuild` step. Leave the `2.0.2` tarball untouched on the npm registry — no deprecation, no unpublish.

Concrete actions:

1. **Delete `.github/workflows/release-cspell-kea.yml`** — the dedicated tag-triggered release workflow.
2. **Update `packages/cspell-kea/package.json`** — flip `"private": true`. Belt-and-suspenders against accidental publish via `pnpm publish -r` or similar workspace-wide commands. The published `2.0.2` tarball on npm is unaffected; `private: true` only blocks future `npm publish` invocations from this directory.
3. **Rewrite `packages/cspell-kea/README.md`** to a short "internal artifact" note. Point readers landing from the npm page at `@papia/text-cli` for CI ALUPEC validation and `vscode-papia` for the editor experience. Make clear no further versions will be published.
4. **Add a final CHANGELOG entry** to `packages/cspell-kea/CHANGELOG.md` under `[Unreleased]` recording the sunset decision and linking this ADR, so the historical record on disk matches the registry state.

No changes to `vscode-papia`'s build pipeline: `scripts/bundle-cspell-kea.mjs` keeps reading `packages/cspell-kea/kea.txt`. No changes to `packages/text-core`'s `build:cspell-dict` script: it keeps regenerating `kea.txt` on wordlist updates. Both continue to serve the .vsix bundling path established by ADR-0016.

**Revival trigger.** If a single concrete external issue, PR, or message identifies a real CSpell-CLI user of `@papia/cspell-kea`, the publication channel can be revived by reinstating the workflow + skill and flipping `private: false`. No npm-side cleanup required — the 2.0.x tarballs remain installable throughout.

---

## Alternatives Considered

1. **Status quo: keep publishing on the current cadence (ADR-0016 §Alt#3's choice).** Rejected. Pays ongoing maintenance cost (a release workflow, a release skill, a separate CHANGELOG, drift surface between bundled and published `kea.txt`) for an audience that hasn't materialized in the 8-day post-publish window and whose use case is strictly dominated by `@papia/text-cli`. The strongest counter-argument — _"8 days is too short to conclude no audience exists"_ — is real but undermined by the fact that the package was created from a misunderstanding rather than a user need; we are not undervaluing an audience the package was designed to serve, we are continuing to serve an audience the package was _retrofitted_ to justify.

2. **`npm deprecate @papia/cspell-kea "..."`.** Rejected. The deprecation string is shown on every install of an existing pinned 2.0.x version, not just on attempts to install latest. With zero known users, the deprecation noise reaches no one _and_ shames any (hypothetical) good-faith adopter of 2.0.2 who has the package working in their .cspell.json. Silent stop-publishing is gentler and equally reversible. If concrete misuse emerges later, deprecation remains available.

3. **`npm unpublish @papia/cspell-kea@2.0.x`.** Rejected. Even though the 72-hour unpublish window is still open for 2.0.2 (published 2026-05-15, well outside the 72h window as of 2026-05-22 — so this option is already moot in practice), pulling an artifact out from under any user who installed it is a strictly worse user-experience contract than leaving it installable. Documented above only to note it was considered and is closed.

4. **Fully remove `packages/cspell-kea/`.** Rejected. The directory has a continuing job as the vscode-papia build input. Removing it forces moving `kea.txt` generation into `vscode-papia`'s prebuild — a refactor that achieves no user-visible improvement and adds a `vscode-papia → text-core` build coupling that the current `text-core → cspell-kea → vscode-papia` flow keeps clean. Deferred indefinitely; reconsidered only if a second consumer of `packages/cspell-kea/` (beyond vscode-papia's bundle step) fails to materialize and the indirection becomes pure overhead.

5. **Keep publishing but freeze versions until a real user appears.** Rejected as a half-measure. If the package is in maintenance freeze, the release workflow + skill + CHANGELOG cadence are dead weight. If a real user appears, we can revive the channel at that time. There is no middle state worth maintaining.

---

## Consequences

### Positive

- **One less release pipeline to maintain.** `release-cspell-kea.yml` + the `release-cspell-kea` skill collapse. The release ceremony for wordlist updates becomes single-channel: a new `kea.txt` ships when the next `vscode-papia` is cut.
- **Drift surface eliminated.** With only one published `kea.txt` (inside the .vsix), there is no risk of the npm-published `kea.txt` diverging from the bundled one across releases.
- **Strategic posture aligned with spec 046.** The cSpell ecosystem becomes a value-add path (vscode-papia bundles a dictionary; CSpell users who want it get it transitively) rather than a first-class distribution target.
- **`@papia/text-cli` is now the canonical "CI Kriolu validation" answer.** Removing the cspell-kea decoy clarifies the public story.

### Negative

- **Closes a potential discoverability channel.** Users searching the npm registry or CSpell language-companion directories for "kriolu" / "kabuverdianu" / "kea" will no longer find a freshly-versioned package; they will find a frozen 2.0.2 with a README pointing them elsewhere. For users who would have arrived through that path, the redirect adds one click. Acceptable because no such users are observed and `@papia/text-cli` serves the underlying need.
- **One more place where the historical record diverges from the active strategy.** ADR-0016 §Alt#3 says the package is being kept; this ADR says it isn't. Anyone reading ADR-0016 in isolation will get the wrong answer. Mitigated by cross-linking from ADR-0016's `Related ADRs` line — see "Cross-reference housekeeping" below.

### Neutral

- **The npm registry keeps `2.0.2` available indefinitely.** Anyone who installed it before today, or who installs it after today via an existing pinned version, sees no change. The package "works" until npm itself removes unmaintained packages — npm does not, except for security/policy reasons.
- **The vscode-papia "Set Up cSpell for CLI/CI" command continues to function unchanged.** That command (rescoped by ADR-0016 §7 from the legacy "Set Up cSpell Integration") patches a workspace `.cspell.json` to add `"import": ["@papia/cspell-kea/cspell-ext.json"]` and runs `npm install --save-dev @papia/cspell-kea` in the user's workspace. The install resolves to the frozen `2.0.2` tarball, which still works correctly — the bundled wordlist doesn't decay. No change to the command's title, description, install flow, or test surface (`cspell-config-patcher.ts`, `cspell-setup-prompt.ts`, `package-manager.test.ts`, `index.ts`). The command was created for users who want CSpell working in their CLI/CI pipeline alongside the editor-bundled dictionary, AND as the fallback path documented in ADR-0016 §4 when the `registerConfig` API is unavailable; both uses remain valid against `2.0.2`.
- **Cross-reference housekeeping.** ADR-0016's "Related ADRs" line should be updated post-acceptance of this ADR to point back here (`"Reversed in part by ADR-0018"`). Done as a one-line edit at acceptance time, not in the same PR as drafting this ADR, to keep the proposal-stage version of ADR-0016 stable for review purposes.
- **Memory note refresh.** The persisted `vscode_papia_cspell_optional_principle` memory should gain a one-line cross-link to this ADR so future sessions reading the memory understand the npm-side action paired with spec 046's extension-side action.
