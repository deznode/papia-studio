---
slug: kriolu-alupec-orthography-dialects
title: Cape Verdean Kriolu (ALUPEC) Orthography and Dialect Systems
aliases: [cape-verdean-creole, alupec, kriolu-dialects, sotavento-barlavento]
tags:
  [
    kriolu,
    cape-verdean-creole,
    alupec,
    orthography,
    dialects,
    sotavento,
    barlavento,
    badiu,
    sanpadjudu,
    tma-markers,
    phonology,
    lexicon,
    digraphs,
    low-resource-languages,
    translation,
    linguistics,
  ]
researched_at: 2026-02-02T00:00:00.000Z
promoted_at: 2026-02-02T00:00:00.000Z
sources:
  - url: https://en.wikipedia.org/wiki/ALUPEC
    title: ALUPEC - Wikipedia
  - url: https://www.omniglot.com/writing/kriol.php
    title: Cape Verdean Creole (Kriolu) - Omniglot
  - url: https://www.jbe-platform.com/content/books/9789027296290
    title: The Syntax of Cape Verdean Creole - Marlyse Baptista
  - url: https://www.annualreviews.org/content/journals/10.1146/annurev-linguistics-011516-034054
    title: Creole Tense–Mood–Aspect Systems
---

<!-- AUTO-GENERATED SECTION START - Do not edit below this line -->

# Cape Verdean Kriolu (ALUPEC) Orthography and Dialect Systems

## Overview

Cape Verdean Kriolu (also called Cape Verdean Creole, CVC) is a Portuguese-based creole language spoken across the Cape Verde islands. While Portuguese remains the official language, Kriolu is the dominant spoken language and is increasingly used in written form through the **ALUPEC** (Alfabeto Unificado para a Escrita do Caboverdiano / Alfabétu Kabuverdianu) standardized orthography.

**Critical Context for Skrebe Project:**

- ALUPEC is a **phonemic orthography** that prioritizes sound-to-symbol correspondence over Portuguese etymology
- The language exhibits **significant dialectal fragmentation** between island groups, creating challenges for standardization
- Two main dialect groups exist: **Sotavento** (Leeward, southern islands) and **Barlavento** (Windward, northern islands)
- Terminology note: "Badiu" refers to Santiago/Sotavento varieties; "Sanpadjudu" (São Vicente) refers to Barlavento varieties
- The orthography remains **partially unstandardized** - certain features (accents, til, specific letters) are marked for "further study"

## Key Concepts

### ALUPEC Alphabet Composition

**Official Specification (Decreto-Lei n.º 8/2009):**

- **24 letters**: A B D E F G H I J K L M N Ñ O P R S T U V X Y Z
- **4 official digraphs**: DJ, LH, NH, TX
- **Additional digraph**: RR (for /r/ sound, though not listed in the official four)
- **Reserved letters**: C, Q, W (used only in loanwords and proper names)

**Important Limitation:** ALUPEC defines which letters/digraphs exist but **does not establish comprehensive spelling rules** (orthography). As a result, Cape Verdean Creole writing is not fully standardized, leading to documented variation in authentic usage.

### Phonemic Orthography Principle

ALUPEC follows a **one sound = one symbol** approach:

- Prioritizes phonology over Portuguese etymological spelling
- Aims for consistency across dialects while anchored primarily to **Santiago (Sotavento)** phoneme inventory
- Allows some flexibility for Barlavento variants

## Patterns & Best Practices

### 1. ALUPEC Digraph Rules

The four official digraphs represent specific phonemes:

| Digraph | IPA  | Sound Description                | Portuguese Equivalent      | English Equivalent            |
| ------- | ---- | -------------------------------- | -------------------------- | ----------------------------- |
| **DJ**  | /dʒ/ | Voiced postalveolar affricate    | Portuguese old "j"         | English "j" in "jump"         |
| **LH**  | /ʎ/  | Palatal lateral approximant      | Portuguese "lh" in "filho" | Similar to "lli" in "million" |
| **NH**  | /ɲ/  | Palatal nasal                    | Portuguese "nh" in "ninho" | Spanish "ñ" in "mañana"       |
| **TX**  | /tʃ/ | Voiceless postalveolar affricate | -                          | English "ch" in "chair"       |

