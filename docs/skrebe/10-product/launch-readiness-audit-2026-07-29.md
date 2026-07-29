---
title: Launch Readiness Audit — Papia Studio
date: 2026-07-29
status: Findings
audience: Product / Engineering
---

# Launch Readiness Audit — Papia Studio

**Date:** 2026-07-29
**Target:** `https://papia.studio` (production), with `localhost:3001` used to reproduce and isolate.
**Scope:** Full public surface — `/`, `/docs/*`, `/skrebe`, `/editor/[id]`, `/papia`, `/dictionary`, `/glossary`, `/marketplace`, `/settings`. UI/UX, launch-day essentials, and product-readiness calls.
**Method:** Three passes — persona journeys, route × state matrix (empty states first), cross-cutting (mobile, dark mode, a11y labels, meta/social, security headers).
**Status:** Findings only. No code was changed.

---

## 1. TL;DR

Production is in better shape than most pre-launch apps: `pk_live_` Clerk keys, a tight CSP, `X-Frame-Options: DENY`, no auth wall (local-first IndexedDB means a stranger is productive in one click), clean dark mode, and a genuinely good `/docs` corpus.

**The flagship feature did not work on production — P0-1 is now fixed** (2026-07-29, same day). Bilingual AI Draft — "paste English, get Kriolu" — was returning a correct translation from the API and then displaying nothing, due to a state-update race in `@papia/skrebe-editor`. Root-caused, fixed, tested, and verified live; see §2 for the full writeup.

Three more P0s remain open: `/papia` cannot function for any web visitor, the public dictionary renders internal `[GLOSS LEAKAGE]` debug markers on 24% of entries, and the site has no `og:image`, so every share of your announcement post renders a bare text card.

**Recommendation: do not announce until P0-2 through P0-4 are closed.** They are all narrow and fixable; none require redesign.

---

## 2. P0 — Blocks the announcement

### P0-1. Bilingual AI Draft produces no output — ✅ FIXED (2026-07-29)

**The single most important finding.** The primary value proposition of Skrebe was silently broken in production. **Root-caused and fixed same day** via `/core:debug` (systematic-debugging skill); see commit for `packages/skrebe-editor/src/controller/useSkrebeController.ts` + `types.ts` + updated/added tests. Verified fixed against a live localhost repro (target pane now renders the Kriolu draft, word count updates correctly).

**Root cause:** `handleAutoTranslate` (`EditorView.tsx`) calls `onTargetChange(translation)` and then, synchronously in the same tick (no `await` between them), calls `onReviewEvent(...)`. The latter routes through `useSkrebeController`'s `updateBundle`, which read a `latestRef` snapshot that hadn't yet synced (the sync effect only runs after commit) and handed the host a **precomputed plain value** via `onBundleChange(next)`. Because React processes queued state updates for the same slot in order — and a plain-value update replaces whatever a preceding queued _updater_ computed — this stale value silently clobbered the just-written target text. Confirmed empirically with instrumentation (an isolated counter proved the "value" branch fired once with a stale zero-length target) before writing any fix.

**Fix:** `updateBundle` now hands the host a _function_ of the host's own true `prev` (`onBundleChange(updater)`) instead of a precomputed value, so any `useState`-backed host composes it against its real latest state regardless of what else mutated in the same tick. `onReviewEvent`'s stamp (`withMeta`) was hoisted outside the updater body so it isn't re-minted if the updater is invoked more than once. `ControllerInput.onBundleChange` / `SkrebeEditorProps.onBundleChange` widened to accept `T | ((prev: T) => T)` (mirrors `Dispatch<SetStateAction<T>>>`); the only real consumer (`page.tsx`'s `setBundle`) already supports both forms natively. Added a regression test reproducing the exact host+controller interleaving. Full skrebe-editor (91) and skrebe-web (1670) suites pass.

Original finding, for context:

Reproduction (confirmed on **both** production and localhost):

1. `/skrebe` → "English → Kriolu translation"
2. Type `The community gathers every Sunday to share stories and food.`
3. Click **AI Draft**, wait

**Observed:** Kriolu pane stays empty. Status bar reads `0 KRIOLU WORDS`. A toast says **"All proposals resolved."** The Review Log records **`GENERATED via gemini-3.1-flash-lite — just now`**, and the anonymous quota counter increments to `1/5 this hour`.

