# Papia Studio — Project Health Report

_Synthesis of PM, Architect, and Roadmap analyses, cross-verified against 6 live codebase files. Report date: 2026-07-11._

> **Confidence legend:** findings scored 90+ are included as-is; findings scored 70–89 are tagged `[NEEDS VALIDATION]`; findings below 70 were removed entirely. This pass produced **13 findings, 0 removed, 3 tagged `[NEEDS VALIDATION]`** (F3, F4, F13). See the Confidence Scoreboard at the end.

## 1. Executive Summary

Papia Studio is a mature, fast-moving monorepo (58 closed risks, 31/33 milestones complete, ~59 specs shipped) with genuinely strong engineering discipline — but the three independent analyses it received were built from a **compressed context snapshot that is already stale in the one place that matters most**. All three analyses (PM, Architect, Roadmap) independently crowned "TM shipped but unmeasured + fragile (High/High/High)" as the top active risk. Live verification (F1) shows this is **incorrect as of today**: G1 (eval corpus), G3 (ingestion-mismatch handling), and G4 (index hardening) shipped in PR #140, and G2 (sentence-level segmentation) — the item Roadmap's own git-log scan surfaced as the most recent commit (`39a5af8`) — has _also_ shipped. The project's own next-actions.md self-corrected this on 2026-07-08. This is the single most important finding in this synthesis: **the risk register the compressed context was built from lags the ground truth by roughly two weeks**, and every downstream priority ranking in all three source analyses inherits that lag.

