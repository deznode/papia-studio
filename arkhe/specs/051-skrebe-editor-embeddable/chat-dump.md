This is the point where it's worth committing to paper, since you've now locked the three decisions that shape everything: rich `SkrebeEditor`, both consumption modes, feature flags plus subpath exports. Let me write up the starting-point spec — the real interface contract and the orchestrator-extraction wave breakdown.

One thing I'm assuming, since you endorsed the strategy wholesale: **both** controlled and self-contained modes (not one or the other). I've built the contract around that; flag it if you meant to narrow to one.That's the starting-point spec — the interface contract plus the five-wave extraction breakdown, written to drop into `arkhe/specs/` once you assign the number.

The crux is honest about itself: Wave 3 (`useSkrebeController` extraction + dual-mode resolution) carries the two **L** tasks and all the risk, because that's where the ~780-line `page.tsx` state machine gets lifted into the package. Waves 1, 2, 4, 5 are mostly mechanical moves and wiring, since `text-core` and `llm-core` already hold the logic.

A few things I deliberately did _not_ invent: the reuse matrix with exact line citations (Q1) needs your code-explorer pass — fabricating line numbers would just mislead the implementation. And I flagged seven open questions that want a Phase 0 decision before `/core:develop`, the most consequential being glossary-resolution ownership across the two modes (Q3) and the CSS-token delivery strategy (Q5/Q4), since both ripple into the component boundary.

If you want to tackle the riskiest piece first, I can sketch the `useSkrebeController` shape — what state it owns, what it reads from the store vs. props, and how the controlled/self-contained branch sits inside it — since that hook is effectively the whole extraction in miniature.

Here's the `useSkrebeController` design — this hook is effectively the whole Wave 3 extraction in miniature, so getting its shape right de-risks the rest.That's the blueprint for the hook that carries Wave 3.

The load-bearing idea is in the first section: the mode branch exists only where `{ bundle, updateBundle }` is produced, and everything below consumes that pair blind. If that discipline holds, the controlled/self-contained split costs you ~30 lines at the top of one hook instead of conditional logic scattered across every panel and sub-hook. The moment a sub-hook needs to ask "which mode am I in," that's the signal the normalization leaked and should be fixed at the top.

Two things I'd single out for your review, because they're where this design earns or loses its keep:

The `latestRef` detail (correctness point 1) is the one spot where controlled mode is genuinely trickier than self-contained — an AI translate that also writes a review event fires two mutations in one tick, and reading render-time `bundle` instead of the ref would let the second clobber the first. Worth a unit test that fires overlapping `updateBundle` calls and asserts both land.

And the glossary resolution (point 2) is how I'd actually close spec **Q3**: `useEffectiveGlossary` always runs, takes the prop as an `override`, and either returns it verbatim (controlled) or merges it over the store-resolved global (self-contained). That keeps hook order stable while honoring host-resolved glossaries — but it does mean `useEffectiveGlossary` itself needs a small signature change to accept the override, which your code-explorer reuse pass should mark as ENHANCE rather than REUSE.

When you're ready to formalize, the natural next move is the Phase 0 reuse matrix — running the code-explorer over `page.tsx`, the hooks, and `lib/editor/*` to classify each as REUSE/ENHANCE/MOVE/CREATE with real line citations. That's the one artifact I deliberately couldn't fabricate, and it's what turns these two documents into a buildable spec.

