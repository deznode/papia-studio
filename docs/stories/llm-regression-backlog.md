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

## See Also

- [LLM Regression Guide](./llm-regression-guide.md) — how to add pairs, run the suite, interpret failures
- [Golden Pairs JSON](../../../packages/skrebe-web/e2e/llm-regression/golden-pairs.json) — current pair data
