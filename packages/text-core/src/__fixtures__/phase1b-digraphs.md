# Phase 1b Digraph Rules Test Fixture

This fixture tests the Phase 1b ALUPEC rules implementation:

- `ALUPEC_DIGRAPH_DJ`: j → dj (with word list validation)
- `ALUPEC_DIGRAPH_LH`: li/ly → lh (with word list validation)
- `ALUPEC_DIGRAPH_NH`: ni/ny → nh (with word list validation)
- ~~`ALUPEC_FUNC_I_TO_E`: standalone i → e for "and" conjunction~~ (removed in spec 038 — see ADR-0013; replaced by `ALUPEC_FUNC_AND_CONSISTENCY` + `ALUPEC_FUNC_AND_SPEC`)

All word-list-aware rules only flag violations when the corrected form exists in the dictionary.

---

## DJ Rule: j → dj

### Should Flag (dj form exists in word list)

Portuguese-influenced "j" that should be "dj" in ALUPEC:

- `junta` → should be `djunta` (join/gather)
- `ja` → should be `dja` (already/yet)

**Test sentence:**

> N ja junta tudu kes kusa.

Expected: 2 errors

- "ja" → "dja" (ALUPEC_DIGRAPH_DJ)
- "junta" → "djunta" (ALUPEC_DIGRAPH_DJ)

### Should NOT Flag (no dj form exists)

Words where "j" is correct because no "dj" form exists in word list:

- `jaru` (correct as-is, no "djaru" in dictionary)
- `jardin` (correct as-is, borrowed word)

**Test sentence:**

> Kel jaru ta na jardin.

Expected: 0 errors (both "jaru" and "jardin" are correct)

---

## LH Rule: li/ly → lh

### Pattern Explanation

The LH rule targets Portuguese-influenced "li" or "ly" before vowels that should
be the palatal lateral "lh" in ALUPEC (like Spanish "ll").

Common patterns:

- `-lia` → `-lha` (familia → familha)
- `-lio` → `-lho` (filio → filho)
- `-liu` → `-lhu`

### Should Flag (lh form exists in word list)

**Note:** The word list contains very few words with "lh" digraph. Most Portuguese
borrowings have been adapted with different patterns. This rule is implemented
but may produce few matches with the current dictionary.

**Test pattern:**
If a word like "familia" were used and "familha" existed in the word list, it would flag.

Currently, common words like:

- `molhu` (sauce/gravy) - already correct with "lh"
- `repolhu` (cabbage) - already correct with "lh"

### Should NOT Flag (no lh form exists or already correct)

