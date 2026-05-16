/**
 * Condensed ALUPEC orthography rules for LLM system prompts.
 * Covers all 6 rule categories from the ALUPEC linter.
 */
export const ALUPEC_RULES_SUMMARY = `## ALUPEC Orthography Rules

1. **Forbidden Characters**: Never use ç (use "s"), õ (use "on"), ã (use "an").
2. **Digraphs** (word-initial only): Use "tx" not "ch", "dj" not "j", "lh" not "li", "nh" not "ni".
3. **Calques** (avoid Portuguese interference): Use "ma" not "mas" for "but" (in Kriolu, "mas" is the comparative "more" — write it without an accent, never "más"); "pamodi" not "porque"; "ka" not "não".
4. **Function Words**: Use "pa" not "pra", "na" not "n'", "ku" not "k'", "di" not "d'". For "and": prefer "ku" to coordinate noun phrases ("pai ku mai", "Pandas ku NumPy"); use "y"/"i" for clausal coordination ("Fásil di lé i skrebi"). Never substitute "e" for "and" — "e"/"é" means "is" (the copula).
5. **TMA Markers**: Maintain tense-mood-aspect consistency (ta, sa ta, ja, al).
6. **Ka-Negation**: Use "ka" for negation with correct placement and NPI concord.`;