**Collation Rules for Linters:**

- Digraphs are **NOT** treated as single letters for alphabetization
- In dictionary sorting, DJ is treated as D + J, LH as L + H, etc.
- This differs from languages like Spanish where digraphs were historically treated as single alphabet members

**Historical Phonological Evolution:**

- Portuguese /ʎ/ (written "lh") evolved to /dʒ/ in Cape Verdean Creole
- This explains why DJ appears as a digraph in ALUPEC

**When to Apply Digraphs:**

- Use DJ for /dʒ/ sound **regardless of position** in word (beginning, middle, end)
- The text does NOT provide explicit transformation rules for when j→dj, li→lh, ni→nh
- These digraphs represent phonemes in the language; they are not transformations from Portuguese

### 2. Nasalization Rules

**Nasal Vowels:**

- Indicated by vowel + N or M
- When N follows a vowel and precedes a consonant (or is word-final), it nasalizes the preceding vowel
- Tilde (~) is also used in some cases (e.g., _mãi_)
- Example: _bon_ represents /bõ/

**Technical Detail:** Vowel+N combinations for nasalization are technically digraphs and should be treated as two separate graphemes in text processing.

### 3. RR Rule

- Phoneme /r/ is written as **RR** internally
- Written as **R** at word beginnings
- Example distinction: _karu_ (expensive) vs _karru_ (cart)

### 4. Features Marked for Further Study

Per Decreto-Lei n.º 8/2009, these remain officially unstandardized:

- **Accentuation** (acentuason)
- **Tilde** (til) - usage beyond basic nasalization
- **Letters Ñ, Y, LH** - their role and necessity in the alphabet

**Implication for Linters:** Be conservative about flagging accent/tilde usage as errors, since official guidance is incomplete.

## Implementation Guidance

### Dialect Differences: Sotavento vs Barlavento

#### Geographic Distribution

**Sotavento (Leeward, Southern Islands):**

- Maio, Santiago, Fogo, Brava
- **Santiago** is the most populous and the reference variety for ALUPEC
- Also called **"Badiu"** (especially Santiago variety)
- Historically settled earlier than Barlavento
- Speakers identify more with African cultural heritage
- Considered **basilectal** (older, more creole-like) on the creole continuum

**Barlavento (Windward, Northern Islands):**

- Boavista, Sal, São Nicolau, Santa Luzia, São Vicente, Santo Antão
- **São Vicente** is the main reference variety for Barlavento
- São Vicente variety also called **"Sanpadjudu"**
- Settled later in Cape Verde's history
- Speakers identify more with Portuguese cultural heritage
- Considered **acrolectal** (more recent, closer to Portuguese) on the creole continuum

**Important Nuance:** The simple basilect/acrolect dichotomy is contested in recent research. Both varieties show complex patterns that don't fit neatly into a linear continuum.

#### Phonological Differences

| Feature                                          | Sotavento                               | Barlavento                 | Notes                                             |
| ------------------------------------------------ | --------------------------------------- | -------------------------- | ------------------------------------------------- |
| First-person pronoun "I" (from Portuguese _mim_) | [ñ] (simple nasality)                   | [m] (maintained consonant) | Represents different stages of phonetic reduction |
| Palato-alveolar fricative                        | Absent                                  | [š] present                | Barlavento retains this Portuguese sound          |
| Verb stress (Santiago-specific)                  | Stress shifts backward in present tense | -                          | _kánta_ (Sotavento) vs _kantá_ (expected pattern) |

**Additional Phonological Notes:**

- Both varieties exist on a continuum with "striking differences on all linguistic levels"
- Phonological differences are significant enough to impact mutual intelligibility
- Each island within these groups has its own distinctive micro-dialect

#### Lexical Differences

