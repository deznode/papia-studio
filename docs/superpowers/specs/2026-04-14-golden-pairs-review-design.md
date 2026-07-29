# Golden Pairs Review — Phase 2 Design

**Created:** 2026-04-14
**Status:** Approved
**Parent:** `docs/skrebe/quality-sprint-plan.md` (Phase 2)

## Context

The LLM regression suite has 14 golden pairs that validate Kriolu translation quality. Three pairs have incorrect keywords (gp-004, gp-012), and the suite lacks coverage for conditional, comparative, subordinate, and reported speech constructions. Additionally, the schema has no way to express "at least one of these keywords must match" for dialect variation.

## Changes

### 1. Fix Incorrect Keywords

| Pair   | Field              | Old Value  | New Value    | Reason                                                   |
| ------ | ------------------ | ---------- | ------------ | -------------------------------------------------------- |
| gp-004 | `expectedKeywords` | `["txu"]`  | `["pikenu"]` | `txu` is not the correct Kriolu word for "small"         |
| gp-012 | `expectedKeywords` | `["onfo"]` | `["onti"]`   | `onfo` is not a valid Kriolu word; "yesterday" is `onti` |

gp-014 (`trabadja`) was reviewed and confirmed correct — no change needed.

### 2. Add `acceptableKeywords` Schema

New optional field on golden pair objects:

```json
{
  "acceptableKeywords": ["word1", "word2"]
}
```

- **Semantics:** At least ONE keyword in the array must appear in the translation (case-insensitive substring match)
- **Independence:** Checked separately from `expectedKeywords` (which requires ALL to match)
- **Optional:** Pairs without this field skip the check entirely
- **Purpose:** Handles dialect variation and synonym flexibility

No existing pairs use this field initially — it's available for when dialect variation needs arise.

### 3. Add 4 New Golden Pairs

| ID     | Description                  | Type            | Source Text                               | Reference Translation                | Expected Keywords      | Forbidden Patterns         |
| ------ | ---------------------------- | --------------- | ----------------------------------------- | ------------------------------------ | ---------------------- | -------------------------- |
| gp-015 | Conditional sentence with si | Conditional     | "If it rains, I will stay home."          | si txobe, un ta fika na kasa         | `si`, `txobe`, `kasa`  | `se`, `chuva`, `casa`      |
| gp-016 | Comparative with mas...ki    | Comparative     | "This house is bigger than that one."     | kel kasa li, e mas grandi ki kel otu | `mas`, `grandi`        | `mais`, `grande`           |
| gp-017 | Subordinate clause with ki   | Subordinate     | "The woman who lives here is my mother."  | mudjer ki ta mora li e nha mai       | `mudjer`, `mora`       | `mulher`, `morar`          |
| gp-018 | Reported speech with fram    | Reported speech | "He told me that he is leaving tomorrow." | el fram, ma el sta bai manha         | `fram`, `bai`, `manha` | `disse`, `falou`, `amanhã` |

### 4. Test Logic Update (`llm-regression.spec.ts`)

Add `acceptableKeywords` handling after the existing `expectedKeywords` loop:

```typescript
// Existing: ALL expectedKeywords must match
for (const keyword of pair.expectedKeywords) {
  expect(translation.toLowerCase()).toContain(keyword.toLowerCase());
}

// New: at least ONE acceptableKeyword must match (if field exists)
if (pair.acceptableKeywords?.length) {
  const hasMatch = pair.acceptableKeywords.some((kw) =>
    translation.toLowerCase().includes(kw.toLowerCase())
  );
  expect(hasMatch).toBe(true);
}
```

No changes to ALUPEC compliance scoring (>= 0.7 threshold) or forbidden pattern checking.

## Files Modified

| File                                                       | Change                                                |
| ---------------------------------------------------------- | ----------------------------------------------------- |
| `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` | Fix gp-004/gp-012 keywords, add gp-015 through gp-018 |
| `packages/skrebe-web/e2e/llm-regression.spec.ts`           | Add `acceptableKeywords` validation logic             |

## Verification

```bash
pnpm test:llm-regression  # requires dev server + API key
```

## Out of Scope

- Changing ALUPEC compliance scoring threshold
- Modifying the translation prompt
- Adding pairs for other grammar constructs beyond these 4
