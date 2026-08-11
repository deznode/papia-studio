# Wave E Context — 068-kriolu-ui-locale

**Branch:** `feat/068-kriolu-ui-locale`
**Waves completed:** A, B, C, D, E — **all 12 tasks COMPLETED**
**Spec Wave 1 status:** complete, with one criterion honestly unmet (below)

---

## Quality gates (fresh evidence)

| #   | Gate                | Result                                              | Evidence                                                        |
| --- | ------------------- | --------------------------------------------------- | --------------------------------------------------------------- |
| 1   | Task completion     | PASS                                                | tasks.md: **12 COMPLETED, 0 SELECTED, 0 DEFERRED**              |
| 2   | File evidence       | PASS                                                | `git diff --stat` — scope confined to the spec's declared files |
| 3   | Tests green         | PASS                                                | `pnpm -r test` → **7 packages, 3,669 tests, all passing**       |
| 4   | No placeholders     | PASS                                                | grep over changed files → 0 matches                             |
| 5   | Acceptance criteria | PASS except one, marked `[~]` not `[x]` — see below |
| 6   | Confessions         | PASS                                                | this file                                                       |

### T-11 regression gates, in full

| Gate                   | Result                                                                                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm lint`            | **PASS** — 0 errors, 18 warnings (all pre-existing `react-hooks/*`), docs frontmatter 10/10 clean                                                                                                                  |
| `pnpm -r test`         | **PASS** — text-core 1064, llm-core 133, vscode-papia 329, text-cli 135, skrebe-editor 91, harness 12, skrebe-web 1905                                                                                             |
| `pnpm build:web`       | **PASS** — compiled, 59/59 pages                                                                                                                                                                                   |
| Route manifest         | Inspected. All routes `ƒ` (dynamic), before _and_ after — no pre-rendering lost, because `force-dynamic` meant there was none. Recorded in ADR-0033 §5                                                             |
| CSP headers            | **PASS, measured not assumed** — the security-header block is **byte-identical** (`sha=9ff8c77ba2c6`, 905 bytes) across `/`, `/kea`, `/dictionary`, `/kea/dictionary`. `source: "/(.*)"` does cover prefixed paths |
| English `/` screenshot | Text and full href list **identical to the pre-spec baseline**. Pixels differ by exactly one element: the language icon in the header, with nav reflowing to fit                                                   |
| Manual pass            | `/papia` ✅, `/editor/{id}` autosave ✅, **Clerk sign-in ❌**                                                                                                                                                      |

Route sweep, both locales — 11 routes × 2, all `200`; `/xx/skrebe` → `404`; `/api/health` → `200`
while `/kea/api/health` → `404` (API stays locale-free, FR-003).

---

## A regression the gates caught that nothing else would have

`pnpm lint` failed on the **first** run of T-11 — 8 violations in `lint-doc-frontmatter`.

The checker validates that each MDX article's `frontmatter.route` resolves to a real
`page.tsx`. It derives routes from the app tree, stripping route groups `(...)` and wildcarding
dynamic segments — so after T-05, `src/app/[locale]/(app)/editor/[id]/page.tsx` normalised to
`/*/editor/*` and **every documented route stopped resolving**.

Fixed by dropping `[locale]` rather than wildcarding it: under `localePrefix: "as-needed"` the
canonical URL of a page has no locale in it, which is exactly what `frontmatter.route` names.
`scripts/lint-doc-frontmatter.mjs` now says so in a comment, and its own 6-branch test suite
still passes.

Worth noting **when** this surfaced: T-05 shipped in Wave B, and Waves C and D each ran
`pnpm lint` — but on `packages/skrebe-web` only. The repo-level gate is a different command, and
only T-11 ran it. Three waves of green lint did not mean the repo linted.

---

## Confessions — Wave E

### T-10: ADR-0033

- **Shortcuts**: None.
- **Assumptions**: That `Accepted` is the right status. Every other recent ADR (0030–0032) is
  `Proposed`/`Unknown`; I used `Accepted` because the decision is implemented and merged-ready,
  not merely argued. **Change it if this repo's convention is that ADRs stay `Proposed` until
  release.**
- **Uncertainties**: None material — the ADR records decisions already made and verified.
- **Deviations**: Two, both additive.
  1. **Marked ADR-0008 (English UI Labels for MVP) as Superseded.** No task asked for this, but
     0008 explicitly deferred localization "post-MVP when user feedback indicates localization
     priority", and this spec is that revisit. Leaving it `Accepted` would leave two live ADRs
     giving opposite guidance. Its reasoning is noted as still applying to the app chrome that
     Waves 2–3 have yet to translate.
  2. The ADR records the **app-nav link fix** as policy ("locale-aware navigation is not
     partial"), which was decided mid-wave rather than in the spec.

### T-11: Regression gates

- **Shortcuts**: None. Every gate was run and its output read.
- **Assumptions**: That comparing the _security-header block_ is the right reading of "CSP
  headers confirmed unchanged". I hashed the four headers across four paths rather than diffing
  a full response, because the rest of the response legitimately differs per locale.
- **Uncertainties**: **The screenshot comparison is weaker than it sounds.** I compared the
  landing page at one viewport (1280×900) in light mode. A layout regression at a phone width, or
  in dark mode, would not have been caught. The _text_-level comparison is the strong evidence
  here, and it is exact.
- **Deviations**: **One acceptance criterion is not met and is marked `[~]`, not `[x]`.**

### The unmet criterion

> "Manual pass under both `/` and `/kea`: `/papia` sidecar status, `/editor/{id}` autosave, and
> **Clerk sign-in**."

`/papia` and autosave pass — typed text survived a full reload at `/kea/editor/{id}` with
`lang="kea"`. **Clerk sign-in was not exercised**, and cannot be locally: ADR-0012's local mode
bypasses `clerkMiddleware()` entirely, which is the same reason Wave B could not verify **T-04's**
criterion that a post-sign-in redirect returns to the `/kea`-prefixed path.

So two auth-related criteria — one from Wave B, one from Wave E — remain open for the same
structural reason, and both need a **deployed preview** rather than more local effort. I have not
marked either as passing.

**This is the one thing to check before merge.** `proxy.ts` is the file the spec itself calls
the highest-risk in the wave, and its auth stage is the part no test has exercised against real
Clerk.

---

## Scope changes accepted during the waves

Both were checkpoint decisions, not silent expansions:

1. **Docs chrome stays English** (Wave C checkpoint) — recorded in ADR-0033 §4 as an explicit
   fallback boundary rather than an accident.
2. **App-chrome navigation was fixed** (Wave D checkpoint) — `next/link` → `@/i18n/navigation`
   across 9 files. Chrome _copy_ remains English (Wave 2's scope, untouched), but a Kriolu reader
   is no longer silently returned to English by clicking a link. Verified: every internal href
   under `/kea/dictionary` carries the prefix; every one under `/dictionary` does not.

---

## Open items after this spec

| Item                                                             | Where                                          |
| ---------------------------------------------------------------- | ---------------------------------------------- |
| Clerk sign-in + post-sign-in `/kea` redirect unverified          | needs a deployed preview                       |
| Native-speaker review of all Kriolu copy                         | `kriolu-review.md` — **merge gate per FR-005** |
| `og:locale = kea_CV` unverified against real crawlers            | ADR-0033 Consequences                          |
| App chrome + Settings copy still English                         | Spec Waves 2–3, named in ADR-0033              |
| `LocaleSwitcher` uses `role="menu"` without arrow-key navigation | Wave D confession                              |
| `generateStaticParams` inert while `force-dynamic` stays         | ADR-0033 §5                                    |

---

## Files added in Wave E

**Created:** `docs/adr/0033-kriolu-ui-locale-strategy.md`
**Modified:** `docs/adr/README.md` (index + 0008 status), `docs/adr/0008-english-ui-labels-mvp.md`
(superseded), `scripts/lint-doc-frontmatter.mjs` (locale-segment fix),
`kriolu-review.md` (+4 strings from Waves C–D)
