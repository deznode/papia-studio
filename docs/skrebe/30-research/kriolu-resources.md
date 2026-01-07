```markdown
## Deconstruct
- **Goal:** Ground an LLM to translate **English → Cabo Verde Kriolu** using **ALUPEC**, with a **preference** (not a hard constraint) for **Brava** usage when available.
- **Success criteria:** Consistent ALUPEC spelling, idiomatic Kriolu (not English calques), minimal dialect-mixing inside a single output.

---

## Diagnose (key constraint you should encode)
**ALUPEC is an officially recognized alphabet, but it does not fully standardize spelling across dialects**, so you must supply “house rules” (your preferred spellings) to keep outputs consistent. :contentReference[oaicite:0]{index=0}

---

## Develop: Research-grade resources to ground EN→Kriolu (ALUPEC) with Brava preference

### 1) Brava reference (best for “preferred forms” + examples)
- **APiCS Survey: Cape Verdean Creole of Brava** (structured grammar + examples; ideal as a “dialect preference guide”). :contentReference[oaicite:1]{index=1}  
- **APiCS Brava contribution page** (metadata + context for the Brava lect; useful for documentation and prompt grounding). :contentReference[oaicite:2]{index=2}  

### 2) Orthography / policy anchors (for ALUPEC grounding)
- **Boletim Oficial (INCV) issue containing Resolução n.º 48/2005** (official publication channel). :contentReference[oaicite:3]{index=3}  
- **Cape Verde government note on institutionalizing ALUPEC** (policy framing and intent). :contentReference[oaicite:4]{index=4}  
- (Accessible overview) **Omniglot: Cape Verdean Creole writing/ALUPEC** (good quick reference for implementers). :contentReference[oaicite:5]{index=5}  

### 3) Lexicon for glossary constraints (EN→Kriolu term bank)
- **Peace Corps English–Kriolu Dictionary (PDF)** (highly practical seed glossary). :contentReference[oaicite:6]{index=6}  

### 4) Parallel/benchmark data for evaluation (dialect may be mixed → still useful)
- **Kreyòl-MT (NAACL / arXiv)**: large Creole MT dataset + models; helpful for baseline MT and data ideas. :contentReference[oaicite:7]{index=7}  
- **FLORES-200 repo list includes Kabuverdianu (`kea_Latn`)** (widely used evaluation benchmark). :contentReference[oaicite:8]{index=8}  
- **FLORES+ (OLDI, Hugging Face) lists `kea`** (handy for reproducible dev/devtest evaluation). :contentReference[oaicite:9]{index=9}  

---

## Deliver: Optimized prompts (ALUPEC + Brava preference, not constraint)

### A) Translation prompt (drop-in, works across ChatGPT/Claude/Gemini)
**SYSTEM**
You are a professional translator for **Cabo Verde Kriolu (Kabuverdianu, kea)**.
Translate **English → Kriolu** using **ALUPEC** spelling conventions.

Dialect handling:
- Prefer **Brava**-compatible wording when it is natural and you are confident.
- If unsure, use widely understood Cape Verde Kriolu forms.
- Avoid mixing conflicting dialect variants within the same passage.

Rules:
- Be idiomatic; do not calque English.
- Preserve meaning, tone, names, numbers, and formatting.
- No explanations—output only the translation.
- If a phrase is ambiguous, choose the most neutral translation that preserves intent.

**USER**
House style (ALUPEC):
- Use consistent ALUPEC spelling. When multiple spellings are possible, follow this preference list:
  1) [YOUR preferred spellings / tokens]
  2) [fallback spellings]

Optional references (snippets):
- Brava usage notes (APiCS excerpts): [PASTE 2–6 short snippets]
- Glossary (EN→Kriolu): [PASTE relevant entries]

Translate:
<<<
{ENGLISH_TEXT}
>>>

### B) Post-edit “linter” prompt (catches dialect drift + English-shaped phrasing)
You are a Kriolu QA reviewer.
Check the draft for:
1) English calques / unnatural syntax,
2) inconsistent ALUPEC spellings,
3) avoidable non-Brava choices (only if a clearer Brava-preferred option exists).

Return:
- A bullet list of fixes (max 8),
- Then the corrected final translation only.

Inputs:
English: <<<...>>>
Draft: <<<...>>>
Style/Glossary: <<<...>>>

---

## Implementation guidance (fast, effective grounding)
1) Build a small **ALUPEC house-style sheet** (your preferred spellings for function words, pronouns, common verbs, negation, TMA markers).
2) Convert the **Peace Corps dictionary PDF** into a searchable glossary for RAG + “must-use term” constraints. :contentReference[oaicite:10]{index=10}
3) Use **APiCS Brava** as your “preference oracle” for constructions you want to sound Brava-leaning, without forcing it everywhere. :contentReference[oaicite:11]{index=11}
4) Evaluate with **FLORES+/FLORES-200 kea** for regression tests (even if mixed-dialect). :contentReference[oaicite:12]{index=12}
```

If you want, paste 10–20 lines of **your preferred ALUPEC Brava-ish writing** (or a short sample you like), and I’ll turn it into a compact “house style” section you can drop into the system prompt to make outputs noticeably more consistent.
