---
generated: 2026-12-22
commit: 823ccd3
source: /roadmap next
---

<!-- 2026-12-22 recalculation: triggered by git drift (13 feat/fix commits since fc3c9b2)
     and a stale status doc. Merge-based — uncompleted items carried, user additions
     preserved. Post-v0.17.0, post-#249. -->

## Recommended Next Actions

1. **Launch Skrebe** — Highest priority, owner: you. All code and docs gates are closed and live on papia.studio as of 2026-12-22 (v0.17.0, #244–#249). Remaining steps, in order: (a) set a Gemini billing alert — the rate limiter fails open after 1 s if Upstash is slow (`lib/rate-limiters.ts`); (b) review the 4 new Kriolu lines in the launch doc's "Kriolu to review" table; (c) record the 58 s demo signed in or with your own key (anonymous quota is 5 AI requests/hr); (d) post YouTube → Facebook/WhatsApp (Kriolu captions) → LinkedIn (native video). Script and posts: [launch doc](https://claude.ai/artifact/HqztXg6FEufZfztxZYkFWX).

2. **CI: boot the production build before merge** — High. The 2026-12-21 outage (next 16.2.12 → 16.3.1 via #200; `@swc/helpers` 0.5.23 ESM files missing from `.next/standalone`) passed every CI check, because no job starts `packages/skrebe-web/server.js`. Add a job to `.github/workflows/ci.yml` that builds the standalone output (or the Docker image), starts it, and curls `/api/health`. #246's `outputFileTracingIncludes` and `fly.toml` `[deploy] strategy = 'bluegreen'` limit the damage; this catches the next one before deploy.

3. **Refresh `docs/PROJECT-STATUS.md` (`/roadmap update`)** — Low effort. `**Last updated:** 2026-08-19`. Missing spec 070 (Kriolu app surface, #213/#219), the v0.17.0 release (`aedc5f5`), #244–#249, the `@swc/helpers` outage and the blue-green deploy switch.

4. **Close #157 (AI Draft on an empty target never writes the Kriolu pane)** — Trivial. Re-tested 2026-12-22 on `main` (dev server, Playwright): both the toolbar **AI Draft** button and the empty pane's **Make a draft** CTA fill the Kriolu pane ("Barku ta sai di portu di Mindelo as 6 di manhan."; "Klinika ta abri as 8."). Close with that evidence.

5. **Sweep Dependabot — 7 open, 3 majors** — Medium. #243 prod-minor-patch group (24 updates; likely includes `next` — re-check whether #246's `@swc/helpers` include is still needed and smoke the standalone build before merging), #241 dev-dependencies group (15), #240 `marocchino/sticky-pull-request-comment` 3 → 4, #204 `actions/checkout` 6 → 7. Majors, each on its own: **#208 `typescript` 5.9 → 7.0**, **#230 `eslint` 9 → 10**, **#47 `@eslint/js` 9 → 10** (open since 2026-04-29). The 2026-08-19 list (#199/#198/#196/#195/#82/#81) is all closed.

6. **S12 Step 3 — read the recurrence data, then decide the suggest-to-save UI** — Medium. _(carried from 2026-08-19 — 125 days; still relevant?)_ `selectReadyCandidates` in `packages/skrebe-web/src/lib/proofread/correction-stats.ts` still has no caller outside its own module and tests. Read accumulated `bundle.reviewLog` data against the gate (`DEFAULT_SUGGEST_TO_SAVE_THRESHOLD = 3`, `MIN_DISTINCT_PARAGRAPHS = 2`) before building UI. Spec 059 `spec.md:4` still reads `Status: In Progress`.

7. **Glossary Curation & Easy Sharing UX (GLO-002 + Preset Sharing)** — Medium. _(carried from 2026-08-19 — 125 days)_ Remaining: (a) a `papia.addToGlossary` VS Code command — still absent from `vscode-papia/package.json` (0 matches 2026-12-22); (b) URL/Gist sharing for community glossaries.

8. **Live-smoke spec 058's bilingual AI-Draft per-hunk inline diff** — Medium. _(carried from 2026-07-06 — 169 days; still relevant?)_ Needs a pass that re-drafts over an existing Kriolu target. The 2026-12-22 #157 re-test covered only the empty-target whole-draft path.

### Candidates (not in priority order)

- **Spec doc integrity: specs 059, 069 and 070 read as unfinished** — `arkhe/specs/059-suggest-to-save-feedback-loop/tasks.md` is **0/24** checked and its `spec.md` **0/30**, while `wave-3-context.md` records "6 of 6 tasks completed, PASS"; `arkhe/specs/069-curated-demo-seed/spec.md` is **0/10** while its `tasks.md` is fully `[x]`; `arkhe/specs/070-kriolu-app-locale/spec.md` still says `Status: Draft` though it shipped in #213/#219 and v0.17.0. Every future audit will re-flag all three.
- **Next.js 16.5 upgrade** — `next@16.5.3` pins `@swc/helpers` 0.5.24; may let #246's `outputFileTracingIncludes` go. Smoke the standalone build either way.
- **Gemini model watch — `gemini-3.1-flash-lite` shuts down 2027-05-07; review by 2027-04-07.** It is the default in `lib/ai-providers.ts` and `@papia/text-cli`. (Replaces the Gemini 2.5 sunset watch, whose 2026-10-16 date has passed.)
- **Standalone Language Server Daemon (`papia daemon`)** — Scaffold an LSP daemon mode in `@papia/text-cli` for real-time ALUPEC diagnostics and glossary checks in Neovim, Zed, Helix, and Cursor.
- **Bare-Verb Negation (`nau`) & Dialect Rule Toggles (Badiu / Sampadjudo)** — Extend `ka-negation.ts` to handle bare-verb `nau` cases (`bo nau sabi` → `bo ka sabi`) and enforce Badiu vs Sampadjudo dialect preferences.
- **100% Offline Local LLM Suggestions (Ollama / LocalAI)** — Add Ollama/LocalAI provider adapter to `@papia/llm-core` for privacy-first, offline AI suggestions.
- **Sync the `kriolu-proofread` consumer (skola.dev) for the #150 overcorrection critic** — Validate whether downstream consumer needs a bump.
- **ADR-0027 deferred follow-ups — Windows Job Objects + bundled Python runtime + token rotation** — Distributable desktop build enablers.
- **ASR-2 / ASR-3: Cloud Modal endpoint + status indicator** — ~12-20h combined. `papia-asr.modal.run` returned 404 on 2026-12-21; `/papia` shows "Coming soon" in a browser until this lands.

### Parked

- **Theme 5: Whisper LoRA fine-tune for Brava Kriolu** — Un-park gate conditionally satisfied.
- **Deep-link non-goals** — deferred from PR #85 spec.

### User-Added

- **Roadmap Verification & Backlog Audit Pass (2026-07-31)** — Reviewed roadmap, verified glossary/preset integration posture, corrected dialect naming (Sampadjudo / Sanpajudu vs Badiu), and documented candidate workstreams for future prioritization.

### Recently Closed (verified 2026-12-22 — do not re-suggest)

- **60-second tutorial screenshot retaken from papia.studio** — PR #249 (`823ccd3`, 2026-12-22), deployed.
- **VS Code card links to the sideload install steps** (Marketplace listing doesn't exist) — PR #248 (`a83ab26`, 2026-12-22), deployed.
- **Flaky `EntryDetail.test.tsx` CI failures** — PR #247 (`a98a226`, 2026-12-22): `afterEach(cleanup)` registered once in `src/test/setup-dom.ts`.
- **Production outage: standalone build missing `@swc/helpers` ESM files** — PR #246 (`bc3ba26`, 2026-12-22), plus blue-green deploys. Prod was rolled back to v41 during the incident, then redeployed.
- **Tutorial fixes: wrong Kriolu (`mañan`, "bus"), button names, two nonexistent shortcuts** — PR #245 (`b38e279`, 2026-12-21).
- **Papia "Coming soon" in the app nav and on `/papia` (P0-2)** — PR #244 (`b7715e7`, 2026-12-21).
- **Repo `deznode/papia-studio` made public** — 2026-12-21, after a full-history secret audit; GitHub secret scanning + push protection on.
- **v0.17.0 umbrella release** — `aedc5f5`, 2026-12-21 (specs 068 + 070, text-cli 0.5.0, vscode-papia 0.6.0).
- **Clerk sign-in under `/kea` on a deployed build** — verified 2026-08-19 against live prod (post-auth landing hop unconfirmed).
- **#189: `mas` / `ma` normative contradiction** — resolved 2026-08-19. (#190 still blocked on `mé`; #172 open.)
- **Spec 069: Curated Demo Seed Content** — Shipped direct to `main`, no PR: `fb5b88f` (2026-08-14) + `fc3c9b2` (2026-08-19).
- **Spec 068: Kriolu UI locale** — Shipped in PR #197 (`5e90562`, 2026-08-12).
- **Spec 067: Nameable proofread eval gates** — Shipped in PR #188 (`261f64e`, 2026-08-07).
- **Spec 065: Skrebe Launch Gate** — Shipped in PR #186 (`2b13a89`, 2026-08-05).
- **Spec 064: Reproducible ALUPEC Lexicon Build Pipeline** — Shipped in PR #185 (`ef72984`, 2026-08-07).
- **Strict-spec + privacy + panel primitives** — Shipped in PR #180 (`9923fbb`, 2026-08-02).
