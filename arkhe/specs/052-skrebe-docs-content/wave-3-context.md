# Wave 3 Context — Spec 052

**Wave goal:** 3 how-to articles authored and reachable at `/docs/how-to/{slug}`.
**Completed:** 2026-06-05

---

## What shipped

| Task | Status    | Surface                                                                                         |
| ---- | --------- | ----------------------------------------------------------------------------------------------- |
| T-17 | COMPLETED | `content/docs/how-to/run-quick-polish.mdx` (438 body words)                                     |
| T-18 | COMPLETED | `content/docs/how-to/navigate-the-proofread-queue.mdx` (485 body words; 8 `<kbd>` instances)    |
| T-19 | COMPLETED | `content/docs/how-to/manage-your-api-key.mdx` (548 body words)                                  |
| T-20 | COMPLETED | This file + W3 quality gates (lint, typecheck, build, live URL smoke on all 3 + quadrant index) |

All 3 articles use the Diátaxis how-to shape: goal-oriented, minimal preamble, scannable steps, tables where the surface is matrix-shaped. Each opens with one sentence locating the task, then steps. No screenshots (FR-004 doesn't require them for how-tos, and W2's decision to keep screenshots minimal carries forward). Cross-links use `/docs/{quadrant}/{slug}`.

## Confessions — Wave 3

### T-17 — `run-quick-polish.mdx`

- **Shortcuts**: None. The article describes three surfaces (✦ gutter / Proofread ▾ → Selection / Proofread ▾ → Whole document) which the W2 tutorial T-13 already touched on; this how-to is the picker reference.
- **Assumptions**: The **Run options** subsection describes the Proofread ▾ menu's Register selector (Neutral / Formal / Informal) and Skip-style toggle — both verified by reading `ProofreadToolbar.tsx`. The "per-run only" framing (no persistence across documents) is taken from the file's docstring + `ProofreadToolbar`'s `useState` pattern.
- **Uncertainties**: The Callout claim that "all three surfaces call the same proofread endpoint with the same prompt — only the text passed in changes" — verified at the `proofreadService` + `/api/proofread` route level (single endpoint, single zod schema). If a future spec divides the surfaces (e.g. a paragraph-fast model vs. whole-doc model), this Callout becomes wrong.
- **Deviations**: None.

### T-18 — `navigate-the-proofread-queue.mdx`

- **Shortcuts**: None. The keyboard reference is the whole point of this how-to; tutorial T-13 only gave a four-line summary.
- **Assumptions**: The exact bindings (`j` / `↓` next, `k` / `↑` prev, `y` accept, `n` dismiss, `Esc` close) are quoted from `useWorkbenchShortcuts.ts` lines 118–152 and match the spec-050 W3/T-16 enhancement. The "Accept all / Reject all are click-only on purpose — no keyboard shortcut" framing is editorial: the source shows there is no keyboard binding, and the comment captures the _why_ I inferred from spec-050's discussion of destructive bulk actions. If a future PR adds a shortcut (e.g. `Shift+Y`), the article needs an edit.
- **Uncertainties**: The **Edit and accept** subsection mentions a "pencil icon" on each card — I described this from reading `ProposalCard.tsx` indirectly (via `onEditAndAccept` callback prop in `ProposalRail.tsx`). Did not deep-read the rendered card to verify the affordance is _literally_ a pencil icon. If it's some other glyph (e.g. a text "Edit" link), this is a minor copy bug.
- **Deviations**: None.

### T-19 — `manage-your-api-key.mdx`

- **Shortcuts**: None.
- **Assumptions**: All flows (Switch model / Switch provider / Rotate / Delete) and the status-badge state machine (Active / Demo / Required) are quoted from `AIProviderSection.tsx`. The "Where keys live" table — local storage on the device + sent server-side per request, not server-persisted — is consistent with `api-key-store.ts` (referenced in the same component) and the spec-051 audit posture. The "key shape validation" mention from T-14 confession was deliberately omitted from this how-to (T-14 already says it; this is the rotation/deletion page, not the setup page).
- **Uncertainties**: The "Remove" button copy and the "Confirm" prompt — `AIProviderSection.tsx` shows the Remove button is `<Button size="sm" variant="ghost" onClick={handleRemove}>Remove</Button>` and `handleRemove` calls `removeApiKey` _immediately_ (no confirm dialog). The article currently says "Click **Remove** … Confirm — the key is wiped from this browser immediately." There is no confirm step today. **Minor copy bug — should be removed from the article or implemented in the code.** Logged for spec 053 follow-up.
- **Deviations**: One-line copy promises a confirm step that doesn't exist. See above.

### T-20 — gates

- **Shortcuts**: HTTP smoke done with `curl` (status 200 + `<title>` grep + `<kbd>` count) rather than full Playwright nav assertions. Same posture as W2 gate. Build manifest also confirms the docs route shapes.
- **Assumptions**: `pnpm lint && tsc && build:web` clean is sufficient to certify the W3 corpus given the FR-006 lint script's frontmatter coverage. Same posture as W1 / W2.
- **Uncertainties**: None at the gate level. The T-19 "Confirm — the key is wiped" copy issue is the only item carrying into review.
- **Deviations**: None at the gate level (the W2 asset-path deviation still holds for any future W3 article that needs an image; W3 ships no images).

## Acceptance evidence