This matrix is exactly the reality check the spec needed, and it changes my recommendation on all three — but in a way that actually _shrinks_ the risk rather than growing it. Let me also own two things up front: my ~780-line estimate was guesswork (I'd flagged it as unverified, but 2961 is a different animal), and my Q3 plan was wrong. The matrix is right that bolting an `override` param onto a `useLiveQuery`-bound hook decouples nothing — a Dexie-importing hook can't tree-shake out of a backend-agnostic package. So I'm adopting the matrix's correction, with one refinement below.

Here's the through-line that resolves all three at once: **FS-mode is not a storage-adapter problem — it's a "this whole thing is controlled mode" problem.**

## FS-mode → stays in the host, via controlled mode

The key fact the spec missed is that skrebe-web _already_ has a `StorageAdapter` seam (spec 035) abstracting IDB and FS behind one interface, plus a workspace layer on top: `useProjectConfig`, `useExternalEditDetection`, `useAutosaveOnSwitch`, file-tree, `?file=` routing. None of that is _editor_ concern — it's _workspace_ concern. An external React embedder has no Chromium folder handle, no file tree, no external-edit mtime detection; they have their own document picker. Folding FS-mode into the package would drag `FileTree`, `ProjectPanel`, section classification, and external-edit detection into something meant to edit a single document.

So my recommendation: **FS-mode does not enter the package.** Instead, FS-mode _is_ the canonical controlled-mode consumer. In FS mode the host owns the file path, the folder handle, external-edit detection, and autosave-on-switch; it loads the file into a bundle, hands it to `<SkrebeEditor bundle={…} onBundleChange={…}>`, and writes the result back through its own `FilesystemStorageAdapter`. The editor never knows it's a file on disk.

The corollary that de-risks finding #1: **skrebe-web runs on controlled mode for _both_ IDB and FS.** That means the scary, tangled ~2961 lines split cleanly — the workspace/FS orchestration (`useProjectConfig`, `useExternalEditDetection`, `useAutosaveOnSwitch`, `activeFilePath`, `adapter.loadByPath`, routing) **stays in the host** and never enters `useSkrebeController`. Only the open-document state moves. The 4× blowup is mostly workspace code on the wrong side of the boundary, not controller code.

One real seam FS-mode needs from the package: an imperative `ref` exposing `getViewState()`/`setViewState()` so the host's autosave-on-switch can capture/restore cursor+scroll per tab. You already have the ref pattern (`sourceEditorRef`, `proofreadBridgeHandlersRef`), so this is a small, clean addition — not a state migration.

## Glossary (Q3) → matrix is right; keep the resolver out of `BundleStore`

I'm adopting the matrix's call: export the pure `mergeGlossaries` + `orderPresets` + the `EffectiveGlossaryEntry`/`EntryOrigin` types into the package; **keep the live `useEffectiveGlossary` hook in skrebe-web.** With skrebe-web on controlled mode, this falls out naturally — the host runs its Dexie-bound hook and passes the resolved array as the `glossary` prop. Done. No coupling crosses the boundary.

My one refinement to the matrix: for self-contained mode, **don't add a glossary-loading method to `BundleStore`.** Keep that interface single-purpose (bundle load/save). Make glossary resolution a _separate_ optional injection — the `glossary` prop accepts either a static `GlossaryEntry[]` or a `() => Promise<GlossaryLayers>` resolver, and the package's exported pure merge does the rest. That keeps each seam doing one thing, and a community embedder who just wants linting passes a static array and never touches a resolver.

## Scope/phasing → ship controlled-mode first, defer self-contained

Given all of the above, the phasing that sequences risk:

**v0.1 — controlled mode only.** `<SkrebeEditor>` with `bundle`/`onBundleChange`, feature flags, the imperative ref, styles, packaging. Integration target: migrate skrebe-web (IDB _and_ FS) onto it. This proves the extraction against your real, hardest consumer and keeps every FS feature intact, because FS orchestration never moved.

**v0.2 — self-contained mode + adapters.** The `BundleStore` self-contained path, the `/dexie` and `/rest` subpaths, the glossary resolver. This serves external npm consumers who don't exist yet, so it's the right thing to defer.

This is a genuine scope cut: it removes the self-contained persistence path, the glossary resolver, and all FS-mode entanglement from the critical path, leaving the controller extraction as "lift the open-document state, host keeps the workspace." That's a far more tractable Wave 3 than "extract 2961 lines."

Two small corrections I'd fold in: with browse/list staying in the host, the package likely doesn't need `BundleListItem` at all in v0.1 (drop `list?()` from the v0.1 `BundleStore` — it's a v0.2 concern), and `SuggestionResult` in my design doc should be the real `SuggestionCandidate` from `text-core`. And yes to tsup over tsc, matching `text-cli`, since it ships JSX.

If you take these three, the design doc needs two edits — the Q3 section (pure-fns-travel, not override-param) and a new "FS-mode = controlled, host-owned" boundary section that re-scopes `useSkrebeController` to open-document state only. Want me to revise the design doc to match, so it's accurate before you go into Phase 2?

The file's there. Given the changes touch nearly every section — re-scoping the controller, the new boundary, the Q3 rewrite, controlled-first phasing — I'll rewrite it cleanly rather than patch piecemeal.Rev. 2 is saved, reconciled to the matrix. The change-log block at the top makes the three corrections explicit so anyone reading it against rev. 1 (or against the spec) sees exactly what moved and why.

The most consequential edit is the new boundary table up front — it's the thing that turns the 2961-line problem back into a tractable one by drawing the line at _open document_ vs _workspace_. Everything else follows from it: the implementation sketch is now noticeably thinner (no load effect, no internal state, no autosave timer, no glossary hook), which is the visible proof that controlled-first is the low-risk path rather than just an assertion.

Two things I'd flag for your Phase 2 design, since the doc now commits to them:

The `saveStatus`-as-input decision (correctness point 3) is a real inversion from rev. 1 — the autosave loop stays in skrebe-web, and `SaveIndicator` becomes prop-driven. That's clean, but it means the matrix's classification of `SaveIndicator` as REUSE is right only if it already takes status as a prop; if it currently reads autosave state from a hook internally, it's actually an ENHANCE. Worth a quick check against `SaveIndicator.tsx` before you lock the matrix.

And the imperative-ref seam (`getViewState`/`setViewState`) is the one genuinely new surface this introduces — it's small, but it's the contract the host's `useAutosaveOnSwitch` depends on, so I'd nail down the `EditorViewState` shape (per-pane cursor + scroll, and whether proofread overlay state needs to ride along) as part of the v0.1 interface rather than discovering it during integration.

When you're ready, the spec doc (`051`) still has the old Q3 section and the ~780-line estimate baked into its wave table — want me to bring that in line with the matrix too, so both documents tell the same story going into `/core:develop`?