Research confirms that **lexical features** distinguish Barlavento and Sotavento varieties, but specific vocabulary differences are not extensively documented in accessible sources.

**What We Know:**

- Vocabulary varies significantly between dialect groups
- Historical and cultural factors (African vs Portuguese orientation) influence lexical choices
- Each island maintains distinctive lexical items

**What's Missing from Public Sources:**

- Comprehensive lexical comparison tables
- Frequency data on variant terms
- Systematic documentation of synonym pairs across dialects

**Implication for Skrebe:** The Peace Corps dictionary likely represents primarily one dialect group. Cross-dialect validation will require additional specialized dictionaries.

### TMA (Tense-Mood-Aspect) Markers

#### Core TMA System Overview

Cape Verdean Creole uses **preverbal markers** to indicate tense, mood, and aspect, rather than verb conjugation. This is a characteristic feature of creole languages.

#### Progressive Aspect Markers

**Critical Finding:** Both _ta_ and _sta_-based forms mark progressive aspect, with **dialectal variation**:

| Dialect Group  | Progressive Markers          | Notes                                                        |
| -------------- | ---------------------------- | ------------------------------------------------------------ |
| **Sotavento**  | _sa_, _sa ta_, _sata_, _ata_ | Santiago/Tarrafal: _sta ta_, _sta na_; Inland: _sata_, _ata_ |
| **Barlavento** | _ta_, _ti ta_, _sta_         | São Vicente commonly uses _ti ta_                            |

**Traditional vs Modern Understanding:**

- **Traditional literature**: Described _ta_ primarily as **habitual**
- **Recent research**: Reveals _ta_ marks **both habitual AND progressive** aspect
- _sta_-based forms (_sta ta_, _sta na_, _sa ta_) are explicitly progressive

**Cognate Relationship:** CVC _ta_ is cognate with Papiamentu _ta_, both derived from Portuguese _está_, showing functional similarities across Portuguese-based creoles.

#### Other Major TMA Markers

| Marker  | Function                                       | Dialect Notes                         | Examples                          |
| ------- | ---------------------------------------------- | ------------------------------------- | --------------------------------- |
| **ta**  | Habitual, Progressive, Future-time reference   | Used in both Sotavento and Barlavento | See progressive table above       |
| **-ba** | Anterior (past), Suffix form                   | Both dialects                         | Appears as verb suffix            |
| **dja** | Completive aspect, Can also function as adverb | Both dialects                         | Position varies                   |
| **al**  | Modal marker                                   | Both dialects                         | Combines with _ta_: _al + ta + V_ |

#### TMA Combination Patterns

**Strict Ordering Rules:**
CVC has rigid rules about TMA marker position within the verb phrase:

1. **ta + sta ta + V** (future progressive)
2. **dja + subject + sta ta / sata + V** (completed progressive)
3. **al + ta + V** (modal + habitual/future)

**Implication for Linters:** These combinations are grammatically valid and should not be flagged as errors.

#### Negation System

**Sotavento (Santiago):**

- Uses preverbal marker **ka** for negation
- Pattern: Subject + ka + verb
- Example: _N ka sabe nada di keli_ ("I don't know anything about that")

**Critical for Translation Quality:** Do NOT "Portuguese-ify" Kriolu prose by replacing _ka_ with Portuguese _não_.

## Trade-offs & Considerations

### Handling Spelling Variation

**Documented Variations in Authentic Usage:**

1. **sempri / senpri** ("always")
   - Both forms appear in Baptista's academic corpus
   - No official guidance on which is standard

2. **nel / n-el** (clitic "I + him/her")
   - _nel_: Compact, preserves author voice
   - _n-el_: Morphologically transparent, analogous to other contractions like _d'el_

**Linter Strategy Options:**

**Option A: Internal Consistency Check**

- Accept both variants globally
- Flag inconsistency **within a single document**
- Example rule: "This document uses _sempri_; found _senpri_ on line 47"

**Option B: Defer to Dialect Preference**