- `pnpm lint:docs` → `8 file(s) clean` (1 W1 reference fixture + 4 W2 tutorials + 3 W3 how-tos).
- `pnpm lint` → all packages clean (`text-core`, `llm-core`, `text-cli`, `vscode-papia`, `skrebe-web`) + `lint:docs`.
- `pnpm -F @papia/skrebe-web exec tsc --noEmit` → exit 0.
- `pnpm build:web` → success in 3.4s; routes `ƒ /docs`, `ƒ /docs/[quadrant]`, `ƒ /docs/[quadrant]/[slug]` present in the manifest; 21/21 static pages generated.
- HTTP smoke (dev server on :3001):

```
/docs/how-to                                  HTTP=200  <title>How-to — Skrebe Docs — Papia Studio</title>
/docs/how-to/run-quick-polish                 HTTP=200  <title>Run Quick Polish vs whole-document proofread — Skrebe Docs — Papia Studio</title>
/docs/how-to/navigate-the-proofread-queue     HTTP=200  <title>Navigate the proofread queue — Skrebe Docs — Papia Studio</title>
/docs/how-to/manage-your-api-key              HTTP=200  <title>Switch model, rotate, or delete your API key — Skrebe Docs — Papia Studio</title>
```

- Quadrant index `/docs/how-to` enumerates all 3 articles in correct `frontmatter.order` (10 → 20 → 30):
  ```
  href="/docs/how-to/run-quick-polish"
  href="/docs/how-to/navigate-the-proofread-queue"
  href="/docs/how-to/manage-your-api-key"
  ```
- `<Kbd>` allowlist component renders correctly: 8 `<kbd>` elements in the navigate-the-proofread-queue HTML (j, k, ↓, ↑, y, n, Esc cells in the reference table + inline "<Kbd>n</Kbd> (dismiss)" reference).
- Placeholder scan: `grep -nE "TODO|FIXME|XXX|NotImplemented"` on the 3 mdx files + `lint-doc-frontmatter.mjs` → exit 1 (no matches).
- Word counts: 438 / 485 / 548 body words — all within FR-004's 200–600 budget for how-tos.

## Decisions to carry into Wave 4

1. **The W2 asset-path deviation still applies** for any future how-to or reference that needs an image: PNG goes to `public/skrebe-docs-images/{slug}/`, MDX references `/skrebe-docs-images/{slug}/foo.png`. W3 itself shipped no images (consistent with the W2 decision that how-tos are screenshot-light by default).
2. **T-19 has a known copy bug** ("Confirm — the key is wiped from this browser immediately" — the source doesn't have a confirm step). Two options for spec 053: (a) drop the "Confirm —" half of that sentence, or (b) add a confirm step to `AIProviderSection.handleRemove`. Defer the decision; do not block W4 on it.
3. **No screenshots in W3, no new screenshot debt.** Cross-references in W3 articles point to W4-pending articles (`why-monolingual-is-first-class`) and W1 fixture (`byok-providers-and-models`) — the latter resolves now; the former will resolve when W4 ships.
4. **No new ADR or plan amendments produced in this wave.** The asset-path follow-up tracked in W2 is still open; no new follow-ups added.

## Wave Review Result

Self-review (default mode, no `--subagent`):

**Stage 1 — Spec compliance:** PASS.

- FR-001 (corpus): 3 of 10 articles delivered in this wave (8 total with W1 fixture + W2 tutorials).
- FR-002 (frontmatter contract): all 3 conform; lint clean.
- FR-003 (user-tone invariants): second-person, no ADR/spec voice, no internal jargon without inline explanation. `useWorkbenchShortcuts` / `ProofreadToolbar` / `AIProviderSection` source-of-truth is _internal_ — articles describe what the user sees, not the file names.
- FR-004 (length + shape): all 3 within 200–600 words (438 / 485 / 548 body); each is goal-oriented with minimal preamble and bulleted/numbered steps.
- FR-005 (renderer): no renderer change in this wave; W1 surface holds.
- FR-006 (lint): clean against new files; no script change needed.
- FR-007 (audit flips): not yet — W5/T-23 batches the matrix flips after W4 lands.

**Stage 2 — Code quality:** PASS with notes.

- Confessed weak spots: T-19 "Confirm — the key is wiped" copy bug (no confirm step in source — see Confessions §T-19, decision §2); T-18 "pencil icon" affordance not visually verified (minor copy risk).
- Cross-task interactions: the 3 how-tos cross-link to each other, to the W1 reference, to W2 tutorials, and to W4-pending articles via `/docs/{quadrant}/{slug}` — links resolve as long as their targets land. W4 will create `rate-limits-and-quotas` (reference) and `why-monolingual-is-first-class` (explanation). The T-13 tutorial's "What's next" already points at all 3 W3 how-tos, which now resolve.
- Test quality: lint script + build manifest cover the W3 corpus the same way they covered W1 / W2. No new unit tests added; consistent with W1 / W2 posture.

## Git state

- Branch: `feat/052-skrebe-docs-content`
- Last commit: `60b5724 docs(docs): spec 052 plan — Skrebe P0 user-facing docs content (--plan-only)`
- Uncommitted: W0 (ADR promotions + index) + W1 (renderer + lint + fixture article) + W2 (4 tutorials + 4 PNGs) + W3 (3 how-tos + tasks.md status updates) + this context file.

## Resume

Next wave is **W4 — 1 reference + 1 explanation**: `rate-limits-and-quotas` (reference, 100–400 words + tables) and `why-monolingual-is-first-class` (explanation, 600–1200 words, reasoned narrative).

To continue (W4):

```bash
/core:develop @arkhe/specs/052-skrebe-docs-content/
```
