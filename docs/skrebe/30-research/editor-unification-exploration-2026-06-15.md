# Editor Unification — Exploration (scratch)

> **Status:** Scratch / exploration. Not a spec, not an ADR. Captures a `/core:discuss`
> session on 2026-06-15 about where to take the document editor next. Promote the
> durable decisions into a spec + ADR if/when we commit.

## Framing constraint (from the user)

Skrebe **assumes the user already knows Kriolu**. It is _not_ a tool to teach Kriolu.
This single constraint reshapes everything below:

- The AI is never the authority — it is a **proposer**. The human is the **judge**.
- This is true whether the seed is English (translate) or existing Kriolu (proofread).
- The payoff a knowledgeable user expects — and a learner could never provide — is a
  **feedback loop**: the tool should get measurably better _for this user_ the more
  they correct it.

## The two jobs are one verb

|                             | Seed            | AI proposes        | Human does                        |
| --------------------------- | --------------- | ------------------ | --------------------------------- |
| **Translate** (bilingual)   | English source  | a Kriolu rendering | verify _fidelity_ + accept/refine |
| **Proofread** (monolingual) | existing Kriolu | a corrected Kriolu | verify _polish_ + accept/refine   |

Same last column. The only differences: what **seeds** the proposal, and what "correct"
means (fidelity to English vs. polish of existing Kriolu). Everything after the proposal
appears — inline diff, per-hunk accept/reject, edit-and-accept, the queue — _should_ be
identical. Today it is not: proofread (monolingual) has the rich inline-diff surface;
translation (bilingual) still uses binary **approve-segment**.

## Key insight #1 — "unify" = separate two conflated axes (not "merge models")

`DocumentBundle` already stores **both**:

- `source/target.segments[]` — each `Segment` has durable `status: "draft" | "edited" | "approved"`
  (text-core `bundle/types.ts`). Bilingual only.
- `proofread: PersistedProofread` — ephemeral `proposals[]` + an `ignored[]` set
  (text-core `bundle/types.ts`). Monolingual only.

These encode **different kinds of thing** that got welded by accident of which mode shipped first:

|                    | What it is                         | Lifecycle                                        | Lives in (today) |
| ------------------ | ---------------------------------- | ------------------------------------------------ | ---------------- |
| **Segment status** | "this Kriolu is _blessed / final_" | **durable** property of the text                 | bilingual only   |
| **Proposal**       | "here's a _suggested change_"      | **ephemeral** transaction (accept→apply→discard) | monolingual only |

They are **orthogonal**. Each mode implemented only one axis:

- Translation has **approval** but weak **proposals** (binary accept of whole AI translation, no hunks).
- Proofread has rich **proposals** but no **approval** (no way to mark a paragraph "reviewed / final"
  — which is _why_ it re-checks already-clean paragraphs every run).

**So "unify the two" ≠ one model subsumes the other. It = promote each axis to be mode-agnostic:**

1. **Proposal becomes the portable interaction primitive.** Reuse `ActiveProposal` + `ProofreadHunk`
   (already offset-anchored in `lib/editor/proofread-overlay.ts`) in bilingual. The English pane
   becomes just another _seed_ for a proposal. Bilingual gains the inline-diff/per-hunk gesture it lacks.