- `lista` (list - no "lhsta" exists, "li" is correct here)
- `limonada` (lemonade - "li" is correct, no "lh" form exists)
- `molhu` (already uses "lh", won't match "li" pattern)

**Test sentence:**

> N bai fazi lista di kompra: limonada i molhu.

Expected: 0 errors (all "li" instances are correct)

---

## NH Rule: ni/ny → nh

### Pattern Explanation

The NH rule targets Portuguese "ni" or "ny" patterns that should use the palatal
nasal "nh" in ALUPEC (like Spanish "ñ").

Common patterns:

- `ninho` - already correct (nest)
- `-nha` endings (feminine diminutives)

### Should Flag (nh form exists in word list)

**Note:** Most words in the dictionary already use "nh" correctly. The rule catches
cases where Portuguese "ni" is incorrectly used instead of "nh".

If someone wrote "nino" and "ninho" existed in the dictionary, it would flag.

### Should NOT Flag (already correct or no nh form)

Words that correctly use "ni" or already use "nh":

- `mininu` (boy/child - "ni" is correct here)
- `bonitu` (pretty/beautiful - "ni" is correct)
- `banhu` (bath - already uses "nh", won't match pattern)
- `dinheru` (money - already uses "nh")

**Test sentence:**

> Kel mininu bonitu ta bai banhu i ganha dinheru.

Expected: 0 errors (all words are correct)

---

## i → e Conjunction Rule

### Pattern Explanation

Portuguese-influenced "i" used as a conjunction should be "e" in ALUPEC.

**Critical distinction:**

- Standalone "i" between spaces → likely conjunction, should be "e"
- "i" at sentence start → likely pronoun ("I"), don't flag
- "i" inside a word → part of the word, don't flag

The rule uses lookbehind/lookahead: `(?<=\s)i(?=\s)` to match only standalone "i".

### Should Flag (conjunction usage)

Standalone "i" connecting words/phrases:

- `pai i mae` → should be `pai e mae` (father and mother)
- `N i bu` → should be `N e bu` (I and you)
- `kasa i karu` → should be `kasa e karu` (house and car)

**Test sentence:**

> N i bu ta bai merkadu pa konpra pan i keju.

Expected: 2 warnings

- ~~First "i" (between "N" and "bu") → "e" (ALUPEC_FUNC_I_TO_E)~~ (rule removed in spec 038)
- ~~Second "i" (between "pan" and "keju") → "e" (ALUPEC_FUNC_I_TO_E)~~ (rule removed in spec 038)

### Should NOT Flag (pronoun or word-internal)

- `mininu` - "i" is inside the word (boy/child)
- `bonitu` - "i" is inside the word (pretty/beautiful)
- `txiki` - "i" is inside the word (small)
- Start of sentence: "I ku Maria" (though this would typically be "E ku Maria")

**Test sentence:**

> Kel mininu bonitu i txiki ta kuri.

Expected: 1 warning

- Only the middle "i" (between "bonitu" and "txiki") → "e"
- The "i" inside "mininu", "bonitu", and "txiki" should NOT flag

---

## Combined Test Document

Test all Phase 1b rules together in realistic text:

**Test passage:**

```
N ja ta kansadu. N junta tudu kes kusa pa bai.

Kel mininu bonitu ta bai merkadu ku pai i mae. El ta konpra lista di kusa:
pan i keju, molhu i limonada.

N i bu ta fika na kasa pa fazi banhu.
```

**Expected results:**

Line 1:

- "ja" → "dja" (ALUPEC_DIGRAPH_DJ, error)
- "junta" → "djunta" (ALUPEC_DIGRAPH_DJ, error)

Line 3:

- ~~"i" (between "pai" and "mae") → "e" (ALUPEC_FUNC_I_TO_E, warning)~~ (rule removed in spec 038)
- ~~"i" (between "pan" and "keju") → "e" (ALUPEC_FUNC_I_TO_E, warning)~~ (rule removed in spec 038)
- ~~"i" (between "molhu" and "limonada") → "e" (ALUPEC_FUNC_I_TO_E, warning)~~ (rule removed in spec 038)

Line 5:

- ~~"i" (between "N" and "bu") → "e" (ALUPEC_FUNC_I_TO_E, warning)~~ (rule removed in spec 038)

**Total expected annotations:**

- 2 errors (DJ rule)
- 4 warnings (i→e rule)
- 0 for LH/NH (all words in this passage are correct)

---

## Edge Cases and Notes

### DJ Rule Edge Cases

- Case insensitive: "Junta", "JUNTA", "junta" should all match
- Word boundaries: "hoje" should not match (doesn't start with j+vowel)
- Only validates if dj-form exists in dictionary (reduces false positives)

### i→e Rule Edge Cases

- Multiple spaces: "N i bu" (extra spaces) - still matches standalone "i"
- Punctuation: "N, i bu" - may or may not match depending on lookbehind
- Beginning of text: Pattern uses `(?<=\s)`, so won't match at absolute start
- Word-internal "i" never matches: mininu, bonitu, txiki are safe

### Word List Validation

- All dj/lh/nh rules require word list lookup to avoid false positives
- Only flags when corrected form exists in `alupec-wordlist.json`
- Falls back gracefully when word list is unavailable (no false positives)

### Severity Levels

- DJ rule: **error** (high confidence, clear orthographic rule)
- LH rule: **warning** (some dialectal variation exists)
- NH rule: **warning** (some dialectal variation exists)
- i→e rule: **warning** (could be pronoun in some contexts)
