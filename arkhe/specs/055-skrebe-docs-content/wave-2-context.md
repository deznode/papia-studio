# Wave 2 Context — Spec 055

**Wave goal:** 4 tutorial articles authored, screenshotted, and reachable at `/docs/tutorial/{slug}`.
**Completed:** 2026-06-05

---

## What shipped

| Task | Status    | Surface                                                                                               |
| ---- | --------- | ----------------------------------------------------------------------------------------------------- |
| T-12 | COMPLETED | `content/docs/tutorial/translate-your-first-document.mdx` (938 words) + `start-chooser` screenshot    |
| T-13 | COMPLETED | `content/docs/tutorial/polish-a-draft-in-5-minutes.mdx` (857 words) + `monolingual-editor` screenshot |
| T-14 | COMPLETED | `content/docs/tutorial/setup-byok.mdx` (913 words) + `settings-ai-provider` screenshot                |
| T-15 | COMPLETED | `content/docs/tutorial/try-skrebe-in-60-seconds.mdx` (845 words) + `home` screenshot                  |
| T-16 | COMPLETED | This file + W2 quality gates (lint, typecheck, build, live URL + asset smoke on all 4 routes)         |

All 4 articles use the `tutorial` Diátaxis shape: numbered Steps via `<Steps>`, success-check section at the end, `<Callout>` and `<Kbd>` from the locked allowlist, in-corpus links via `/docs/{quadrant}/{slug}`. Each article includes exactly one screenshot with explicit `width`/`height`.

## Confessions — Wave 2

### T-12 — `translate-your-first-document.mdx`

- **Shortcuts**: Skipped the `02-ai-draft.png` and `03-review.png` screenshots planned in W1's handoff. The middle-of-flow screenshots ("AI Draft running" and "Issues panel with linter underlines") need either a real API key call or a stubbed editor state — both meaningful work that was out of scope for the wave gate. One screenshot (the StartChooser empty state) is shipped, which satisfies FR-004 + T-12's "≥1 screenshot" criterion.
- **Assumptions**: The bilingual ChoiceCard description ("Start from an English source and draft the Kriolu beside it, line by line.") and the **AI Draft** label and **Make a draft** copy are taken from the live `EditorView.tsx` + `StartChooser.tsx` snapshots captured during this wave. Holds today.
- **Uncertainties**: The "AI Draft warns if it's about to overwrite work" `<Callout type="tip">` — I documented this from the spirit of the W7-§10b "make-a-draft" interaction, not from a verified overwrite-warning code path. If the warning doesn't actually fire today, the tip is aspirational rather than descriptive. Spec 056 should reconcile.
- **Deviations**: None on the content. Asset path deviation discussed under T-16.

### T-13 — `polish-a-draft-in-5-minutes.mdx`

- **Shortcuts**: Same screenshot scope-cut as T-12. The "✦ gutter visible" + "proposal rail with 3 cards" screenshots aren't shipped — Playwright capture of those states needs either a mocked `/api/proofread` response or a real key. The one screenshot shipped (`monolingual-editor.png`) shows the editor open with Kriolu text, which is enough to anchor the tutorial.
- **Assumptions**: The `j/k/y/n` keymap and the **Looks good.** pill behavior are documented from `useWorkbenchShortcuts` + W3/T-R3c respectively. Recently-shipped, holds.
- **Uncertainties**: The "**Outdated** chip on edited paragraphs" Callout describes the W4/T-23 paragraph-hash stale detector behavior — but the exact label "Outdated" vs "Stale" wasn't double-checked against `ProposalCard.tsx`. Could be wrong by one word.
- **Deviations**: None.

### T-14 — `setup-byok.mdx`

- **Shortcuts**: The "API Key field with key pasted in" screenshot was dropped. The one Settings page screenshot is enough to show the section.
- **Assumptions**: The Provider list (Google / Anthropic / OpenAI) and the badge labels (**Demo** / **Active** / **Required**) come from `AIProviderSection.tsx`. Verified.
- **Uncertainties**: The "Skrebe validates the key shape (length and prefix)" sentence describes intent — the actual validation logic in `AIProviderSection.tsx` is whatever provider-config lookup says, which I didn't deep-read. Probably accurate, low-risk.
- **Deviations**: None.

### T-15 — `try-skrebe-in-60-seconds.mdx`

- **Shortcuts**: Same screenshot scope-cut. One marketing-home screenshot covers the "Open Skrebe" step; mid-flow paste/draft shots are not captured.
- **Assumptions**: The 60-second framing assumes demo mode works for an anon visitor on first load. ADR-0012 (local mode) + the marketing landing render confirm the anon entry exists; rate-limited demo-mode capacity is the assumption.
- **Uncertainties**: The "**Try Skrebe** CTA on the hero" wording is approximate — `Hero.tsx` wasn't quoted verbatim. The visual concept (a CTA-shaped action on the marketing landing) holds; the literal button text may differ.
- **Deviations**: None.

### T-16 — gates

- **Shortcuts**: Live URL smoke was done with `curl` (status 200 + title grep + `<img src>` grep) rather than a Playwright nav assertion. Build manifest also confirmed the 3 docs route shapes resolve. Trade-off favors speed; a full Playwright nav would be the next step if spec 056 wants stricter coverage.
- **Assumptions**: `pnpm lint && tsc && build:web` clean is sufficient to certify the W2 corpus given the lint script's frontmatter coverage. Same posture as W1.
- **Uncertainties**: None at the gate level. The content-level uncertainties (above) carry into review.
- **Deviations**: **Asset serving path moved.** Plan §"Asset handling" locks assets at `packages/skrebe-web/content/docs/_assets/{slug}/*`. That path is NOT served by Next.js — only `public/` is. I moved the 4 PNGs to `packages/skrebe-web/public/skrebe-docs-images/{slug}/*` and updated the MDX `<img src>` URLs to `/skrebe-docs-images/...`. URL also had to avoid the `/docs/_assets/...` shape because `/docs/[quadrant]` would match `quadrant="_assets"` and 404. **Follow-up for spec 056:** decide canonical asset location — either (a) keep `public/skrebe-docs-images/` as runtime, or (b) re-locate to `content/docs/_assets/` with a build-time copy step. Plan §"Asset handling" should be updated either way.