2. **Approval / "final" becomes a durable marker in _both_ modes.** Monolingual gains a "this paragraph
   is done" state → kills the re-check-clean-paragraphs waste **and** becomes the natural hook where
   signal gets captured (see #2).

Granularity mismatch (paragraph proposals vs. sentence segments) mostly dissolves: **both modes already
paragraph-segment on blank lines** (text-core), so `paragraphId` is a shared anchor.

## Key insight #2 — the feedback-loop artifact is mode-dependent (keying asymmetry)

The three durable stores are keyed differently:

- **TMEntry** needs `sourceText` + `targetText` → **English-keyed**. Bilingual only.
- **GlossaryEntry** keyed on `source` (English) → **English-keyed**.
- **WordCorrection** keyed on `originalWord` (Kriolu headword) → **Kriolu-keyed**.

So when a fluent user edits-and-accepts:

- **Bilingual** → natural artifact is a **TM pair** (English↔corrected Kriolu). _Already auto-written on
  approve_ via `TranslationMemoryService.upsert` (confidence 1.0). The loop is half-built here.
- **Monolingual** → there is _no English_ to key a TM or glossary on. The only fitting store today is a
  **WordCorrection / dictionary entry** (Kriolu-keyed). The monolingual loop must flow into the dictionary,
  not glossary/TM.

→ This is a real fork: the same gesture produces different artifacts by mode, because the canonical stores
are split English-keyed vs. Kriolu-keyed. **This is the deepest unresolved tension — see the open question below.**

### Auto-write vs. suggest-to-save

The "you already know Kriolu" framing + prompt-cache invariance (ADR-0021: empty glossary → byte-identical
prompt) both point the same way:

- **Don't auto-write to glossary/dictionary.** One edit ≠ one rule. A knowledgeable user makes one-off
  contextual choices constantly; auto-promotion pollutes canonical stores _and_ silently changes the next
  prompt (breaking the invariance we've protected).
- **Suggest-to-save, gated on recurrence.** Cheapest durable write is `ReviewEvent.data` (the opaque field
  exists, currently unused for before/after). Log every accept/reject/edit there for free. When the _same_
  correction recurs N times, surface a quiet "save this as a rule?" affordance that writes the real entry.
  → The flywheel **with a noise filter**; the human, not the AI, authors the canonical record.
- **TM stays auto-write** — bundle-scoped, doesn't feed the prompt the same way, and approval is already
  a deliberate gesture.

## Pressure test — is the refactor worth it, or just port the UI?

The orthogonal-axes insight de-risks this. Recommended sequencing:

1. **Step 1 (thin, cheap, independently shippable): port the proposal primitive into bilingual.**
   Because proposal is _already_ separable from approval, drop the `ActiveProposal`/hunk/overlay UX onto
   bilingual target edits **without touching** the segment/approval model. Same gesture both modes —
   ~80% of the _felt_ unification at ~20% of the cost. **And it validates the product question first:**
   do bilingual users actually reach for inline polish?
2. **Step 2 (medium): make approval / "final" mode-agnostic.** Give monolingual a durable "reviewed"
   marker (stops re-checking clean paragraphs — a top rough-edge fix on its own).
3. **Step 3 (the payoff): the feedback loop**, layered on Step 2's approval hook —
   `ReviewEvent.data` logging → recurrence-gated suggest-to-save → TM (bilingual) / dictionary (monolingual).

**Don't lead with the refactor.** Step 1 is the right first move _and_ the experiment that tells you whether
the deep unification earns its cost.

## Open questions

1. **The keying split (deepest).** English-keyed glossary/TM vs. Kriolu-keyed dictionary means the "canonical
   record" is really _two_ records that don't talk. Should the glossary grow a **Kriolu→Kriolu policy form**
   so monolingual signal lands somewhere richer than the dictionary? Or is that overreach, and the dictionary
   is the right home? → being explored next; see follow-up section / separate note.
2. **What "approval" means in monolingual.** Bilingual: gates TM ingestion. Monolingual: just "stop bugging me
   about this paragraph." Same concept wearing two hats, or genuinely different states?

## Follow-up exploration — should the glossary grow a Kriolu→Kriolu policy form?

Traced how `GlossaryEntry` policy is actually enforced (`text-core/src/qc/glossary.ts`,
`llm-core/src/prompts/glossary-formatter.ts`, ALUPEC consistency rules). Findings:

### The glossary is already half Kriolu-keyed, and half-dead in monolingual

- **`must` / `should` are English-keyed.** They only fire when the English `source` appears in the
  _source text_. **In monolingual mode there is no source text → `must`/`should` entries are inert.**
  A monolingual proofreader's glossary is mostly dead weight today. _(Latent gap, independent of the
  feedback loop: the glossary needs_ some _Kriolu-direction enforcement to be useful in monolingual at all.)_
- **`avoid` is already Kriolu-keyed.** It ignores `source` and matches `targets` directly against the
  Kriolu text. `{source:"and", targets:["y"], policy:"avoid"}` flags `y` in any Kriolu, no English needed.
  → A degenerate "stop using Y" already works. But `avoid` has **no replacement slot** — it can't say
  "...prefer `ku` instead." It's half a preference.

### Decisive: only the glossary reaches BOTH the linter and the LLM prompt

| Home                                                                                 | Flags in editor?             | Teaches the AI to stop proposing it?                                |
| ------------------------------------------------------------------------------------ | ---------------------------- | ------------------------------------------------------------------- |
| **Glossary**                                                                         | ✅ linter (`qc/glossary.ts`) | ✅ prompt (`glossary-formatter.ts` → translate + proofread prompts) |
| **ALUPEC consistency rule** (spec 038, `tma-consistency.ts`, `AND_CONSISTENCY_RULE`) | ✅ linter                    | ❌ LLM never sees it                                                |
| **papia.config.json + new rule**                                                     | ✅ if wired                  | ❌ unless separately wired into prompt                              |

Consistency rules already do Kriolu→Kriolu "prefer the majority form" — but **linter-only and
frequency-driven**. If the user keeps rejecting `y`→`ku`, a consistency rule flags it after the fact while
the AI keeps proposing `y` forever. **Only the glossary closes the loop at the source.** Strong structural
argument that the monolingual feedback signal wants to live in the glossary.

### Tension: the glossary's reach fits, its data model doesn't

- `must`/`should` are semantically English→Kriolu; overloading `source` with a Kriolu form breaks them.
- `avoid` is direction-neutral but negative-only (no "prefer X" slot).
- Glossary schema is **locked v1.0 (ADR-0025)** → a real `prefer` policy is a versioned change + ADR.
- Conceptual fork: is "prefer `ku` over `y`" a **vocabulary policy** (glossary turf — user wants the AI to
  honor it) or an **orthographic house-style rule** (looks like AND_CONSISTENCY, linter turf)? This ambiguity
  is why it has no clean home today.

### Landing

**Reframe the glossary from "translation map" → "normative vocabulary/style store" that both the linter and
the AI obey, in both modes.** A "you-already-know-Kriolu" tool's most valuable asset is _one_ normative record
governing both producing (translate) and polishing (proofread). Scattering prefs across glossary (English-keyed)

- config (Kriolu-keyed) + consistency-rules (frequency) is the "two records that don't talk" problem tripled.

→ Add a first-class Kriolu-keyed **`prefer` policy**: `source` = disfavored Kriolu form, `targets[0]` =
preferred; enforced by a **config-driven (not frequency-driven) parametric cousin of `AND_CONSISTENCY`**;
serialized into the prompt as a "PREFER X over Y" line.

**Stage it behind the feedback loop (Step 3), don't build speculatively.** Trigger: when recurrence-gated
suggest-to-save needs somewhere to write a _monolingual_ preference the AI will honor. Until then, degenerate
`avoid` covers "stop using Y" for linter + prompt.

**Costs when we do it:** (1) glossary schema v1.0 → v1.1 + new policy variant + migration + ADR;
(2) prompt-cache invariance (ADR-0021) — empty `prefer` section must serialize byte-identical, same contract
as dictionary-context.

### DECISIONS (2026-06-15)

- **Ship Thread 2 standalone, first.** It is _not_ a dependent of the proposal/approval unification.
  The `prefer` policy is valuable immediately as a **manual curator affordance** (curator types
  "prefer ku over y" by hand → flags in linter + steers the AI). The feedback loop (Step 3) later just
  becomes the _automatic writer_ into the same policy. Rationale: fixes a real today-gap (glossary is
  inert in monolingual) with zero refactor dependency.
- **Schema modeling: new `policy: "prefer"`, reinterpret existing fields** (smallest delta; no new fields,
  so v1.0→v1.1 is additive + forward/backward compatible). `source` = disfavored Kriolu form (flagged),
  `targets[0]` = preferred Kriolu replacement (suggested).
  - The "overloading" of `source` (English for must/should, Kriolu for prefer) is **contained**: the linter
    _already_ dispatches per-policy on which text stream to match (`must`/`should` → source/English text;
    `avoid` → targets/Kriolu text). `prefer` is a third branch: match `source` against Kriolu/target text,
    suggest `targets[0]`. Discipline required: **UI relabels fields per-policy** so the curator never sees a
    bare `source` box (prefer form reads "disfavored form → preferred form", both Kriolu).
  - Clean monolingual story: no source text → `must`/`should` inert (expected); `avoid` + `prefer` both
    match Kriolu text → both work. This is the gap closed.

### Standalone initiative scope (ready to become a spec)

**In:** add `"prefer"` to `GlossaryPolicy` (`text-core/src/glossary.ts` + `papia-glossary-schema.ts`, Zod);
new prefer-check in `qc/glossary.ts` (match `source` vs Kriolu text, suggest `targets[0]`); serialize `prefer`
into translate **and** proofread prompts ("PREFER X over Y") with empty→byte-identical invariance test;
`GlossaryEntryModal` gains `prefer` with Kriolu→Kriolu field relabeling.

**Out (separate work):** feedback loop / recurrence-gated suggest-to-save (Step 3 — writes _into_ `prefer`);
proposal/approval unification (Steps 1–2); autofix (ship lint+suggestion only; `prefer` is user-decided so a
later autofix is defensible, but keep MVP lint-only).

**Two landmines for the spec:**

1. **Token collision with the `and` rules.** A `prefer "y"→"ku"` fires on the same tokens (`y`/`i`/`e`) as
   `AND_CONSISTENCY_RULE` + `AND_NP_NUDGE` → the [spec-046 RULE_OWNED_TOKENS double-fire]. Ownership rule:
   **a `prefer` entry for a token suppresses the frequency-driven consistency rule on that token** (explicit
   user decision yields majority-vote heuristic). Grep for token overlaps before shipping.
2. **Unicode word boundaries.** Use `\p{L}` lookarounds / `regex-utils.ts::unicodeWord`, NOT JS `\b`
   (`\bsa\b` matches inside `saúdi`).

**Schema change → needs an ADR** (amends/extends ADR-0025): the glossary's identity expands from
"English→Kriolu translation map" to "normative vocabulary/style store" that also governs monolingual
Kriolu house-style.

## Provenance

- Editor feature/gap inventory and data-model schema extraction done via Explore agents, 2026-06-15.
- Referenced types: `text-core/src/bundle/types.ts` (DocumentBundle, Segment, PersistedProofread, ReviewEvent),
  `skrebe-editor/src/proofread/types.ts` (ProofreadProposal), `lib/editor/proofread-overlay.ts` (ActiveProposal,
  ProofreadHunk), `text-core/src/tm/types.ts` (TMEntry), `text-core/src/glossary.ts` (GlossaryEntry, GlossaryPolicy),
  `lib/storage/db.ts` (WordCorrection).
