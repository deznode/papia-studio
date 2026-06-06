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