So the user pays a quota unit, is told generation succeeded, and receives nothing.

**The API is not at fault.** Called directly:

```
POST /api/translate {"text":"The community gathers every Sunday to share stories and food.","dialect":"sotavento"}
→ {"translation":"Kumunidadi ta djunta tudu dumingu pa partilha stória ku kumida.", ...}
```

That is a correct ALUPEC translation. The break is entirely in the **client-side spec-058 proposal pipeline**.

**Suspect region:** `packages/skrebe-web/src/components/EditorView.tsx:294-334`, with `buildTranslateProposals` at `:103-146`. The empty-target fallback reads correctly on inspection — `:109` returns `null` for an empty target, and `:328-333` should then write `result.translation` wholesale — so the defect is _not_ obvious from reading the code. The observed "All proposals resolved" toast suggests the proposal path was taken (`proposals !== null`) rather than the wholesale fallback, which would mean `bundle.target.text` was non-empty (a bare `"\n"` would still pass `.trim()` as empty, so something else is going on) or `bundle` was stale in the closure.

**This needs a real debugging session, not a guessed patch.** Recommend `/core:debug` or the systematic-debugging skill against this repro. Add a regression test for the empty-target first-draft case — it is the path every new user takes, and it is the one that broke.

**Blast radius:** unknown whether AI Draft also fails with a populated target — my attempt to test that path failed to seat text in the target pane. Worth determining during the fix; if the populated-target path works, this is strictly a first-draft bug, which is still the launch-critical case.

---

### P0-2. `/papia` cannot work for any web visitor

`packages/skrebe-web/src/lib/asr/config.ts:11-18` defines both backends:

```ts
local: "http://127.0.0.1:8000",
cloud: "https://papia-asr.modal.run", // Future Modal endpoint
```

- Default mode is `local` (`:24-28`) → a loopback address nothing is listening on for a web visitor.
- The cloud endpoint **returns 404** — verified. The code comment says "Future", so it was never deployed.

Per ADR-0027 the `SidecarStatusBanner` is deliberately silent in a normal browser tab, so a visitor gets **no warning at all**. The page reads "Press Space or Enter to start recording", and clicking record hangs on **"Connecting…" indefinitely — no timeout, no error message, no recovery**.

You are announcing a suite whose second headline tool is unusable for everyone who is not running a local Python server. Options, in order of cost:

1. **Deploy the Modal endpoint** and default web visitors to `cloud`. Makes the tool real.
2. **Gate the route** — replace the recording UI on the web with an honest explainer: what Papia is, why it needs the desktop app, and a link to it.
3. **Pull `/papia` from the public nav** for launch and announce it as coming.

Independently: add a timeout and a visible error to the "Connecting…" state. A UI that hangs forever with no feedback is a bug regardless of which option you pick.

---

### P0-3. Internal `[GLOSS LEAKAGE]` markers render in the public dictionary

Browsing `/dictionary` shows, within the first ten rows:

| Word       | Gloss shown to the user                         |
| ---------- | ----------------------------------------------- |
| `abajour`  | `[GLOSS LEAKAGE] Kitchen`                       |
| `abandona` | `[GLOSS LEAKAGE] [OCR ARTIFACT] Da kumida Feel` |
| `abastesi` | `[GLOSS LEAKAGE] Step`                          |

`packages/text-core/src/alupec/alupec-wordlist.json` contains **755 such entries out of 3,196 — 24% of the shipped dataset.** That count exactly matches the "755 need review" figure the UI displays in its header bar.

This is data-pipeline debug vocabulary leaking to end users, on the surface you market as "the Kriolu wordlist used across Papia Studio tools." It is the highest-embarrassment, lowest-effort item in this audit.

**Minimum fix:** suppress the bracketed markers at render time and show the flagged entries as "gloss needs review" (the flag system already exists), or filter unreviewed entries out of the default browse view behind the existing "Needs review" toggle. Cleaning the underlying 755 glosses is the real fix but is not launch-blocking if rendering is handled.

---

### P0-4. No `og:image` — every share of your announcement is a bare text card

The landing page emits `og:title`, `og:description`, `og:site_name`, `og:type`, `og:locale` — and **zero `og:image` tags** (verified: `grep -c "og:image"` → `0`).

