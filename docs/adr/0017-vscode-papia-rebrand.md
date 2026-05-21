# ADR-0017: vscode-papia Rebrand — `papia.*` Namespace, Feature Folders, Clean-Break Strategy

**Date:** 2026-05-21
**Status:** Proposed
**Deciders:** Joaquim Costa
**Related spec:** [arkhe/specs/044-vscode-papia-rebrand/](../../arkhe/specs/044-vscode-papia-rebrand/)

---

## Context

The VS Code extension currently named "ALUPEC for Cape Verdean Kriolu" started life as a single-feature linter for the ALUPEC orthography. The displayName, all 10 contributed command IDs (`alupec.lint`, `alupec.fix`, …), all 9 settings keys (`alupec.dialect`, `alupec.configPath`, …), and the embedded `"ALUPEC: "` palette-title prefix all encode that single-feature identity.

The extension is no longer single-feature. Spec 036 added a workspace-config watcher for `papia.glossary.json`. Spec 039 added cSpell-kea integration (4 additional commands: `addToVocabulary`, `suggestUpstream`, `ignoreCspellHere`, `setupCspell`). Spec 044 (this work) is the moment to migrate the surface before non-ALUPEC siblings arrive — anticipated next: Translation Memory (TM), glossary tools, and ASR integration per [ADR-0012](0012-ide-first-platform-architecture.md).

If we don't migrate now, every new feature either (a) adopts the legacy `alupec.*` prefix it doesn't belong under, or (b) introduces its own ad-hoc prefix and we end up with `alupec.lint`, `tm.lookup`, `papia.openConfig` — a heterogeneous namespace that's worse than either consistent option. The cost of migration scales with the surface, so doing it at the smallest surface is right.

Two cross-cutting questions accompany the rename:

1. **Namespace shape:** flat (`papia.dialect`, `papia.tmServer`) or nested (`papia.alupec.dialect`, `papia.tm.server`)?
2. **Backward compatibility:** ship a one-version-grace migration shim, or clean-break?

Plus a structural opportunity: extract feature wiring out of `extension.ts` so future features have a canonical place to live.

---

## Decision

We make three coupled decisions:

### 1. Adopt the `papia.*` namespace with feature-nested settings

- **Extension-wide identifier prefix:** `papia.*` for everything new (commands, settings, configuration title)
- **Settings keys:** `papia.<extension-wide>` (e.g., `papia.configPath`) **OR** `papia.<feature>.<key>` (e.g., `papia.alupec.dialect`, future `papia.tm.server`, `papia.glossary.enforce`)
- **Commands:** `papia.<commandName>` — feature scoping happens via VS Code's `category` field, not via embedded prefixes. ALUPEC commands get `category: "ALUPEC"`; future TM commands get `category: "Papia TM"` or similar; extension-wide commands like `papia.openConfig` get `category: "Papia"`
- **Diagnostic source labels:** stay tied to the rule system that emitted them. `vscode.Diagnostic.source = "alupec"` is preserved for ALUPEC rules. Future TM diagnostics would use `source: "tm"`, future glossary diagnostics `source: "glossary"`. The product is Papia Studio; the rule systems are ALUPEC / TM / glossary.

### 2. `register<Feature>(context, deps)` DI factory pattern

Each feature folder under `src/<feature>/` exports a `registerX(context, deps)` factory. The factory takes its dependencies explicitly (output channel, diagnostic collection, config loader, anything else it needs) and registers all of that feature's commands, providers, status-bar items, and listeners.

```typescript
// src/extension.ts (~50 lines)
export async function activate(context: vscode.ExtensionContext) {
  const output = vscode.window.createOutputChannel("Papia Studio");
  const diagnostics = vscode.languages.createDiagnosticCollection("alupec");
  const loadConfig = createConfigLoader(context);

  registerAlupec(context, { output, diagnostics, loadConfig });
  // Future:
  // registerTm(context, { output, ... });
  // registerGlossary(context, { output, ... });
}
```

This keeps `extension.ts` as a thin wiring layer, makes each feature testable in isolation (just call its `registerX()` with mock deps), and means adding a feature doesn't require touching another feature's code.

### 3. Clean-break rebrand, no migration shim

- All `alupec.*` command IDs and setting keys are removed entirely in `v0.4.0` (no `deprecationMessage` stubs, no runtime alias `registerCommand` shims, no settings fallback reader, no one-shot migration prompt)
- Existing 0.3.2 users upgrading lose their `alupec.*` settings, custom `keybindings.json` entries for `alupec.*` commands, and their dismissed cSpell-setup prompt state
- CHANGELOG `### Breaking Changes` section with full rename tables is the only migration surface; README upgrade note links to it

---

## Alternatives Considered

