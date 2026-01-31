# Kriolu Orthography Sources
# Fontis di Ortografia Kabuverdianu

> **Purpose / Objetivu:** A bilingual reference archive of authoritative sources for Cape Verdean Kriolu (ALUPEC) orthography, supporting the Skrebe translation editor.
>
> **Status:** Source archive. Dialect uncertainties flagged for future linguistic review.

---

## 1. Sources / Fontis

### S1 — Decreto-Lei n.º 8/2009 (ALUPEC Official)

| Field | Value |
|-------|-------|
| **Title** | Boletim Oficial — Decreto-Lei n.º 8/2009 (Alfabeto Cabo-verdiano / ALUPEC) |
| **Type** | Official legal document (PDF) |
| **Confidence** | **Altíssimu** (Highest) |
| **URL** | https://boe.incv.cv/Bulletins/Download/194 |
| **Local copy** | [`sources/S1-decreto-lei-8-2009-alupec.pdf`](sources/S1-decreto-lei-8-2009-alupec.pdf) |
| **Provides** | Official ALUPEC alphabet composition; notes on ongoing standardization work |

**Key content:**
- Establishes ALUPEC as the official Cape Verdean alphabet
- Defines 24 letters + 4 digraphs (DJ, LH, NH, TX)
- Includes Ñ and Y in the alphabet
- Notes that accents, til, and certain letters (Ñ, Y, LH) require further study

---

### S2 — Decreto-Lei n.º 67/98 (ALUPEC Experimental)

| Field | Value |
|-------|-------|
| **Title** | Decreto-Lei n.º 67/98 — ALUPEC a título experimental |
| **Type** | Official legal text (reproduced) |
| **Confidence** | **Médiu-altu** (Medium-high) |
| **URL** | https://www.axl.cefan.ulaval.ca/afrique/Cap-Vert-lois_alphabet.htm |
| **Provides** | Legal context for ALUPEC's 1998 experimental adoption |

**Note:** Original PDF not directly available from BOE. Reference: "Boletim Oficial n.º 48, 5.º Suplemento, I Série de 31-12-1998"

**Key content:**
- Approved ALUPEC on an experimental basis
- Published foundational "bases" for the alphabet

---

### S3 — Baptista: *The Syntax of Cape Verdean Creole (Sotaventu)*

| Field | Value |
|-------|-------|
| **Title** | Baptista, Marlyse — *The Syntax of Cape Verdean Creole: The Sotavento Varieties* |
| **Type** | Academic (PDF) |
| **Confidence** | **Altú** (High) |
| **URL** | https://theswissbay.ch/pdf/Books/Linguistics/Mega%20linguistics%20pack/Creoles/Cape%20Verdean%20Creole%2C%20The%20Syntax%20of%20%28Baptista%29.pdf |
| **Local copy** | [`sources/S3-baptista-syntax-cape-verdean-creole.pdf`](sources/S3-baptista-syntax-cape-verdean-creole.pdf) |
| **Provides** | Syntactic examples from Sotaventu/Santiago varieties; evidence of spelling variation |

**Key content:**
- Examples of negation with *ka* (e.g., "N ka sabe nada di keli")
- Documents variation in adverb spelling (*sempri* / *senpri*)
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

| Aspect | Rule | Source |
|--------|------|--------|
| Alphabet | 24 letters + 4 digraphs (DJ, LH, NH, TX) | S1 |
| Special chars | Ñ and Y are part of ALUPEC | S1 |

> **Evidence / Evidénsia:**
> "integra vinte e quatro letras e quatro dígrafos"

---

### R2: Negation with *ka* (Sotaventu/Santiago)

Negation in Sotaventu and Santiago varieties uses the preverbal marker *ka*.

| Pattern | Example | Source |
|---------|---------|--------|
| N ka + verb | "N ka sabe nada di keli." | S3 |

> **Evidence / Evidénsia:**
> "N ka sabe nada di keli." — Baptista (S3)

**Implication:** Do not "Portuguese-ify" negation by replacing *ka* with *não* in Kriolu prose.

---

## 4. Open Questions / Dúvidas Abertas

These dialect-sensitive questions are flagged for future linguistic review. No authoritative resolution exists in current sources.

### DÚVIDA-1: *sempri* vs *senpri*

**Issue:** The adverb "always" appears in two spellings in authentic usage.

| Form | Attested in |
|------|-------------|
| sempri | S3 examples |
| senpri | S3 examples |

**Options:**
- **A (internal consistency):** Choose one form and use consistently within a document
- **B (defer):** Await future ALUPEC standardization guidance

**Status:** 🟡 Flagged for review

---

### DÚVIDA-2: *nel* vs *n-el*

**Issue:** Clitic contraction spelling for "n + el" (I + him/her) lacks clear official guidance.

| Form | Rationale |
|------|-----------|
| nel | Preserves author voice, compact |
| n-el | Analogous to contractions like "d'el" in S3 |

**Options:**
- **A:** Preserve *nel* as written
- **B:** Use hyphenated *n-el* for morphological clarity

**Status:** 🟡 Flagged for review

---

## 5. Methodology Notes / Notas di Metodologia

These principles guided the extraction of this archive from proofreading work.

### Code Inviolability
Code blocks, terminal output, file paths, URLs, and identifiers are **never** subject to linguistic correction. They are technical artifacts, not prose.

### Conservative Editing
Changes to prose require clear source support. When a point depends on dialect or personal style without authoritative guidance, flag as [DÚVIDA] rather than impose a standard.

### Source Limitations
- **S2 (Decreto-Lei 67/98):** Original PDF not downloadable from BOE during research session. Using reproduced text from secondary source.

---

## Changelog

| Date | Change |
|------|--------|
| 2026-01-31 | Initial archive created from `.scratch/Kriolu Tutorial Proofreading.md` |
| 2026-01-31 | Downloaded local copies of S1 and S3 PDFs to `sources/` |