`/opengraph-image` itself works, returning a 23KB PNG with HTTP 200. The image exists; the page just never references it. The custom `openGraph` object in `packages/skrebe-web/src/app/(marketing)/page.tsx:8-23` declares no `images` key, which is suppressing the Next.js file-convention image.

Also: `twitter:card` is `summary` (small square). For a launch post it should be **`summary_large_image`**.

An announcement is mostly consumed as a social card. Right now that card is text-only. Add `images` to the `openGraph` metadata and switch the Twitter card type.

---

## 3. P1 — Fix during launch week

**P1-1. `/docs` is unreachable.** Ten well-written MDX articles (spec 061), and **no link to them from the landing page or from anywhere in the app nav**. Only findable by typing the URL. Add a "Docs" link to the marketing header/footer and to the app nav.

**P1-2. `/glossary` is not in the nav either.** Top nav is Skrebe / Papia / Dictionary / Marketplace. Glossary is reachable only from inside the editor or by URL, despite being a first-class route with its own page.

**P1-3. `READ_ONLY_REF` is rendered as a user-facing label** in the editor's source-pane header. A screaming-snake internal constant in production chrome — same class of leak as P0-3. The adjacent `EN/PT` chip is also cryptic (why PT?).

**P1-4. Marketplace ships with one preset.** `/marketplace` shows "Showing 1 of 1 preset". It holds a top-nav slot and a landing card promising "community Kriolu glossary presets — curated domain packs". One item reads as abandoned. See §5.

**P1-5. Mobile editor is missing AI Draft.** At 390px the editor toolbar has only `Proofread ▾` and a kebab — the headline bilingual action is not in the mobile toolbar. There is also a stray ~55px gutter strip from the hidden source pane bleeding into the Kriolu tab view.

**P1-6. First thing a mobile user reads is "IndexedDB".** The `Browser storage — bundles live in IndexedDB` banner sits at the very top of the mobile `/skrebe` viewport, above the product name. Local-first is a _feature_ — sell it in user language ("Your drafts stay on this device") rather than naming the browser API.

**P1-7. The free-quota indicator is buried.** `1/5 this hour` is crammed into the bottom-left corner beside "Sign in", wrapping awkwardly across two lines. For anonymous launch visitors, remaining quota is important information in a bad location — and nothing explains what happens at 5/5 or that signing in raises it.

**P1-8. Two different navigation systems.** `/skrebe`, `/papia`, `/dictionary`, `/marketplace` use a top nav reading "Papia Studio"; `/editor/[id]` uses a left sidebar reading "Skrebe". Entering a document silently swaps the entire navigation model and the brand name. Branding audit F2 (2026-06-06) called for "Papia Studio" in app chrome — that landed on the top nav but not the editor sidebar.

**P1-9. The landing page never shows the product.** Hero + six cards + footer, no screenshot, no demo, no GIF. A stranger cannot tell what Skrebe looks like or what "ALUPEC quality checks" means before clicking. For an announcement this is the highest-leverage marketing gap.

