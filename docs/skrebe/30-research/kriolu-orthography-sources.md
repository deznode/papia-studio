# Kriolu Orthography Sources

# Fontis di Ortografia Kabuverdianu

> **Purpose / Objetivu:** A bilingual reference archive of authoritative sources for Cape Verdean Kriolu (ALUPEC) orthography, supporting the Skrebe translation editor.
>
> **Status:** Source archive. Dialect uncertainties flagged for future linguistic review.

---

## 1. Sources / Fontis

### S1 — Decreto-Lei n.º 8/2009 (ALUPEC Official)

| Field          | Value                                                                                  |
| -------------- | -------------------------------------------------------------------------------------- |
| **Title**      | Boletim Oficial — Decreto-Lei n.º 8/2009 (Alfabeto Cabo-verdiano / ALUPEC)             |
| **Type**       | Official legal document (PDF)                                                          |
| **Confidence** | **Altíssimu** (Highest)                                                                |
| **URL**        | https://boe.incv.cv/Bulletins/Download/194                                             |
| **Local copy** | [`sources/S1-decreto-lei-8-2009-alupec.pdf`](sources/S1-decreto-lei-8-2009-alupec.pdf) |
| **Provides**   | Official ALUPEC alphabet composition; notes on ongoing standardization work            |

**Key content:**

- Establishes ALUPEC as the official Cape Verdean alphabet
- Defines 24 letters + 4 digraphs (DJ, LH, NH, TX)
- Includes Ñ and Y in the alphabet
- Notes that accents, til, and certain letters (Ñ, Y, LH) require further study

---

### S2 — Decreto-Lei n.º 67/98 (ALUPEC Experimental)

| Field          | Value                                                              |
| -------------- | ------------------------------------------------------------------ |
| **Title**      | Decreto-Lei n.º 67/98 — ALUPEC a título experimental               |
| **Type**       | Official legal text (reproduced)                                   |
| **Confidence** | **Médiu-altu** (Medium-high)                                       |
| **URL**        | https://www.axl.cefan.ulaval.ca/afrique/Cap-Vert-lois_alphabet.htm |
| **Provides**   | Legal context for ALUPEC's 1998 experimental adoption              |

**Note:** Original PDF not directly available from BOE. Reference: "Boletim Oficial n.º 48, 5.º Suplemento, I Série de 31-12-1998"

**Key content:**

- Approved ALUPEC on an experimental basis
- Published foundational "bases" for the alphabet

---

### S3 — Baptista: _The Syntax of Cape Verdean Creole (Sotaventu)_

| Field          | Value                                                                                                                                              |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Title**      | Baptista, Marlyse — _The Syntax of Cape Verdean Creole: The Sotavento Varieties_                                                                   |
| **Type**       | Academic (PDF)                                                                                                                                     |
| **Confidence** | **Altú** (High)                                                                                                                                    |
| **URL**        | https://theswissbay.ch/pdf/Books/Linguistics/Mega%20linguistics%20pack/Creoles/Cape%20Verdean%20Creole%2C%20The%20Syntax%20of%20%28Baptista%29.pdf |
| **Local copy** | [`sources/S3-baptista-syntax-cape-verdean-creole.pdf`](sources/S3-baptista-syntax-cape-verdean-creole.pdf)                                         |
| **Provides**   | Syntactic examples from Sotaventu/Santiago varieties; evidence of spelling variation                                                               |

**Key content:**

- Examples of negation with _ka_ (e.g., "N ka sabe nada di keli")
- Documents variation in adverb spelling (_sempri_ / _senpri_)
- Uses contraction forms like "d'el" (di + el)

---

## 2. ALUPEC Alphabet / Alfabetu ALUPEC

Per Decreto-Lei n.º 8/2009 (S1):

### Letters (24)

```
A B D E F G H I J K L M N Ñ O P R S T U V X Y Z
```

### Digraphs (4)

```
DJ  LH  NH  TX
```

### Standardization Notes

The decree explicitly marks the following as requiring further study ("aprofundamentu"):

- Accentuation (acentuason)
- Tilde (til)
- Letters Ñ, Y, LH

> **Evidence / Evidénsia:**
> "continuar a aprofundar a questão da acentuação e do til … Ñ, … Y … LH"

---

## 3. Established Rules / Regras Estabelesidu

### R1: ALUPEC Letter/Digraph Inventory

