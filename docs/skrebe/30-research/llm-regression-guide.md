# LLM Regression Testing Guide

How to maintain and run the golden-pair regression suite for Skrebe translations.

## What Are Golden Pairs?

Golden pairs are curated English → Kriolu translation examples stored in
`packages/skrebe-web/e2e/llm-regression/golden-pairs.json`. Each pair defines:

- **Expected keywords** that _must_ appear in the translation (e.g., `"obrigadu"` for "thank you")
- **Forbidden patterns** that indicate a failure mode (e.g., `"As an AI"`, Portuguese forms like `"obrigado"`)

The suite catches regressions caused by prompt changes, model upgrades, or system prompt drift
_before_ they reach production.

## Adding a New Golden Pair

Edit `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` and append an object:

```json
{
  "id": "gp-006",
  "description": "Short description of what this tests",
  "sourceText": "English text to translate.",
  "expectedKeywords": ["kriolu", "words"],
  "forbiddenPatterns": ["unwanted patterns"]
}
```

### Field Reference

| Field               | Required | Description                                              |
| ------------------- | -------- | -------------------------------------------------------- |
| `id`                | Yes      | Unique identifier, e.g. `gp-006`                         |
| `description`       | Yes      | What this pair tests (shown in test output)              |
| `sourceText`        | Yes      | English input sent to `/api/translate`                   |
| `expectedKeywords`  | Yes      | Kriolu words/phrases that must appear (case-insensitive) |
| `forbiddenPatterns` | No       | Strings that indicate failure (case-insensitive)         |

### Tips for Good Golden Pairs

- Use `expectedKeywords` for _stable_ Kriolu terms unlikely to vary across model versions
- Keep `forbiddenPatterns` focused on known failure modes (refusal phrases, Portuguese calques)
- One pair should test one thing (number preservation, glossary term, ALUPEC spelling, etc.)

## Running the Suite

```bash
cd packages/skrebe-web

# Run LLM regression tests only
pnpm test:llm-regression
```

**Prerequisites:**

- Dev server running on `localhost:3001` (`pnpm dev:web`)
- `GOOGLE_GENERATIVE_AI_API_KEY` set in `.env.local`

## Interpreting Failures

Each test prints which pair failed and why:

- **Missing keyword:** `Expected "obrigadu" in translation: "..."` — the model stopped producing the expected Kriolu form. Check if the system prompt or glossary instructions changed.
- **Forbidden pattern found:** `Forbidden "obrigado" found in translation: "..."` — the model fell back to Portuguese. May indicate prompt drift or model regression.

### Common Causes

| Symptom                            | Likely Cause                                                      |
| ---------------------------------- | ----------------------------------------------------------------- |
| Multiple pairs fail simultaneously | System prompt change or model version upgrade                     |
| Single pair fails                  | Edge case; may need a more lenient keyword or updated expectation |
| Refusal patterns appear            | Prompt injection or safety filter triggered                       |

## Caveats

- **LLM non-determinism:** The same input can produce slightly different translations across runs. Keep `expectedKeywords` broad enough to tolerate phrasing variation.
- **Cost per run:** Each pair makes one API call to Google Gemini. The suite is excluded from standard CI runs to avoid unnecessary cost.
- **Not a substitute for human review:** Golden pairs catch gross regressions, not subtle quality shifts. Periodic linguist review remains essential.