- Allow configuration: Sotavento mode vs Barlavento mode
- Map variants to preferred dialect forms
- Requires building variant→dialect mapping tables

**Option C: Permissive Approach**

- Accept all documented variants
- Focus linter on clear orthographic errors (invalid letters, improper digraphs)
- Provide warnings, not errors, for variations

**Recommendation for Skrebe MVP:** Start with **Option C** (permissive), then add **Option A** (consistency checking) as FR-004 (Dialect Integration) matures.

### Standardization Challenges

**Official Status:**

- ALUPEC approved experimentally in 1998 (Decreto-Lei n.º 67/98)
- Institutionalized in 2009 (Decreto-Lei n.º 8/2009)
- **But**: Not mandatory; many writers still use ad-hoc systems

**Incomplete Specification:**
The 2009 decree explicitly marks these for further study:

- Accents and stress markers
- Tilde usage beyond basic nasalization
- Status of Ñ, Y, LH in alphabet

**Practical Impact:**

- Writers may use accents inconsistently
- Tilde usage varies (e.g., _mãi_ vs _main_ for "mother")
- LH appears in official alphabet but has phonologically evolved to /dʒ/ in most dialects

### Pluricentric Language Proposal

**Current Discussion:**
To address dialectal fragmentation, linguists propose developing Cape Verdean Creole as a **pluricentric language** with two standards:

1. **North (Barlavento) Standard** - centered on São Vicente
2. **South (Sotavento) Standard** - centered on Santiago

**Implications for Skrebe:**

- Users should be able to select their target dialect
- Glossary entries may need dialect tags
- Linter rules may need dialect-specific profiles
- Translation memory should track dialect associations

## Additional Authoritative Resources

### Academic Grammars

1. **Marlyse Baptista (2002)** - _The Syntax of Cape Verdean Creole: The Sotavento Varieties_
   - Published by John Benjamins
   - Comprehensive treatment of morpho-syntax, TMA markers, pronouns, determiners
   - Based on 83 transcribed interviews from 187 speakers
   - **Focus**: Sotavento varieties (Brava, Fogo, Santiago, Maio)
   - **Coverage**: Detailed TMA system, syntactic structures, pronominal paradigms

2. **Jürgen Lang (2012)** - _Gramática do Crioulo da Ilha de Santiago_
   - Comprehensive grammar of Santiago Creole
   - Work in progress with updated editions
   - Available via FAU (Friedrich-Alexander-Universität)

3. **Dominika Swolkien (doctoral dissertation)** - _The Cape Verdean Creole of São Vicente: Its Genesis and Structure_
   - **Focus**: São Vicente variety (Barlavento)
   - Compares CVSV with Santiago variety (CVST)
   - Historical contact linguistics perspective
   - Documents "striking differences on all linguistic levels"

4. **Academic Papers on TMA**:
   - _Cape Verdean 'ta' in its role as a progressive aspect marker_ - Challenges traditional habitual-only interpretation
   - _The Verbal System of the Cape Verdean Creole of Tarrafal, Santiago_ - Semantic analysis of TMA markers with context and time adverbials

### Dictionaries

1. **Manuel Veiga** - _Dicionário Crioulo-Português_
   - 17,000 entries
   - Status: In press/forthcoming (as of research sources)
   - Major comprehensive bilingual dictionary

2. **Nicolas Quint et al. (2002)** - _First Standard Portuguese-Capeverdean Dictionary_
   - Published 2002
   - Addresses technical/linguistic challenges of standardization
   - Likely includes multiple existing dictionaries' data

3. **Peace Corps Dictionary** (referenced in your project)
   - Practical resource for learners
   - Dialect coverage unclear from research
   - May represent primarily one island variety

### Institutional Resources