| Aspect        | Rule                                     | Source |
| ------------- | ---------------------------------------- | ------ |
| Alphabet      | 24 letters + 4 digraphs (DJ, LH, NH, TX) | S1     |
| Special chars | Ñ and Y are part of ALUPEC               | S1     |

> **Evidence / Evidénsia:**
> "integra vinte e quatro letras e quatro dígrafos"

---

### R2: Negation with _ka_ (Sotaventu/Santiago)

Negation in Sotaventu and Santiago varieties uses the preverbal marker _ka_.

| Pattern     | Example                   | Source |
| ----------- | ------------------------- | ------ |
| N ka + verb | "N ka sabe nada di keli." | S3     |

> **Evidence / Evidénsia:**
> "N ka sabe nada di keli." — Baptista (S3)

**Implication:** Do not "Portuguese-ify" negation by replacing _ka_ with _não_ in Kriolu prose.

---

## 4. TMA (Tense-Mood-Aspect) Markers / Markadoris TMA

TMA markers are grammatical particles that indicate tense, mood, and aspect. Kriolu relies heavily on these markers rather than verb conjugation.

### Progressive Aspect by Dialect

Research-corrected values based on Baptista (2002), Lang (2012), and Swolkien:

| Dialect                     | Progressive Markers                       | Notes                   |
| --------------------------- | ----------------------------------------- | ----------------------- |
| **Sotavento (Badiu)**       | sa, sa ta, sata, ata, sta ta, sta na, sta | Multi-word forms common |
| **Barlavento (Sanpadjudu)** | ta, ti ta, sata                           | Simpler marker system   |
| **Common**                  | ta                                        | Valid in both dialects  |

> **Critical Note:** Modern research confirms that `ta` marks **BOTH habitual AND progressive** aspect, contrary to some traditional literature that classified it as habitual-only.

### TMA Combination Patterns

Valid combinations documented in the literature:

| Pattern                  | Meaning                 | Example                           |
| ------------------------ | ----------------------- | --------------------------------- |
| ta + V                   | Habitual/Progressive    | "N ta kume" (I eat / I am eating) |
| sta ta + V               | Progressive (Sotavento) | "N sta ta kume" (I am eating)     |
| dja + subject + sata + V | Perfect progressive     | "Dja N sata kume"                 |
| al + ta + V              | Future                  | "N al ta kume" (I will eat)       |

### Linter Implications

- Do **NOT** flag `ta` as incorrect in any dialect (valid in both)
- Use dialect-specific marker sets when preference is set
- Flag mixing of markers only within a document (consistency check)
- Multi-word markers must be matched before single-word (e.g., "sta ta" before "sta")

> **Evidence / Evidénsia:**
> Baptista (2002) provides extensive documentation of TMA systems in Sotavento varieties. See S3 for syntactic examples.

---

## 5. Dialect Differences / Diferensas Dialetal

### Overview

Cape Verdean Kriolu has two major dialect groups based on geography:

| UI Term        | Linguistic Term | Islands                                               | Cultural Orientation            |
| -------------- | --------------- | ----------------------------------------------------- | ------------------------------- |
| **Sotavento**  | Badiu           | Santiago, Fogo, Brava, Maio                           | African heritage, basilectal    |
| **Barlavento** | Sanpadjudu      | São Vicente, Santo Antão, Sal, Boa Vista, São Nicolau | Portuguese heritage, acrolectal |

### Phonological Differences

| Feature                       | Sotavento (Badiu)     | Barlavento (Sanpadjudu) |
| ----------------------------- | --------------------- | ----------------------- |
| First-person pronoun          | [ñ]                   | [m]                     |
| Palato-alveolar fricative [š] | Absent                | Present                 |
| Verb stress (Santiago)        | _kánta_ (penultimate) | _kantá_ (final)         |

### Type System Mapping

The codebase uses three separate type systems that must be mapped:

| Layer    | Type                | Values                                         |
| -------- | ------------------- | ---------------------------------------------- |
| UI       | `DialectVariant`    | `'Sotavento'` \| `'Barlavento'`                |
| Linter   | `DialectPreference` | `'sotavento'` \| `'barlavento'` \| `'general'` |
| Wordlist | `Dialect`           | `'badiu'` \| `'sanpajudu'` \| `'common'`       |

See `packages/text-core/src/dialect/mapping.ts` for conversion utilities.

---

## 6. Spelling Variation Strategy / Estratégia di Variason

### MVP Approach (Option C: Permissive)

Documented spelling variations should be **accepted** without error. The linter focuses on clear errors rather than stylistic preferences.