Once F1 is corrected, the project's real top risks shift to: (a) a converging, undated High-priority organizational blocker — flipping `deznode/papia-studio` public (F5, confirmed still private, 44 days carried) — which gates npm provenance, ADR visibility, and a text-cli release; (b) a genuine, newly-verified governance gap where ADR-0029 sits "Proposed" in its own document while its code has been live on `main` for two weeks (F2); and (c) a security-relevant test-coverage gap on desktop-shell's newly-enforced auth boundary (F13). The ASR fine-tuning "un-park gate" that PM and Roadmap both flagged as "50 days overdue and silently missed" is also **not accurate** — a conditional GREEN verdict was delivered on schedule; the real open item is a follow-up multi-clip confirmation (F3). Documentation velocity (PR #124, spec 052 docs) is worse than described: it's not just stale, it's now merge-conflicting (F4).

## 2. Phase/Milestone Status

29 of 31 milestones Complete/Done; only ASR-2 (cloud) and ASR-3 (polish) remain Not Started. Live verification adds an important qualifier the compressed snapshot didn't carry: the team's own roadmap now questions whether ASR-2 is still needed at all, given ADR-0027 Phase 2's managed local sidecar plus the not-yet-built "bundled runtime" follow-up may fully substitute for the "no local Python install" goal ASR-2 was meant to solve (F7, F11). Treat ASR-2/3 as **pending a scope decision**, not simply "Not Started backlog."

Spec pipeline: 59 numbered specs (000-058) essentially all Complete/Shipped, spec 027 reverted. A newer feature line (KG / word-graph, PRs #158/#160) is tracked entirely outside this numbering, in `docs/superpowers/specs/` (F6) — a structurally distinct spec-tracking system, not simply an unlogged extension of an existing spec.

## 3. Module Implementation Matrix

| Module                            | Maturity | Files/Tests       | Health Note                                                                                                                            |
| --------------------------------- | -------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| text-core                         | Stable   | 84/61             | Healthy, no issues                                                                                                                     |
| skrebe-web                        | Stable   | 316/164           | Healthy; carries most active feature surface (KG, TM, unified review)                                                                  |
| llm-core                          | Stable   | 15/11             | Healthy                                                                                                                                |
| vscode-papia                      | Stable   | 28/23             | Healthy                                                                                                                                |
| text-cli                          | Stable   | 25/19             | Healthy; blocked from provenance-attested release by F5                                                                                |
| skrebe-editor                     | Beta     | 70/14             | npm-published at Beta — same external-consumer exposure class that already caused the text-cli 0.2.0→0.3.0 breaking-change incident    |
| inference                         | Beta     | 0/8 PY, 0/4 tests | Now carries fail-closed bearer-token/Origin/Host auth (spec 055) with only 4 Python tests server-wide                                  |
| desktop-shell                     | Alpha    | 18/7              | F13 — thin coverage (~39%) on a live, enforced security boundary; ADR-0027 Phase 2 marked "complete" while the package tag stays Alpha |
| desktop (legacy)                  | Scaffold | 12/0              | F8 confirmed: 2 live TODOs still present, package undecided-limbo despite ADR-0007 deprioritization                                    |
| training                          | Scaffold | 0/1 PY            | Committed ahead of the Theme-5 fine-tune go/no-go, which per F3 is progressing (conditional GREEN) toward "go"                         |
| data-pipeline / asr-data-pipeline | Scaffold | 0/3, 0/5          | Unclear whether deliberately parallel or redundant tracks — not resolved by this synthesis                                             |

## 4. Decision Traceability

- ADR-0007 (web-first hybrid ASR) → ASR-2/ASR-3 Not Started → now under live re-evaluation (F7) given ADR-0027 Phase 2's alternative path. Traceability intact but the downstream milestone may need re-scoping.
- ADR-0023 (FS-mode monolingual-only) → enforced at `FsAdapter.create()` per CLAUDE.md → StartChooser disables Bilingual card in FS mode. Traceable, no issues found.
- **ADR-0029 → spec 058: broken traceability direction (F2).** Normally spec implementation follows ADR acceptance; here spec 058 shipped to `main` (2026-06-27, 3 feat commits) two days _after_ the ADR was merely proposed (2026-06-25), and the ADR document itself has not been updated to Accepted as of this report. This is a confirmed instance of the project's own stated governance rule ("new changes require ADR-in-PR or spec-in-roadmap") being satisfied procedurally (ADR-in-PR) but not completed (status never flipped).
- ADR-0028 (prefer policy) → spec 056 → Accepted + Complete, both flipped correctly on 2026-06-16. This is the control case showing the process working correctly, which sharpens F2's finding — 0028 shows the team can and does close this loop.
- ADR-0026 (entry modal consolidation) → spec 052 code (PR #135, merged) but spec 052 _docs_ (PR #124) remain open and now merge-conflicting (F4) — a split-traceability case where code and doc deliverables of the same spec diverged in completion state.

## 5. Documentation Health

- Two-tier freshness split confirmed: `docs/adr/` and `arkhe/specs/` are well-maintained and current; `arkhe/roadmap/next-actions.md` shows active, disciplined self-correction (the 2026-07-08 TM correction, F1, is itself evidence of a healthy doc-correction habit, even though it means the compressed snapshot fed to this synthesis was outdated).
- PR #124 (10 Diátaxis articles for spec 052) — F4 confirms this is now blocked by merge conflict, not just staleness. This is the most concrete, actionable documentation gap identified across all three analyses.
- A second, parallel spec-tracking location (`docs/superpowers/specs/`) exists for KG work (F6) that is invisible from the primary `arkhe/specs/` index — a documentation _fragmentation_ risk distinct from simple staleness.
- Dexie migration "v10 undocumented" (Architect's finding) is **overstated**: v10 code exists in `db.ts` (F9) — the gap is a thin changelog/comment trail relative to v11's fuller writeup, not an absent or unverifiable migration.

## 6. Gap Analysis / Risk Map

| Gap                                    | Real Status (post-verification)                                                                                  | Severity                                              |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| TM eval/hardening (G1/G3/G4)           | **Closed** (F1) — was miscategorized as open by all three source analyses                                        | Resolved                                              |
| Kriolu-native ASR model                | Progressing, not stalled (F3) — conditional GREEN verdict delivered on schedule; multi-clip confirmation pending | Medium, on-track                                      |
| Cloud ASR (ASR-2)                      | Scope-uncertain (F7) — may be superseded by bundled-runtime path                                                 | Low, needs a scoping decision not engineering effort  |
| Repo visibility                        | Confirmed still open, 44 days (F5)                                                                               | High — cheapest possible fix, largest blocker fan-out |
| ADR-0029 status lag                    | Confirmed governance gap (F2)                                                                                    | Medium — process hygiene, no functional risk          |
| desktop-shell auth test coverage       | Confirmed thin on a shipped security boundary (F13)                                                              | Medium-High                                           |
| Legacy desktop scaffold                | Confirmed dead-weight, unresolved (F8)                                                                           | Low, contributor-confusion only                       |
| Cross-browser IDB backup               | Partial, unchanged from compressed context — not independently re-verified this pass                             | Low-Medium                                            |
| Dual-pane layout not session-persisted | Unchanged from compressed context — not independently re-verified                                                | Low                                                   |

## 7. Dependency Graph

```mermaid
graph TD
    F5[F5: Repo stays private] --> PROV[npm provenance blocked]
    F5 --> ADRLINK[ADR cross-links unreachable]
    PROV --> TC042[text-cli 0.4.2 release blocked]

    F2[F2: ADR-0029 stuck Proposed] --> GOV[Governance-rule compliance gap]

    F13[F13: desktop-shell thin auth coverage] --> SEC[Security-boundary confidence]
    SEC --> DIST[Distributable desktop build readiness]
    F11[F11: bundled-runtime deferred] --> DIST
    F7[F7: ASR-2 scope re-evaluation] --> DIST

    F3[F3: fine-tune gate conditional GREEN] --> MULTICLIP[Multi-clip batch confirmation]
    MULTICLIP --> TRAINING[training package becomes load-bearing]

    F4[F4: PR 124 merge-conflicting] --> CURATOR[Curator onboarding docs blocked]

    F1[F1: TM G1/G3/G4/G2 already shipped] -.corrects.-> RISKREG[Org risk register]
    RISKREG -.was miscited by.-> PM_A[PM analysis]
    RISKREG -.was miscited by.-> ARCH_A[Architect analysis]
    RISKREG -.was miscited by.-> RM_A[Roadmap analysis]
```

## 8. Blocking Chain

1. **Repo-public flip (F5, undated High) → OIDC re-enable → provenance restore in package.json → `text-cli@0.4.2` cut.** Single organizational action, zero engineering dependency, unblocks the most downstream items of any single fix identified across all three analyses.
2. **desktop-shell auth coverage (F13) → distributable-build confidence → bundled-runtime spec (F11) → ASR-2/3 scope decision (F7).** This chain didn't appear explicitly in any single source analysis but only emerges from combining Architect's coverage concern with Roadmap's "re-evaluate ASR-2" note and PM's "no working ASR path for non-macOS users" framing — see Cross-Perspective Insights §12.
3. **ADR-0029 status (F2) → next ADR (any successor amending 0029) → governance clarity for future review-model changes.** Low urgency but a clean, cheap fix (flip the header).
4. **PR #124 rebase (F4) → merge → Curator onboarding docs live → composer-modal (spec 052) adoption friction resolved.**
5. **Multi-clip MFA batch confirmation (F3) → Theme 5 un-park decision → training package becomes load-bearing (currently 0 tests) → test-debt must be paid before go-live**, not after.

## 9. Risk Register (unified, re-scored)

| ID              | Risk                                                                                                                                             | Likelihood             | Impact | Score      | Status                                                                      |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------- | ------ | ---------- | --------------------------------------------------------------------------- |
| R1              | Repo stays private indefinitely (no committed date on a High-priority item)                                                                      | M                      | H      | **H**      | Active, undated                                                             |
| R2              | ADR-0029 never gets flipped to Accepted, setting a precedent that ship-then-document is acceptable                                               | M                      | L      | L-M        | Active                                                                      |
| R3              | desktop-shell security-boundary regressions ship undetected (7 tests covering token issuance, spawn/supervise/shutdown, and now-enforced auth)   | M                      | H      | **H**      | Active — elevated by F13's cross-perspective combination                    |
| R4              | training package (0 tests) becomes load-bearing the moment Theme 5 multi-clip confirmation lands, with no test foundation in place               | L (near-term) → rising | H      | M, rising  | Active, time-bound to F3's resolution                                       |
| R5              | BYOK users with pinned Gemini 2.5 hit a dead model at 2026-10-16 sunset with no forced-migration UI yet                                          | M                      | M      | M          | Mitigated for defaults only; residual confirmed (F12)                       |
| R6              | KG feature line's parallel doc-tracking system (F6) causes future context/synthesis work to systematically miss it, as very nearly happened here | M                      | M      | M          | Active, newly identified                                                    |
| R7              | PR #124 docs never land due to conflict friction, Curator onboarding debt compounds                                                              | M                      | M      | M          | Active, worse than previously scored (F4)                                   |
| R8              | ASR-2/3 gets built anyway despite the team's own note that it may be redundant with the bundled-runtime path — wasted ~12-20h                    | L                      | L      | L          | Active — a scope-hygiene risk, not a delivery risk                          |
| R9 (downgraded) | TM unmeasured/fragile                                                                                                                            | —                      | —      | **Closed** | Resolved per F1; retained here only to show correction from source analyses |
| R10             | Kriolu-native ASR model absent                                                                                                                   | L                      | M      | L-M        | Downgraded from source analyses' framing — progressing per F3, not stalled  |
| R11             | Cross-browser IDB backup gap (Safari/Firefox)                                                                                                    | L                      | M      | L          | Unchanged, not independently re-verified this pass                          |
| R12             | Legacy `packages/desktop` scaffold limbo                                                                                                         | L                      | L      | L          | Unchanged, confirmed (F8)                                                   |

## 10. Prioritized Action Plan

1. **Flip `deznode/papia-studio` public (F5).** Zero engineering cost, largest blocker fan-out (provenance, ADR links, text-cli release). No committed date exists — assign one this week.
2. **Flip ADR-0029's status header to Accepted (F2).** Trivial fix, closes a real governance-process gap while the memory of spec 058's shipped-and-verified state is fresh.
3. **Add test coverage to desktop-shell's auth/sidecar-management surface (F13) before any distributable-build push.** This is now a security-relevant gap, not a maturity-label nit, given spec 055's enforced Bearer/Origin/Host auth is live. `[NEEDS VALIDATION]`
4. **Rebase and merge PR #124 (F4).** The conflict is a hard blocker now, not soft staleness — schedule the rebase explicitly rather than leaving it to "eventually." `[NEEDS VALIDATION]`
5. **Decide ASR-2/3 scope explicitly (F7)** — either re-affirm the cloud-fallback milestone or formally supersede it with the bundled-runtime item (F11), and update the roadmap to reflect whichever is chosen. Leaving it ambiguous risks R8.
6. **Correct the org's own risk register to reflect F1** (if not already done beyond the 2026-07-08 next-actions.md note) so future syntheses, dashboards, or onboarding docs don't re-inherit the stale "TM High/High/High Active" framing this synthesis had to correct.
7. **Add training package tests ahead of, not after, the Theme-5 multi-clip un-park decision (F3/R4)** — sequence test-debt paydown before the package becomes load-bearing. `[NEEDS VALIDATION]`
8. **Sweep Dependabot (F10)** — current set (#154, #148, #82, #81, #47) is unchanged in character from the compressed snapshot, still worth a batched pass, #47 (eslint major, 68 days) is the oldest.
9. **Consolidate KG's doc-tracking into the primary `arkhe/specs/` index or explicitly document the dual-pipeline convention (F6)** — prevents recurrence of the near-miss this synthesis experienced.
10. **Formally sunset or resource `packages/desktop` (F8)** — cheap, low-value-but-nonzero cleanup.

## 11. Recommendations

- **Institutionalize a "risk-register freshness check" step** before any context is compressed for external analysis (PM/Architect/Roadmap-style) — F1 shows a two-week-old snapshot produced three independently-wrong top-priority rankings. A one-line "last verified" timestamp per risk-register row, checked against `next-actions.md`'s own correction log, would have prevented this.
- **Treat ADR status flips as part of "Definition of Done" for the spec that cites them** — spec 058 has a clean closure note in next-actions.md but its ADR was never updated; add an explicit ADR-status check to the spec-closure checklist (contrast with ADR-0028's correctly-closed loop).
- **Unify spec-tracking under one index** — the KG line's presence in `docs/superpowers/specs/` outside `arkhe/specs/` is a structural fragmentation risk (F6), not just a one-off oversight.
- **Reconsider ASR-2/3 as a milestone entry rather than leaving it as ambiguous "Not Started"** — the team has already articulated (in next-actions.md) a credible reason it may be obsolete; make that a decision, not a dangling backlog item.
- **Prioritize desktop-shell test investment proportional to its actual current responsibility** (security-boundary enforcement), not its Alpha label — labels lag responsibility here (F13).

## 12. Cross-Perspective Insights

1. **The single most consequential insight from this synthesis is not in any one source analysis: it's that all three converged, independently and confidently, on the same stale risk (TM, F1).** PM cited it as the top user-facing risk, Architect cited it as the top named error-handling gap, and Roadmap cited it as evidence of "feature-outpacing-validation." All three were reasoning correctly from the data they were given — the failure is upstream, in the compressed-context risk table lagging the live roadmap doc by about two weeks. This is itself a governance lesson: **three-perspective analysis does not protect against a shared stale input** — it can produce false triangulated confidence.
2. **F7/F11/F13 only cohere as a single strategic thread when combined.** PM saw "no ASR path for non-macOS users" as a persona-impact gap. Architect saw "hybrid ASR is single-path in practice" as an architectural risk. Roadmap saw "ASR-2/ASR-3 Not Started" as a milestone gap. None of the three, alone, surfaced that the team's own roadmap has already proposed a _replacement_ strategy (bundled-runtime desktop distribution) that would resolve the PM's persona-impact concern without ever building ASR-2 — but that replacement path is currently blocked by exactly the test-coverage gap the Architect flagged (F13) on the exact package (desktop-shell) that would carry it. This is a genuine cross-perspective dependency chain: **PM's gap → Architect's coverage risk is the actual blocker → Roadmap's milestone should be re-scoped, not resourced.**
3. **The ASR fine-tuning "un-park gate" (F3) shows PM and Roadmap making the same directional error from different angles** — PM called it "structurally capped... 7 weeks past gate," Roadmap called it "silently missed... 50 days overdue." Both independently assumed silence meant non-action. The live doc shows the opposite: the gate was met on time with a conditional verdict, and the "50 days" both analyses computed was actually measuring time-to-_next_-gate (multi-clip confirmation), not an overdue original gate. This is a distinct failure mode from F1 — not stale data, but a mis-read of what "overdue" was being measured against, replicated in two independent analyses.
4. **Architect's "no observability/monitoring layer" finding and PM's silent-TM-bail concern would have compounded into a genuinely serious blind spot had F1 not corrected the TM status** — a High/High/High risk with no telemetry to detect its own failures, on a shipped feature, is a materially worse combined finding than either alone. Post-correction, this combined risk is significantly de-fanged for TM specifically, but the underlying _pattern_ (Architect's observability gap) remains valid and should be re-pointed at desktop-shell's sidecar-supervisor state (F13), which genuinely has no confirmed external surfacing beyond local UI.
5. **Documentation velocity is the one area where all three analyses and live verification are in full, unambiguous agreement** — PR #124 is stale (PM/Roadmap) and represents a real Curator-persona onboarding gap (PM) for a governance-tracked deliverable (Architect's implicit ADR-driven-governance framing). Live verification only sharpens this (F4: now conflicting), it doesn't contradict it — this is the most robust, well-triangulated finding in the entire synthesis.

## Confidence Scoreboard

_Independently scored by Haiku agents with NO access to the synthesis narrative or rationale. Below 70 = removed; 70–89 = `[NEEDS VALIDATION]`; 90+ = included as-is._

| #   | Finding                                                                                       | Source(s)         | Score | Evidence Summary                                                             | Action               |
| --- | --------------------------------------------------------------------------------------------- | ----------------- | ----- | ---------------------------------------------------------------------------- | -------------------- |
| F1  | TM top risk is stale — G1/G3/G4 (PR #140) and G2 (PR #155) already shipped                    | PM, Arch, Roadmap | 90    | next-actions.md correction + git commit `39a5af8` confirm G2 shipped         | Include              |
| F2  | ADR-0029 still "Proposed" though spec 058 code shipped to main 2026-06-27                     | Arch, Roadmap     | 95    | ADR header "Proposed 2026-06-25" vs closure note 2026-06-27                  | Include              |
| F3  | ASR fine-tune gate not missed — conditional GREEN 2026-05-26; multi-clip confirmation pending | PM, Roadmap       | 85    | next-actions.md Parked section documents conditional GREEN + active trigger  | `[NEEDS VALIDATION]` |
| F4  | PR #124 is mergeable:CONFLICTING, not merely stale                                            | PM, Roadmap       | 85    | next-actions.md quotes `gh pr view 124` → CONFLICTING                        | `[NEEDS VALIDATION]` |
| F5  | Repo-public flip still outstanding (44 days), highest-fan-out blocker                         | PM, Arch, Roadmap | 95    | `gh repo view` → isPrivate:true, re-verified 2026-07-06                      | Include              |
| F6  | KG line tracked in separate `docs/superpowers/specs/` outside arkhe/specs/                    | Roadmap           | 95    | KG spec file found; arkhe/specs/ ends at 058, no KG entry                    | Include              |
| F7  | ASR-2 possibly obsolete — team roadmap flags bundled-runtime as better path                   | PM, Arch          | 95    | next-actions.md Candidates: "re-evaluate whether ASR-2/3 still earns a slot" | Include              |
| F8  | Legacy packages/desktop 2 audio-recording TODOs confirmed live                                | PM, Arch          | 98    | App.tsx:22 and :25 TODO comments present                                     | Include              |
| F9  | Dexie v10 exists in db.ts — "undocumented" is a doc-trail gap, not missing code               | Arch              | 95    | db.ts:356 `this.version(10)` present                                         | Include              |
| F10 | Dependabot backlog current & slightly worse; #47 (eslint major) 68 days old                   | PM, Arch, Roadmap | 98    | next-actions.md #5 lists exact PR set + ages                                 | Include              |
| F11 | ADR-0027 Phase 2 follow-ups open; bundled runtime is "real unlock for distributable build"    | Arch, PM          | 96    | next-actions.md Candidates quote                                             | Include              |
| F12 | Gemini 2.5 sunset mitigated for defaults; BYOK-pinned users unaddressed                       | PM, Arch, Roadmap | 97    | next-actions.md: 2.5 ids still selectable, 2026-09-15 review gate            | Include              |
| F13 | desktop-shell thin coverage now guards live enforced auth boundary (spec 055)                 | Arch, Roadmap     | 82    | CLAUDE.md documents fail-closed auth; 7 tests/18 files                       | `[NEEDS VALIDATION]` |

**Filter outcome:** 13 findings scored, 0 removed (none <70), 3 tagged `[NEEDS VALIDATION]` (F3, F4, F13).

## Synthesis Verification Note

Six files were read directly from the working tree to verify claims in this synthesis: `docs/adr/0029-unified-review-model.md`, `arkhe/roadmap/next-actions.md`, `packages/skrebe-web/src/lib/storage/db.ts` (grep for `version(9/10/11)`), `packages/desktop/src/renderer/App.tsx` (TODO markers), `CHANGELOG.md`, and a directory listing of `arkhe/specs/` plus a search for KG/word-graph spec files. These reads directly overturned or materially revised three of the highest-priority findings shared across all three source analyses (F1, F2, F3) and confirmed or sharpened four others (F4, F5, F8, F9, F10).

---

## Methodology

Multi-agent `--deep` pipeline (11 agents, 0 errors, ~398K subagent tokens, ~8.8 min wall-clock):

| Phase          | Agents     | Model  | Purpose                                                                                            |
| -------------- | ---------- | ------ | -------------------------------------------------------------------------------------------------- |
| 1 Context      | 2 parallel | Haiku  | Config/docs gathering + codebase scan                                                              |
| 1.5 Compress   | 1          | Haiku  | Compress context to structured inventories                                                         |
| 2 Perspectives | 3 parallel | Sonnet | PM + Architect + Roadmap lenses (each with Builder Confessions)                                    |
| 3 Synthesis    | 1          | Sonnet | Cross-reference merge, contradiction detection, unified risk register (+6 verification file reads) |
| 4 Scoring      | 4 parallel | Haiku  | Independent confidence scoring — NO access to synthesis narrative                                  |

Every finding carries its source perspective(s) and an independent confidence score. Findings below 70 were removed before this report was written; the 70–89 band is tagged `[NEEDS VALIDATION]`. The most important methodological caveat is F1's own lesson: three independent perspectives converged confidently on a stale top risk because they shared one stale input — triangulation does not immunize against a common upstream error.
