# Peace Corps Dictionary Extraction Quality Audit

**Date:** 2026-02-03
**Source:** `packages/text-core/src/alupec/alupec-wordlist.json`
**Version:** 1.0.0 (generated 2026-02-02)

---

## Executive Summary

| Metric                     | Count | Notes                                      |
| -------------------------- | ----- | ------------------------------------------ |
| **Total Entries**          | 3,240 | From Peace Corps Kriolu-English Dictionary |
| **Suspicious Definitions** | 122   | OCR artifacts, incomplete text             |
| **Low Confidence (< 0.9)** | 722   | 22% of entries                             |
| **Non-ALUPEC Characters**  | ~15   | Circumflex accents, grave accents          |
| **Portuguese Calques**     | ~5    | "não", etc. (should not be in wordlist)    |

**Overall Quality:** Moderate - usable for MVP but requires curation for production.

---

## Issue Categories

### 1. OCR Artifacts in English Definitions

Several entries have clearly corrupted English translations that appear to be PDF extraction artifacts:

| Kriolu Word | Corrupted Definition | Likely Correct      |
| ----------- | -------------------- | ------------------- |
| abonu       | "Da kumida Feel"     | (to feel satiated?) |
| alguri      | "Da kumida Feel"     | (unknown)           |
| arkiva      | "Da kumida Feel"     | "Archive"           |
| atrabés     | "Ruga Create"        | "Through, across"   |
| bóka fedi   | "Ruga Create"        | "Bad breath"        |
| djáta       | "Ruga Create"        | (type of plant?)    |
| djátu       | "Ruga Create"        | "Cat"               |
| dretu       | "Da kumida Feel"     | "Right, correct"    |
| fogu        | "Da kumida Feel"     | "Fire"              |
| kôba        | "Ruga Create"        | "Wrinkle, create"   |

**Pattern:** "Da kumida Feel" and "Ruga Create" appear to be page headers or running text from the PDF that got mixed into definitions during OCR extraction.

**Recommendation:** Run cleanup script to:

1. Flag entries containing "Da kumida", "Ruga Create"
2. Mark as `needs_review: true`
3. Remove from active linting until reviewed

### 2. Non-ALUPEC Orthography

Entries containing characters not in the ALUPEC alphabet:

| Character      | Example Word            | Issue                                             |
| -------------- | ----------------------- | ------------------------------------------------- |
| ô (circumflex) | diskôntradu, kôba, rôka | Not standard ALUPEC                               |
| ò (grave)      | pitròlio                | Not standard ALUPEC                               |
| ì (grave)      | raìs                    | Not standard ALUPEC                               |
| ñ              | ñuli                    | Ñ status is unstandardized per Decreto-Lei 8/2009 |

**ALUPEC Standard:** The official alphabet has 24 letters (A B D E F G H I J K L M N Ñ O P R S T U V X Y Z) but accents/diacritics beyond basic usage are unstandardized.

**Recommendation:**

- Flag entries with circumflex/grave accents
- Keep Ñ entries (officially in alphabet, though status debated)
- Add `orthography_warning` field to entries

### 3. Portuguese Calques in Wordlist

Some entries are Portuguese words that should NOT be in a Kriolu dictionary:

| Word | Issue           | Correct Kriolu |
| ---- | --------------- | -------------- |
| não  | Portuguese "no" | ka (negation)  |

**Recommendation:** Remove Portuguese entries that have clear Kriolu equivalents. The linter already flags "não" → "ka".

### 4. Suspicious Variant Mappings

Some `variants` arrays contain questionable relationships:

| Word     | Variants  | Issue                                      |
| -------- | --------- | ------------------------------------------ |
| abajour  | ["konki"] | "abajour" (lamp) → "konki" (kitchen sink)? |
| abastesi | ["ainda"] | "step" → "still/yet"?                      |
| abonu    | ["cinti"] | Unclear relationship                       |

**Recommendation:** Audit variant mappings manually. Mark as `variants_verified: false`.

### 5. Confidence Score Distribution

| Confidence | Count | Percentage |
| ---------- | ----- | ---------- |
| 1.0        | 1,623 | 50.1%      |
| 0.95       | 117   | 3.6%       |
| 0.9        | 778   | 24.0%      |
| 0.8        | 691   | 21.3%      |
| 0.5        | 31    | 1.0%       |

**Note:** 22% of entries (722) have confidence < 0.9, indicating extraction uncertainty.

---

## Part of Speech Distribution

| POS   | Count | Percentage |
| ----- | ----- | ---------- |
| noun  | 1,696 | 52.3%      |
| verb  | 940   | 29.0%      |
| adj   | 510   | 15.7%      |
| adv   | 52    | 1.6%       |
| pron  | 14    | 0.4%       |
| prep  | 14    | 0.4%       |
| intj  | 6     | 0.2%       |
| conj  | 4     | 0.1%       |
| other | 3     | 0.1%       |
| art   | 1     | 0.0%       |

**Observation:** Distribution seems reasonable for a natural language dictionary. Function words (pronouns, prepositions, conjunctions) may be underrepresented.

---

## Missing Common Words (Spot Check)

Quick check for common Kriolu words that may be missing:

| Word   | Status     | Notes      |
| ------ | ---------- | ---------- |
| kaza   | ✅ Present | house      |
| kume   | ✅ Present | eat        |
| bai    | ✅ Present | go         |
| ben    | ✅ Present | come       |
| fala   | ✅ Present | speak      |
| skrebe | ❓ Check   | write      |
| papia  | ✅ Present | speak/talk |
| ta     | ❓ Check   | TMA marker |
| sta    | ❓ Check   | TMA marker |

**Note:** TMA markers and function words should be verified as present.

---

## Recommendations

### Immediate (MVP)

1. **Keep current wordlist** - Quality is sufficient for initial release
2. **User word list feature** - Allows users to add/correct entries
3. **Low confidence filtering** - Option to exclude < 0.8 confidence from strict validation

### Short Term

1. **OCR artifact cleanup** - Remove "Da kumida Feel", "Ruga Create" entries
2. **Accent normalization** - Convert circumflex/grave to standard ALUPEC
3. **Portuguese removal** - Remove clear Portuguese words

### Long Term

1. **Cross-reference with Veiga dictionary** - 17,000 entry dictionary (when available)
2. **Community curation** - Export user corrections for dataset improvement
3. **Dialect tagging review** - Verify badiu/sanpajudu/common assignments

---

## Appendix: Quality Flags Schema

Proposed additions to entry schema:

```typescript
interface WordEntryQuality {
  // Existing
  alupec_verified: boolean;
  confidence: number;

  // Proposed additions
  needs_review?: boolean; // Flag for manual review
  ocr_artifact?: boolean; // Extraction error detected
  orthography_warning?: string; // Non-standard characters
  variants_verified?: boolean; // Variant mappings checked
}
```

---

## Data Source

**Peace Corps Kriolu-English Dictionary**

- Original format: PDF
- Extraction method: Python PDF parser + custom NLP
- Extraction date: 2026-02-02
- Known limitations: OCR errors from scanned pages