| Variation                 | Treatment                                      |
| ------------------------- | ---------------------------------------------- |
| sempri / senpri           | Accept both, no warning                        |
| nel / n-el                | Accept both, no warning                        |
| Accents/stress markers    | Accept (unstandardized per Decreto-Lei 8/2009) |
| Tilde beyond nasalization | Accept (unstandardized)                        |

### Future Enhancement (Option A: Consistency)

A future consistency checker could:

- Detect when a document mixes variants (e.g., uses both "sempri" and "senpri")
- Suggest standardizing to the dominant form
- Never auto-correct, only suggest

### Unstandardized Features

Per Decreto-Lei n.º 8/2009, these features require further study ("aprofundamentu"):

- Accents (acentuason)
- Tilde usage beyond nasalization
- Status of Ñ, Y, LH

**Linter guidance:** Be **conservative** about flagging these as errors.

---

## 7. Additional Sources / Fontis Adisional

### S4 — Lang: _A Grammar of Santiago Creole_

| Field          | Value                                                           |
| -------------- | --------------------------------------------------------------- |
| **Title**      | Lang, Jürgen — _A Grammar of Santiago Creole (Cape Verde)_      |
| **Type**       | Academic reference grammar                                      |
| **Confidence** | **Altú** (High)                                                 |
| **Year**       | 2012                                                            |
| **Provides**   | Comprehensive Santiago (Sotavento) grammar including TMA system |

### S5 — Swolkien: _São Vicente Grammar_

| Field          | Value                                      |
| -------------- | ------------------------------------------ |
| **Title**      | Swolkien — _Grammar of São Vicente Creole_ |
| **Type**       | Academic reference grammar                 |
| **Confidence** | **Altú** (High)                            |
| **Provides**   | Barlavento dialect documentation           |

### S6 — Veiga Dictionary (Forthcoming)

| Field        | Value                                             |
| ------------ | ------------------------------------------------- |
| **Title**    | Veiga, Manuel — _Disionáriu Kabuverdianu_         |
| **Type**     | Dictionary (17,000+ entries)                      |
| **Status**   | Referenced in literature, awaiting publication    |
| **Provides** | Comprehensive vocabulary with dialect annotations |

---

## 8. Open Questions / Dúvidas Abertas

These dialect-sensitive questions are flagged for future linguistic review. No authoritative resolution exists in current sources.

### DÚVIDA-1: _sempri_ vs _senpri_

**Issue:** The adverb "always" appears in two spellings in authentic usage.

| Form   | Attested in |
| ------ | ----------- |
| sempri | S3 examples |
| senpri | S3 examples |

**Options:**

- **A (internal consistency):** Choose one form and use consistently within a document
- **B (defer):** Await future ALUPEC standardization guidance

**Status:** 🟡 Flagged for review

---

### DÚVIDA-2: _nel_ vs _n-el_

**Issue:** Clitic contraction spelling for "n + el" (I + him/her) lacks clear official guidance.

| Form | Rationale                                   |
| ---- | ------------------------------------------- |
| nel  | Preserves author voice, compact             |
| n-el | Analogous to contractions like "d'el" in S3 |

**Options:**

- **A:** Preserve _nel_ as written
- **B:** Use hyphenated _n-el_ for morphological clarity

**Status:** 🟡 Flagged for review

---

## 9. Methodology Notes / Notas di Metodologia

These principles guided the extraction of this archive from proofreading work.

### Code Inviolability

Code blocks, terminal output, file paths, URLs, and identifiers are **never** subject to linguistic correction. They are technical artifacts, not prose.

### Conservative Editing

Changes to prose require clear source support. When a point depends on dialect or personal style without authoritative guidance, flag as [DÚVIDA] rather than impose a standard.

### Source Limitations

- **S2 (Decreto-Lei 67/98):** Original PDF not downloadable from BOE during research session. Using reproduced text from secondary source.

---

## Changelog

| Date       | Change                                                                  |
| ---------- | ----------------------------------------------------------------------- |
| 2026-01-31 | Initial archive created from `.scratch/Kriolu Tutorial Proofreading.md` |
| 2026-01-31 | Downloaded local copies of S1 and S3 PDFs to `sources/`                 |
| 2026-02-02 | Added TMA markers section with dialect-specific forms                   |
| 2026-02-02 | Added dialect differences section (Sotavento/Barlavento)                |
| 2026-02-02 | Added spelling variation strategy (permissive MVP)                      |
| 2026-02-02 | Added additional sources (Lang, Swolkien, Veiga)                        |