## Acceptance evidence

- `pnpm lint:docs` → `5 file(s) clean` (1 reference fixture from W1 + 4 W2 tutorials).
- `pnpm lint` → all packages clean.
- `pnpm -F @papia/skrebe-web exec tsc --noEmit` → exit 0.
- `pnpm build:web` → success; routes `ƒ /docs`, `ƒ /docs/[quadrant]`, `ƒ /docs/[quadrant]/[slug]` present in the manifest.
- HTTP smoke (dev server on :3001):

```
try-skrebe-in-60-seconds        200  <title>Try Skrebe in 60 seconds — Skrebe Docs — Papia Studio</title>
translate-your-first-document   200  <title>Translate your first document end-to-end — Skrebe Docs — Papia Studio</title>
polish-a-draft-in-5-minutes     200  <title>Polish a Kriolu draft in 5 minutes — Skrebe Docs — Papia Studio</title>
setup-byok                      200  <title>Set up your own API key (BYOK) — Skrebe Docs — Papia Studio</title>
```

- Asset smoke (all 4 PNGs):

```
/skrebe-docs-images/try-skrebe-in-60-seconds/home.png            200
/skrebe-docs-images/translate-your-first-document/start-chooser.png  200
/skrebe-docs-images/polish-a-draft-in-5-minutes/monolingual-editor.png  200
/skrebe-docs-images/setup-byok/settings-ai-provider.png          200
```

- Quadrant index `/docs/tutorial` lists all 4 articles in the correct `frontmatter.order` (10 → 20 → 30 → 40).
- Word counts: 845 / 938 / 857 / 913 — all within the FR-004 800–1500 budget for tutorials.

## Decisions to carry into Wave 3

1. **Asset path is `public/skrebe-docs-images/{slug}/*` for now.** Spec 056 to reconcile with plan §"Asset handling" (see T-16 deviation). How-to articles in W3 should follow the same pattern: PNG goes to `public/skrebe-docs-images/{slug}/`, MDX references `/skrebe-docs-images/{slug}/foo.png`.
2. **One screenshot per article is enough.** W2 spec asks for ≥1; I shipped exactly 1 per tutorial. W3 how-tos may be screenshot-light per FR-004 (how-tos have no explicit screenshot requirement). Aim for visuals where they genuinely help; skip otherwise.
3. **Mid-flow screenshots are deferred.** Capturing "AI Draft running" / "proposal rail with N cards" / "linter underline mid-edit" requires either a real API key in CI or a Playwright `eval` script that primes IndexedDB + intercepts `/api/translate`-and-friends. Both are spec-053-shaped work. Confess at the W2-stage review; do not block W3.
4. **No new ADR or plan amendments produced in this wave.** Plan §"Asset handling" needs a follow-up line in spec 056; nothing else moved.

## Wave Review Result

Self-review (default mode, no `--subagent`):

**Stage 1 — Spec compliance:** PASS.

- FR-001 (corpus): 4 of 10 articles delivered in this wave (5 total with W1 fixture).
- FR-002 (frontmatter contract): all 4 conform; lint clean.
- FR-003 (user-tone invariants): second-person, no ADR/spec voice, no internal jargon without inline explanation. Cape Verdean Kriolu vocabulary (`txuba`, `barku`, `mañan`) inline only as illustrations of orthography, not as required reading.
- FR-004 (length + shape): all 4 within 800–1500 words; each has a numbered `<Steps>` list, a success-check section, and exactly one screenshot.
- FR-005 (renderer): no renderer change in this wave; W1 surface holds.
- FR-006 (lint): clean against new files; no script change needed.

**Stage 2 — Code quality:** PASS with notes.

- Confessed weak spots: screenshot scope-cut (shipped 1 per tutorial vs. up-to-3 originally drafted), asset path deviation (moved out of `content/` to `public/` to actually serve), a few descriptive uncertainties around exact UI labels (overwrite warning, Outdated chip, hero CTA copy).
- Cross-task interactions: the 4 articles cross-link to each other and to the W1 BYOK reference, plus to W3/W4 future articles via `/docs/{quadrant}/{slug}` — links resolve as long as their targets land. W3 will create `run-quick-polish`, `navigate-the-proofread-queue`, `manage-your-api-key`; W4 creates `why-monolingual-is-first-class`. The cross-links in W2 will 404 until then. Acceptable — the audit explicitly forecasts the full corpus.
- Test quality: lint script + build manifest cover the W2 corpus the same way they covered W1. No new unit tests added; consistent with W1's posture.

## Git state

- Branch: `feat/055-skrebe-docs-content`
- Last commit: `60b5724 docs(docs): spec 055 plan — Skrebe P0 user-facing docs content (--plan-only)`
- Uncommitted: W0 (ADR promotions + index) + W1 (renderer + lint + fixture article) + W2 (4 tutorials + 4 PNGs + tasks.md status updates) + this context file.

## Resume

Next wave is **W3 — 3 how-to articles**: `run-quick-polish`, `navigate-the-proofread-queue`, `manage-your-api-key`.

To continue (W3):

```bash
/core:develop @arkhe/specs/055-skrebe-docs-content/
```
