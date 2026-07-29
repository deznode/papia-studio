# LLM Regression — Backlog

Items to address when expanding the golden pair suite.

## Add More Golden Pairs

The current suite has 5 starter pairs (`packages/skrebe-web/e2e/llm-regression/golden-pairs.json`). Target: 10-15 pairs covering more edge cases.

**Pairs to add:**

- [ ] Sentence with multiple glossary terms in same phrase
- [ ] Long paragraph (3+ sentences) testing coherence
- [ ] Sentence with Kriolu-specific diacritics (e.g., "ñ", "dj")
- [ ] Dialogue with quotation marks preserved
- [ ] Sentence with a proper noun that must not be translated
- [ ] Sentence testing plural forms (Kriolu pluralization rules)

## Validate Existing Pairs with Linguist

The initial 5 pairs were seeded without formal linguist review. Before expanding:

- [ ] Identify a Kriolu linguist or validated source for golden translations
- [ ] Review `expectedKeywords` for the 5 existing pairs — confirm they reflect correct Sotavento dialect
- [ ] Check if `forbiddenPatterns` catch the most common failure modes seen in production

## Fix Observed Golden Pair Failures

First run (2026-03-04) caught two quality issues:

- [ ] **gp-001** — "Good morning, how are you?" → `"Bom dia, kuma bu sta?"`. Expected `bon` (ALUPEC) but got `bom` (Portuguese). Model falls back to Portuguese spelling intermittently.
- [ ] **gp-004** — "The dog is small." → `"Kan e pkenu."`. Expected `txu` (ALUPEC for small) but model rephrased with `pkenu`. The keyword may be too narrow, or the prompt needs stronger ALUPEC vocabulary enforcement.

**Options per pair:**

1. Broaden `expectedKeywords` to tolerate known variants (e.g., `["bon", "bom"]`) — accepts drift
2. Tighten the system prompt to enforce ALUPEC spelling more strictly — fixes root cause
3. Add the variant as a `forbiddenPattern` and keep the strict keyword — catches regressions clearly

Recommendation: option 2 (tighten prompt) combined with option 3 (keep `bom` and `pkenu` as forbidden).

## Rate Limit Blocks Test Suite

The anonymous demo quota is **5 requests/hr**. The suite has 5 golden pairs, leaving zero margin — any prior API call (curl, browser test, earlier failed run) causes gp-005 to hit 429.

- [ ] Decide on a rate limit bypass strategy for E2E tests

**Options:**

1. **Authenticated test user** — create a Clerk test account, store session in Playwright `storageState`, get 50/day quota
2. **Test-mode env var** — e.g., `RATE_LIMIT_DISABLED=true` in `.env.test`, skip rate limiting when set
3. **Localhost exemption** — skip rate limiting for requests from `127.0.0.1` / `localhost`

## See Also

- [LLM Regression Guide](./llm-regression-guide.md) — how to add pairs, run the suite, interpret failures
- [Golden Pairs JSON](../../../packages/skrebe-web/e2e/llm-regression/golden-pairs.json) — current pair data