1. **Capeverdean Creole Institute** (http://www.capeverdeancreoleinstitute.org/)
   - Promotes language recognition and official status
   - Supports ALUPEC standardization
   - Develops curricula and educational materials
   - Maintains library of publications

2. **CLUL (Centro de Linguística da Universidade de Lisboa)**
   - Grammar & Resources research group
   - Produces corpora for Portuguese-based creoles
   - Projects include:
     - "Corpus of Cape Verdean Portuguese"
     - "Dados Orais de Cabo Verde - CV Words" (Oral Data)

3. **Center for Language Technology (Indiana University)**
   - Archived recording collections
   - Literature with audio (poems from "Noti" by Kaoberdiano Dambarà)

### Corpus Linguistics

**Limited Public Availability:**
Research confirms corpus work exists but is not widely accessible online:

- Baptista's syntax work: 83 transcribed interviews from 187 speakers (Sotavento)
- CLUL projects: Oral corpus data for Cape Verdean varieties
- Academic dissertations include field data but may not be publicly released

**Gap for Skrebe Project:** No comprehensive, publicly accessible Cape Verdean Kriolu corpus comparable to resources for major languages.

## Validation for Skrebe Features

### FR-002: Extraction Quality Audit (3,653-word list)

**Validation Approach:**

1. **Check against ALUPEC alphabet**:
   - Flag words containing C, Q, W (unless proper nouns/loans)
   - Verify digraphs are correctly formed (DJ, LH, NH, TX, RR)
   - Check for invalid letter combinations

2. **Identify likely errors**:
   - Portuguese spellings sneaking in (e.g., "não" instead of "ka")
   - Inconsistent nasalization markers (vowel+N vs tilde)
   - Invalid accent patterns (if accents present)

3. **Flag for linguistic review**:
   - Words with unclear dialect assignment
   - Spelling variations (sempri/senpri, nel/n-el)
   - Suspected OCR errors from PDF extraction

4. **Cross-reference resources**:
   - Compare with Peace Corps dictionary
   - Check against Veiga's forthcoming 17,000-entry dictionary (when available)
   - Validate TMA markers against Baptista's documented forms

### FR-003: User Word List (field design)

**Recommended Fields:**

```typescript
interface KrioluGlossaryEntry {
  // Core fields
  headword: string; // ALUPEC spelling
  definition_pt: string; // Portuguese translation
  definition_en?: string; // English translation

  // Dialect information
  dialect: "sotavento" | "barlavento" | "both" | "unknown";
  island_variant?:
    | "santiago"
    | "fogo"
    | "brava"
    | "maio"
    | "sao_vicente"
    | "santo_antao"
    | "sal"
    | "boavista"
    | "sao_nicolau";

  // Linguistic metadata
  word_class:
    | "noun"
    | "verb"
    | "adjective"
    | "adverb"
    | "tma_marker"
    | "pronoun"
    | "conjunction"
    | "other";

  // Variant management
  spelling_variants?: string[]; // e.g., ["sempri", "senpri"]
  preferred_variant?: string; // User's preferred form

  // Usage context
  register?: "formal" | "informal" | "neutral";
  domain?: string; // e.g., "maritime", "agriculture", "religious"

  // Source tracking
  source: "peace_corps" | "veiga" | "baptista" | "user_added";
  confidence: "high" | "medium" | "low";

  // Examples
  example_sentence?: string;
  example_translation?: string;
}
```

**Key Design Decisions:**

1. **Dialect field is mandatory** - Critical for FR-004 integration
2. **Spelling variants as array** - Handles sempri/senpri cases elegantly
3. **TMA marker as word class** - Special category for ta, sta, ka, -ba, dja, al
4. **Source tracking** - Audit trail for extracted vs user-added words
5. **Island-level granularity** - Allows finer analysis than just Sotavento/Barlavento

### FR-004: Dialect Integration (Sotavento ↔ Barlavento mapping)

**Implementation Recommendations:**

1. **Phonological Rule Engine**:
   - Map [ñ] ↔ [m] for first-person pronoun
   - Handle [š] presence/absence in Barlavento
   - Verb stress pattern differences (Santiago-specific)

2. **TMA Marker Mapping**:

   ```
   Progressive:
   Sotavento: sa, sa ta, sata, ata, sta ta, sta na
   Barlavento: ta, ti ta, sta

   Bidirectional suggestion:
   "sta ta" (Sotavento) → suggest "ti ta" for Barlavento users
   ```

3. **Lexical Variant Database**:
   - Build from Veiga dictionary when available
   - Crowdsource from user glossaries
   - Cross-reference São Vicente vs Santiago grammars

4. **User Preference System**:

   ```typescript
   interface DialectPreference {
     target_dialect: "sotavento" | "barlavento";
     island_variant?: string;

     // Linter behavior
     flag_other_dialect_forms: boolean;
     suggest_dialect_alternatives: boolean;

     // Variant handling
     spelling_variant_preference: {
       [word: string]: string; // e.g., {"always": "sempri"}
     };
   }
   ```

5. **Confidence Levels**:
   - **High confidence**: Well-documented TMA markers, phonological rules
   - **Medium confidence**: Attested lexical variants from academic sources
   - **Low confidence**: Suspected patterns without strong documentation
   - **Flag for review**: Uncertain mappings should be surfaced to user

## References

### Primary Academic Sources

1. Baptista, Marlyse (2002). _The Syntax of Cape Verdean Creole: The Sotavento Varieties_. John Benjamins Publishing.
2. Swolkien, Dominika. _The Cape Verdean Creole of São Vicente: Its Genesis and Structure_. Doctoral dissertation.
3. Lang, Jürgen (2012). _Gramática do Crioulo da Ilha de Santiago (Cabo Verde)_. Work in progress.
4. _Cape Verdean 'ta' in its role as a progressive aspect marker_. Academia.edu, 2011.
5. _Creole Tense–Mood–Aspect Systems_. Annual Review of Linguistics, 2018.

### Official Documentation

6. Decreto-Lei n.º 8/2009 - Boletim Oficial (ALUPEC institutionalization)
7. Decreto-Lei n.º 67/98 - ALUPEC experimental approval

### Reference Sites

8. ALUPEC - Wikipedia: https://en.wikipedia.org/wiki/ALUPEC
9. Cape Verdean Creole (Kriolu) - Omniglot: https://www.omniglot.com/writing/kriol.php
10. Capeverdean Creole Institute: http://www.capeverdeancreoleinstitute.org/
11. CLUL Grammar & Resources: https://www.clul.ulisboa.pt/en/grupo/grammar-resources

### Dictionaries

12. Veiga, Manuel. _Dicionário Crioulo-Português_ (17,000 entries, forthcoming)
13. Quint, Nicolas et al. (2002). _First Standard Portuguese-Capeverdean Dictionary_
14. Peace Corps Cape Verdean Kriolu-English Dictionary (referenced in project docs)

---

**Research Completeness Assessment:**

✅ **Answered:** ALUPEC digraph rules (DJ, LH, NH, TX phonology and usage)
✅ **Answered:** Dialect geographic distribution and cultural context
✅ **Answered:** TMA marker differences (ta/sta progressive forms across dialects)
✅ **Answered:** Additional authoritative sources identified
⚠️ **Partially answered:** Specific lexical differences (general patterns confirmed, but comprehensive vocabulary lists not publicly available)
✅ **Answered:** Variation handling strategies for linter design

**Recommended Next Steps for Skrebe Project:**

1. Acquire Veiga's _Dicionário Crioulo-Português_ when published (17,000 entries with dialect tags)
2. Cross-reference Peace Corps dictionary against Baptista's Santiago corpus for dialect coverage
3. Implement permissive linter approach (Option C) for MVP, add consistency checking later
4. Design glossary schema with mandatory dialect field
5. Build TMA marker database from Baptista's documented forms
6. Consider reaching out to Capeverdean Creole Institute for additional resources

<!-- AUTO-GENERATED SECTION END -->

---

## Team Notes

<!-- TEAM-NOTES SECTION START - Add project-specific notes below -->

_Add project-specific decisions, context, and notes here. This section is preserved during research refreshes._

<!-- TEAM-NOTES SECTION END -->