**P1-10. Glossary empty state is bare and jargon-heavy.** Both panes empty, ~700px dead space, table headers floating above an empty table, and a right pane reading "Select a glossary policy from the list to edit it" when the list is empty. Nothing explains what a glossary policy _is_ or what must/should/avoid/prefer mean. Offer starter policies (the Marketplace preset could seed this — but the two surfaces don't cross-link).

**P1-11. Dictionary promises browsing, delivers a curator workbench.** The landing card says "Browse and search the Kriolu wordlist"; the route opens a three-pane editor with "Save correction", curator notes, and flag checkboxes. Pagination is 10 entries/page across **320 pages**. For a general visitor this is the wrong default posture.

---

## 4. P2 — Backlog

- **Landing card grid misaligns.** The scatter-tilt leaves card tops and text baselines ragged (240 / 237 / 258px) with differing card heights. Reads as broken rather than playful. Un-tilts correctly on mobile.
- **Branding audit F3 only half-applied.** `papia CLI` → `Papia CLI` landed; `VS Code extension` still has a lowercase "extension" beside Title-Case siblings.
- **The VS Code card reuses Skrebe's `K` icon** — two cards in one grid share a mark.
- **Duplicate CTA.** "Open Skrebe" appears in the header and hero simultaneously above the fold.
- **No HSTS header.** `Strict-Transport-Security` is absent (CSP, nosniff, and frame-options are all present and good).
- **Console errors on every page load.** Clerk telemetry to `clerk-telemetry.com` is blocked by CSP, throwing 2-4 red console errors per load. Either allow the origin or disable Clerk telemetry.
- **Thin footer** — copyright and a GitHub icon only. No docs, privacy, license, or contact links.
- **No privacy/data page**, despite BYOK API keys and local document storage. Worth a short page for a public launch.
- **Unexplained "Demo" badge** on Settings → Translation & AI.
- **`/docs` covers only Skrebe** — nothing for Papia, Dictionary, Glossary, or Marketplace, though it is titled "Skrebe Docs" under the Papia Studio umbrella header.
- **`0 KRIOLU WORDS` is styled blue** like a link but isn't interactive.
- **Audience chips mix taxonomies** — "Everyone" alongside "Translators" / "Diaspora" / "Researchers" / "Developers".

---

## 5. Product-gap calls

Asked for honestly, stated plainly.

**Pull `/papia` from the public nav.** Until the Modal endpoint exists, it is a tool that cannot work for the audience the announcement reaches. Shipping it visibly costs more credibility than holding it back — a "coming soon" is a promise; a hanging spinner is a bug report.

**Pull Marketplace from the top nav.** A marketplace with one item invites the comparison you don't want. Fold that preset into the Glossary empty state as a starter pack (which also fixes P1-10), and bring the Marketplace back when there are enough presets for the shelf to look stocked.

**Lead with Skrebe, not with six tools.** The grid gives a CLI, a VS Code extension, and a marketplace the same visual weight as the working editor. For a launch audience this dilutes rather than impresses — breadth reads as thin when several tiles are early. A landing page that shows Skrebe actually translating, with the other tools as a secondary strip, would convert better and be more honest about where the product is.

**The umbrella-vs-product story is still unresolved.** "Papia Studio" (umbrella), "Papia" (speech app), and `papia` (CLI command) are three things sharing a name, and the editor calls itself "Skrebe" while every other route calls itself "Papia Studio". Newcomers will not untangle this. Branding audit F1/F2 flagged it; the rename landed but the coherence question didn't. Worth one decision before you put the name in front of a large audience.

---

## 6. What's genuinely good

Worth stating, because the P0 list above is not the whole picture:

- **No auth wall.** Local-first IndexedDB means a stranger goes from link to editing in one click. This is a real competitive advantage for a language-preservation tool and it works today.
- **Security posture is mature** — `pk_live_` keys, a tight CSP with `object-src 'none'` and `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`.
- **`/docs` content is strong** — proper Diátaxis quadrants, and "Try Skrebe in 60 seconds" is exactly the right first article. It just needs to be linked.
- **Dark mode is clean** across the surfaces checked, with no broken tokens.
- **Mobile is thoughtfully handled** — cards un-tilt and stack, the editor gets a bottom tab bar and a FAB. The gaps are specific, not structural.
- **Activity-strip icons carry proper accessible names and keyboard shortcuts** (`Proofread ⌘⇧P`, `Issues ⌘⇧M`, …) even though they show no visible text.
- **The Review Log is a genuinely good idea** — it is how I diagnosed P0-1.

---

## 7. Suggested order of work

1. **Debug P0-1** (AI Draft). Everything else is cosmetic next to a dead flagship feature. Use `/core:debug` against the repro in §2.
2. **Decide the `/papia` question** (deploy Modal / gate the route / pull from nav) — a product call, not an engineering one.
3. **Suppress `[GLOSS LEAKAGE]` at render** — likely under an hour.
4. **Add `og:image` + `summary_large_image`** — minutes, and it changes how the announcement looks everywhere.
5. **Link `/docs` and `/glossary` into the nav** — minutes.
6. Then the P1 list, then P2.

Items 3-5 are roughly an afternoon combined and close half the launch-blocking surface.

---

## Appendix — Evidence

Screenshots in `.playwright-cli/`: `landing.png`, `p1-landing-mid.png`, `p1-editor-bilingual.png`, `p1-aidraft.png`, `p1-reviewlog.png`, `p2-marketplace.png`, `p2-docs.png`, `p2-papia.png`, `p2-dictionary.png`, `p2-glossary.png`, `m-landing.png`, `m-skrebe.png`, `m-editor.png`, `dark-landing.png`.
