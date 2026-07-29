# ADR-0012: IDE-First Platform Architecture

## Status

Accepted (2026-04-30) — proposed 2026-04-29; load-bearing Open Questions Q4 (LLM provider strategy), Q7 (annotation landing site), Q8 (Clerk localhost bypass) resolved 2026-04-30 with implementations in `packages/text-core/src/config/` and `packages/skrebe-web/src/lib/local-mode.ts`.

**Amends:** [ADR-0004](./0004-local-first-indexeddb.md) (local-first IndexedDB) — IndexedDB becomes a fallback, not the canonical store.
**Amends:** [ADR-0005](./0005-skrebe-four-primitives-architecture.md) (four primitives) — Document Bundle is reframed as metadata sidecar, not canonical artifact. The other three primitives (Checks Pipeline, Suggestions Interface, Review Log) are unchanged.

## Context

`@papia/text-core` is well-architected as a platform engine: pure TypeScript, only `nanoid` as a runtime dependency, sync `ALUPECLinter.lint()` API, deterministic `applyFix()`, portable bundle types. **It is already platform-shaped.** It just has no consumers other than `skrebe-web`.

The investigation done while planning skola-pipeline integration ([companion strategy doc](https://github.com/joaquimscosta/skola-claude-plugins/blob/main/docs/papia-studio-integration-strategy.md)) surfaced that several foundational architectural choices in skrebe-web aren't load-bearing to its product but close the door on every other consumer (developer IDEs, content pipelines, CLI scripts, future LSP clients):

1. **IndexedDB is the only storage.** Bundles live in the browser; nothing outside the browser can read or write them.
2. **Bundle is the unit of work.** Files exist only inside bundles; the on-disk Markdown file is round-tripped through import/export, never edited in place.
3. **Source + target both required.** `bundle/validate.ts:26–49` rejects target-only documents; no Kriolu-only mode.
4. **No CLI, no LSP, no local HTTP server.** The only way to invoke the engine outside skrebe-web is to import `text-core` directly and re-implement the wrapper.
5. **Clerk auth on every route, including localhost.** Blocks IDE extensions and local automation that can't drive an OAuth flow.

The cost is concrete:

| Consumer                                      | Today's option                                 | Why it fails                                                                                                                       |
| --------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| VS Code / Cursor (developer IDE)              | None                                           | No extension; no LSP                                                                                                               |
| skola pipeline-app                            | Library import of `text-core`                  | Works for linting; editor handoff requires a fragile bundle round-trip with manual file picker / download steps on the user's side |
| CI / lefthook hooks                           | None                                           | No CLI                                                                                                                             |
| Translator working in their IDE               | Open skrebe-web separately, file-pick a bundle | Disconnected from their editor; no inline diagnostics                                                                              |
| Multi-file project (course with many lessons) | None                                           | Bundle is one source/target pair                                                                                                   |

Adding features to skrebe-web won't fix this. The fix is to expose the engine through more interfaces and let skrebe-web become _one_ consumer of the platform among several.

## Decision

Adopt three architectural principles, layered architecture that flows from them, and a phased build-out that ships value incrementally.

### Three Principles

#### 1. File is canonical; bundle is metadata

The on-disk `.md` (or `.mdx`) file is the document. A `.papia.json` next to it is an _optional_ sidecar holding annotations, glossary refs, TM pointers — anything that doesn't fit in markdown frontmatter.

**Why:** the IDE understands files; pipelines produce files; `git diff` works on files. Bundles can be reconstructed from files, but files cannot be reconstructed from bundles (they were synthesized on import).

**Effect on ADR-0005:** The "Document Bundle" primitive remains useful as an export format and as project-level metadata, but it is no longer the canonical artifact. The canonical artifact is the file on disk.

#### 2. Local-first, no auth on localhost

Every capability works on a developer's machine, alone, offline, without auth. Clerk gates only cloud features (shared API keys, sync, collaboration).

**Why:** there is no security boundary to defend on `localhost`. Clerk on localhost API routes is friction without a threat model. IDE extensions cannot meaningfully drive OAuth.

**Effect on ADR-0004:** Local-first is reaffirmed. The storage choice changes: filesystem becomes the canonical store; IndexedDB remains as a fallback for browsers without filesystem access (Firefox, Safari) and for greenfield translation work without an associated file.

#### 3. Engine reachable from every surface

`@papia/text-core` is the platform. Every consumer reaches it through whichever interface fits its runtime: library import, CLI, local HTTP/WebSocket server, or LSP. No surface re-implements engine logic.

### Layered Architecture

```
┌─ UI surfaces ──────────────────────────────────────────────┐
│  skrebe-web    VS Code ext    CLI    pipeline-app          │
└──────┬───────────┬──────────────┬──────────┬───────────────┘
       │           │              │          │
┌─ Platform interfaces ──────────────────────────────────────┐
│  LSP server   Local HTTP/WS    Library import (text-core)  │
└──────┬───────────┬─────────────────┬─────────────────────-─┘
       └───────────┴─────────────────┘
                       │
┌─ Engine ───────────────────────────────────────────────────┐
│  @papia/text-core: ALUPECLinter, glossary, TM, dictionary  │
└────────────────────────┬───────────────────────────────────┘
                         │
┌─ Storage ──────────────────────────────────────────────────┐
│  Filesystem (canonical)   IndexedDB (web-only fallback)    │
└────────────────────────────────────────────────────────────┘
```

Today, only the **engine** and **skrebe-web on IndexedDB** exist. The platform-interfaces row is empty; filling it is the substance of this ADR.

### Components

Listed in priority order. Each component stands on its own and earns its complexity independently.

| ID       | Component                              | What it does                                                                                                                                                                                                                                                                                                                                   | Effort |
| -------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **P0**   | **VS Code extension (`vscode-papia`)** | Imports `@papia/text-core` directly. Inline ALUPEC squiggles in `.md`/`.mdx`. Quick-fix code actions. Status bar. Command palette. Works in Cursor (VS Code internals).                                                                                                                                                                        | 10–15h |
| **P0.5** | **Drop source+target requirement**     | Allow target-only documents. Single-pane editor mode. Make `target` optional in `bundle/types.ts:23` (and re-audit `source` semantics for greenfield mode), relax the `bundle/validate.ts:26–49` checks, bump bundle schema (v0.2 → v0.3), and audit ~15 files in `skrebe-web/src` that destructure or write `DocumentBundle.source`/`target`. | 8–12h  |
| **P1**   | **Filesystem mode in skrebe-web**      | "Open Folder" via File System Access API. Edit files in place; bundle becomes optional sidecar. IndexedDB mode kept as fallback.                                                                                                                                                                                                               | 10h    |
| **P1.5** | **`@papia/text-cli`**                  | `skrebe lint`, `fix`, `suggest`, `glossary`. Wraps `text-core` + LLM. For CI, lefthook, scripts, power users.                                                                                                                                                                                                                                  | 8h     |
| **P2**   | **Multi-file project model**           | Folder = project. File-tree sidebar. Switching files preserves session state. Maps to skola's `topics/{slug}/drafts/` convention.                                                                                                                                                                                                              | 10–15h |
| **P2.5** | **Local `text-server`**                | Stand-alone HTTP+WS server bound to 127.0.0.1; no auth in local mode. File watcher; broadcast events. Enables live cross-client sync.                                                                                                                                                                                                          | 15h    |
| **P3**   | **LSP server (`papia-lsp`)**           | Stand-alone Language Server. Diagnostics, code actions, completions for any LSP-capable editor (Neovim, Zed, JetBrains).                                                                                                                                                                                                                       | 12h    |
| **P4**   | **Project-level glossary and TM**      | `papia.glossary.json` and `papia.tm.json` at project root. Shared across all surfaces.                                                                                                                                                                                                                                                         | 5h     |

### Phased Build-Out

Each phase is an independent ship. Stop at whichever phase stops earning its complexity. **Recommended commit: Phases 1–3 as a coherent v1 (~32–43h).** Effort estimates are uncalibrated — see Author's Notes.

| Phase | Components                   | Effort      | Cumulative | Ships                                                                                       |
| ----- | ---------------------------- | ----------- | ---------- | ------------------------------------------------------------------------------------------- |
| 1     | P0.5                         | 8–12h       | 8–12h      | Kriolu-only editing in skrebe-web                                                           |
| 2     | P0                           | 10–15h      | 18–27h     | IDE-first ALUPEC linting in VS Code/Cursor                                                  |
| 3     | P1 + StorageAdapter pre-work | 14–16h      | 32–43h     | Filesystem-backed editing (Chromium browsers); pipeline-app handoff collapses to one button |
| 4     | P1.5                         | 8h          | 40–51h     | CLI for CI, lefthook, scripts                                                               |
| 5     | P2 + P4                      | 15–20h      | 55–71h     | Real translator-grade UX (multi-file projects, project glossary)                            |
| 6+    | P2.5, P3                     | 12–15h each | as needed  | Live cross-client sync; non-VS-Code IDE support                                             |

## Consequences

### Positive

- **IDE integration becomes a first-class capability.** Developers using Cursor or VS Code get inline ALUPEC diagnostics and quick-fix actions without leaving their editor (P0).
- **Skrebe-web becomes a real editor of files on disk** instead of a sealed bundle container (P1). Markdown content edited in skrebe is git-trackable, IDE-visible, and lives where the rest of the toolchain expects it.
- **Pipeline integration simplifies (Track 2 editor handoff).** Per the [companion strategy doc](https://github.com/joaquimscosta/skola-claude-plugins/blob/main/docs/papia-studio-integration-strategy.md), pipeline-app's _automated_ Kriolu linting (Track 1) is a library import of `@papia/text-core` — already possible today, no work in this ADR is required. The benefit lands on **Track 2** (human editor handoff for unfixable warnings): with filesystem mode (P1), skrebe-web can open a folder directly instead of needing the strategy doc's drag-and-drop bundle import (Stage 2.0) or a `/api/bundles/import` endpoint (Stage 2.1). Round-trip writeback (Stage 2.2) and async HITL gate (Stage 2.3) are still separate work items on the pipeline-app side. P1 collapses Stages 2.0 and 2.1 _for Chromium users only_ — Firefox/Safari fall back to the IndexedDB bundle round-trip. Acceptable because Track 2 is for power-user reviewers, not end users.
- **Platform reusability.** CLI, LSP, and local server all become possible. A future user who wants ALUPEC in Neovim or in CI doesn't need a custom integration; they consume an existing interface.
- **Glossary and TM accumulate value across files** when project-scoped (P4), instead of being trapped per-bundle.
- **Auth strategy becomes coherent.** Localhost dev = no auth (no threat model); deployed cloud = Clerk (real boundary). Today's "Clerk on localhost" is friction without protection; this ADR ends it.

### Negative

- **Architectural amendments.** ADR-0004 and ADR-0005 are partially superseded. Reframing "Document Bundle is canonical" as "Document Bundle is metadata" requires careful messaging in docs and a migration story for existing IndexedDB bundles (read-on-import, write-as-sidecar).
- **More packages to maintain.** Each new component (`vscode-papia`, `@papia/text-cli`, eventually `text-server` and `papia-lsp`) is a new artifact to build, version, and release. Manageable but real.
- **Browser-only File System Access API for P1.** Chromium-only at time of writing. Acceptable for a dev tool (users can choose their browser), but worth noting in skrebe-web's README. IndexedDB fallback remains for non-Chromium users.
- **VS Code extension distribution overhead.** Marketplace publishing, signing, and update flow add maintenance. Mitigated by limiting v0 scope to in-extension linting (no LSP, no remote server).
- **More configuration surface.** Multiple consumers reading `papia.config.json` for AI provider keys, dialect preference, and dictionary version creates a config-drift risk. Mitigated by a single shared schema.

### Neutral

- **`@papia/text-core` is unchanged.** Every component in this ADR consumes it as-is; no engine-level refactor required.
- **Three of the four primitives in ADR-0005** (Checks Pipeline, Suggestions Interface, Review Log) carry forward in shape but with one delivery-contract change: ADR-0005 specifies that Checks Pipeline output "always becomes `annotations[]` in the Document Bundle." With the bundle now optional, surfaces without a sidecar (VS Code extension, CLI lint runs, fresh greenfield documents) need an alternative landing site for annotations — see Open Question 7.
- **Bundle schema (`v0.2`)** continues to be valid for export and as a project descriptor format. Sidecar files for per-document metadata get a smaller, separate schema.
- **The ASR work** (ADR-0007) is orthogonal; this ADR makes no claims on the ASR side.

## Author's Notes

- **Shortcut**: The original "Pipeline integration collapses to one deep-link button" framing was wrong and has been corrected. The companion strategy doc (`skola.dev/skola-claude-plugins/docs/papia-studio-integration-strategy.md`) splits pipeline integration into two tracks: Track 1 (automated lint via library import of `@papia/text-core`) is already possible without any work in this ADR; Track 2 (human editor handoff) is the place where filesystem mode helps. P1 collapses the strategy doc's Stages 2.0–2.1 but Stages 2.2 (writeback callback) and 2.3 (async HITL gate) remain separate work on the pipeline-app side. ADR text now reflects that.
- **Assumption**: Effort estimates are gut-feel, not bottom-up. P0 (VS Code extension at 10–15h) assumes only inline diagnostics and quick-fix actions — no LSP, no project-wide commands, no settings UI. First marketplace publish overhead (signing, manifest, README, screenshots) is not in the number. Real number could be 1.5–2× higher on first ship.
- **Assumption**: P1 originally estimated at 10h assumed the existing IndexedDB persistence layer cleanly factors behind a `StorageAdapter` interface. It does not — `packages/skrebe-web/src/lib/storage/` (11 files: `bundles.ts`, `db.ts`, `export.ts`, `versions.ts`, `translation-memory.ts`, …) has no such seam. Phase 3 has been re-budgeted to 14–16h to absorb 4–6h of pre-work.
- **Uncertainty**: BYOK already bypasses Clerk in `packages/skrebe-web/src/app/api/translate/route.ts:42` (`byok ? null : await checkAuthAndRateLimit(request)`), so the local-mode question is narrower than first stated: a non-browser caller (CLI, VS Code extension) needs a way to _supply_ a key without driving the BYOK header through a UI. Open Question 4 (`papia.config.json` schema with key sourcing) covers this; Open Question 8 (Clerk bypass predicate) is needed only for non-BYOK requests on localhost.
- **Uncertainty**: The CLI (P1.5) and LSP (P3) both need the LLM-backed `suggest` and `glossary` features, which currently live in skrebe-web's API routes (Vercel AI SDK). Extracting them into `text-core` or a sibling `@papia/llm-core` package is implied but not scoped here. Could be a hidden 8–10h on either of those phases.

## Open Questions

1. **Distribution channels for `vscode-papia` and `@papia/text-cli`.** VS Code Marketplace + npm public, or private? Lower-friction is public.
2. **Migration story for existing IndexedDB bundles** when filesystem mode lands. Proposal: on first load in P1, import-to-folder flow that writes `.md` + `.papia.json` sidecar to a user-chosen directory, then leaves the IndexedDB record as a read-only archive.
3. **Configuration discovery.** Should each surface auto-detect `papia.config.json` at workspace root, or require explicit settings? Recommendation: auto-detect with sensible fallbacks.
4. **LLM provider strategy across surfaces.** _Resolved 2026-04-30:_ shared `papia.config.json` schema authored in `@papia/text-core` with Zod validation. Fields: `aiProvider`, `aiModel`, `apiKey` with sourcing precedence `env > config-file > OS-keychain`. Loader to be added alongside the schema. Skrebe-web continues to honor BYOK via request headers (existing path); CLI and VS Code extension consume the schema directly. _(See implementation in [`packages/text-core/src/config/`](../../packages/text-core/src/config/) — to be created in this session.)_
5. **Local-mode auth for `text-server`.** Recommendation: bind 127.0.0.1, no auth, document that opening it on a public network is unsupported (same posture as `next dev`).
6. **Sidecar schema vs bundle schema.** Bundle schema is `v0.2`. Sidecar files would get their own smaller schema (no source/target requirement, just annotations + metadata refs). Versioned independently.
7. **Annotation landing site when no sidecar exists.** _Resolved 2026-04-30:_ option (b) — lazy-create `.papia.json` sidecar on first annotation. The file-on-disk model stays canonical, but per-document state survives reloads. VS Code extension uses LSP-style in-memory diagnostics with no persistence; CLI lint runs are stateless by design. No code lands now; the lazy-create write path lands during P0 (VS Code extension annotation persistence) and P1 (filesystem mode in skrebe-web), where it is actually exercised.
8. **Clerk bypass mechanism on localhost.** _Resolved 2026-04-30:_ env-var flag `PAPIA_LOCAL_MODE=1`, guarded by `!FLY_APP_NAME && !VERCEL` for defense-in-depth so misconfigured production secrets cannot silently disable auth. Set in the `pnpm dev:web` npm script for the common case; `next start` locally requires explicit opt-in. Implemented in [`packages/skrebe-web/src/lib/local-mode.ts`](../../packages/skrebe-web/src/lib/local-mode.ts), wired into [`proxy.ts`](../../packages/skrebe-web/src/proxy.ts) and [`api-auth.ts`](../../packages/skrebe-web/src/lib/api-auth.ts). The flag is intentionally semantic ("local mode"), not auth-specific — future work will gate rate-limit bypass, telemetry suppression, etc., behind the same flag per Principle 2.

## References

- Companion strategy (skola side): [`papia-studio-integration-strategy.md`](https://github.com/joaquimscosta/skola-claude-plugins/blob/main/docs/papia-studio-integration-strategy.md) (local: `~/Projects/skola.dev/skola-claude-plugins/docs/papia-studio-integration-strategy.md`)
- [ADR-0004](./0004-local-first-indexeddb.md) — Local-first with IndexedDB (amended by this ADR)
- [ADR-0005](./0005-skrebe-four-primitives-architecture.md) — Four primitives architecture (Document Bundle reframed by this ADR)
- [ADR-0007](./0007-asr-web-first-hybrid.md) — Web-first hybrid for ASR (orthogonal; precedent for "web-first with local fallback" framing)
- VS Code Extension API: <https://code.visualstudio.com/api>
- File System Access API: <https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API>
- Language Server Protocol: <https://microsoft.github.io/language-server-protocol/>