### Alternative A: Flat namespace (`papia.dialect`, `papia.tmServer`)

**Why not:** collides with feature siblings. Once `papia.tm.server` lands, the `papia.*` root becomes a junk drawer of mixed-feature keys with no grouping. Nesting at `papia.<feature>.<key>` keeps the Settings UI tree readable.

### Alternative B: Keep embedded title prefix `"ALUPEC: "`

**Why not:** VS Code's `category` field is the officially recommended palette grouping mechanism per the UX Guidelines and per the research conducted for spec 044 (`~/.claude/plugins/research/entries/vscode-extension-breaking-rebrand-migration/`). It renders identically to the user (`"ALUPEC: Lint Active File"`) but lets us declare each command's grouping declaratively rather than via string contortion. Future TM commands declaring `category: "Papia TM"` is cleaner than baking the prefix into each title.

### Alternative C: Migration shim (one-version grace)

The original architecture brief proposed this. Research surfaced material problems:

- **`restrictedConfigurations` security gap:** while both old and new `configPath` keys exist, an untrusted workspace with `alupec.configPath` set could bypass the trust gate unless both keys are listed — easy to forget
- **Three-button modal risks unwanted git diffs** if it writes to `.vscode/settings.json`
- **`.vsix`-distributed extensions allow users to skip versions:** a user could jump from `0.3.x` straight to `0.5.0` and never see the migration code at all
- **~250 lines of code + ~40 test cases** for a complexity the user base does not need at this lifecycle stage

Given the project is 0.x prerelease (semver allows breaking changes on any minor bump), distributed via `.vsix` to a small user base, and the migration UX problems are real, the clean break is the better trade.

### Alternative D: Defer file restructure until first non-ALUPEC sibling

**Why not:** the next sibling triggers the same reorg anyway. Doing both in the rename PR amortizes the churn — one reorg diff, not two. The brief's argument here is correct.

---

## Consequences

### Positive

- Single, consistent prefix (`papia.*`) for the entire extension surface — future features compose into the same namespace without ad-hoc decisions
- `category`-based palette grouping scales linearly with feature count; embedded prefixes don't
- `register<Feature>(context, deps)` makes future features additive — TM/glossary can be added without modifying ALUPEC code
- ~250 lines of migration code avoided, plus the security and UX pitfalls research surfaced
- The next non-ALUPEC feature ships against the final namespace, not a transitional one

### Negative

- Existing 0.3.2 users must manually reconfigure their settings and custom keybindings after upgrade. Communicated via CHANGELOG `### Breaking Changes`; no auto-migration. Acceptable given the small (mostly internal-developer) user base.
- Users who'd previously dismissed the cSpell setup prompt see it once more on upgrade
- File restructure produces a large but largely mechanical diff in spec 044's PR; review burden is real but bounded
- Command Palette muscle memory — users who learned to type `"ALUPEC: "` to filter commands need to retrain to `"Papia: "` or `"ALUPEC: "` (category still works) — minor

### Neutral

- Marketplace publish decision deferred separately (publisher remains `joaquimscosta`)
- Bundle size effectively unchanged (no new code, just renamed identifiers and restructured imports)
- Memory `vscode_status_bar_activation_race` invariant honored — status bar text stays under ~20 chars

---

## Implementation Notes

- Implementation breakdown lives in [arkhe/specs/044-vscode-papia-rebrand/plan.md](../../arkhe/specs/044-vscode-papia-rebrand/plan.md) (4 ordered waves: manifest+settings, commands+adapters, strings, restructure+docs)
- Acceptance criteria, FRs, and NFRs live in [arkhe/specs/044-vscode-papia-rebrand/spec.md](../../arkhe/specs/044-vscode-papia-rebrand/spec.md)
- Reuse-matrix (REUSE/ENHANCE/CREATE classifications) in [arkhe/specs/044-vscode-papia-rebrand/reuse-matrix.md](../../arkhe/specs/044-vscode-papia-rebrand/reuse-matrix.md)
- Tag `vscode-papia-v0.4.0` cuts the release via `scripts/release-vscode-papia.sh` (unchanged)

---

## References

- Research: `~/.claude/plugins/research/entries/vscode-extension-breaking-rebrand-migration/` (deep-research cache from 2026-05-20)
- [ADR-0012: IDE-first platform architecture](0012-ide-first-platform-architecture.md) — context for why the extension is the central host for future TM/glossary work
- [ADR-0014: Papia vocabulary architecture](0014-papia-vocabulary-architecture.md) — companion convention for vocabulary file shapes
- Spec 036 (workspace-config watcher) — first non-ALUPEC surface the extension hosted, motivating the namespace decision
- Spec 039 (cSpell-kea integration) — added 4 of the 10 commands renamed by this work
