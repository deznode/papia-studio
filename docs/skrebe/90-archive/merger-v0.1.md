```markdown
## What you have now (and why it’s a good foundation)

The current Papia ASR UI is exactly the right “shell” to grow into a **Papia Studio** experience:

- A single-purpose capture screen (record → waveform → transcript)
- Clear status footer (local model, dialect, device)
- A big transcript panel that can naturally evolve into an **editable document surface**

This is perfect because the Markdown Translation Editor is also a “document surface,” just with more structure (Markdown AST, highlights, suggestions, history).

---

## How the Markdown Translation Editor fits into the main product

Think of the product as a pipeline of _document transformations_, with the editor as the **hub**:

1. **Create/Import** (English doc, or audio transcript, or pasted text)
2. **Generate** (translation draft / transcription draft)
3. **Edit + QA** (Markdown-safe editing, highlights, alternatives)
4. **Approve + Export** (final Markdown/HTML/PDF)
5. **Learn** (store edits/approvals → translation memory / training / eval)

So the editor is not a “feature.” It’s the **place where trust is created**.

---

## MVP priority: what to build first (so you can pivot later)

If your goal is to validate product value fast, prioritize **workflow + trust + data flywheel**, in this order:

### Priority 1 — The Editor Loop (minimum viable “truth surface”)

- Open a document → show Markdown editor → save/export
- Load initial text from:
  - “Translate English” output _or_
  - “ASR Transcript” output

### Priority 2 — Trust Guards (high leverage, low ML dependency)

- Markdown integrity: edits/suggestions must not break formatting (AST-based)
- Preserve numbers, links, named entities (lint + warnings)

### Priority 3 — ALUPEC Consistency (your differentiator)

- ALUPEC linter + auto-fix
- House-style preferences (your chosen spellings)

### Priority 4 — Review speed (makes users come back)

- Segment approvals + simple version history (diffs)
- 2–3 alternative suggestions per highlight (not more)

### Priority 5 — Learning loop (enables every future pivot)

- Store: source, draft, edits, final, tags, time-to-approve
- This powers translation memory now and fine-tuning later

---

## Which of the 7 ideation tracks is “best” for MVP?

Given your editor-first vision and the fact you already have an Electron shell:

### Best MVP track: **Alt 1 (No-RAG) + Alt 2 (Translation Memory)**

- **Alt 1** gives speed: prompt + glossary + ALUPEC lint + safe editor UX.
- **Alt 2** gives compounding quality: approved edits become suggestions next time.

### Add quietly alongside MVP: **a small slice of Alt 5 (Evaluator Lab)**

Not a separate product—just a regression harness so you can swap prompts/models without breaking quality.

### Don’t start with (usually)

- **Alt 4 (fine-tune early):** too dependent on data quality/volume
- **Alt 6 (community platform):** moderation/incentives too early
- **Alt 7 (offline-first beyond ASR):** big scope before validation

---

## How to start with one and pivot to another (without rewriting)

Design around stable “primitives” so the intelligence layer can change:

### The 4 primitives to lock in now

1. **Document Bundle Format** (shared between ASR + translation + editor)
   - `source_text`, `target_markdown`, `segments[]`, `annotations[]`, `versions[]`

2. **Checks API**
   - `lint(markdown, glossary, alupec_rules) -> findings[]`

3. **Suggestions API**
   - `suggest(span, context, constraints) -> candidates[]`
   - Implementation can start prompt-only, later become RAG/TM/fine-tuned.

4. **Review Log**
   - store edits, approvals, tags → powers TM, eval, training, community later

If you build those four, “pivoting” becomes swapping the engine behind `suggest()` and adding data sources—no UI rewrite.

---

## How this fits into your existing Papia ASR Electron UI (concrete integration)

### The cleanest near-term step

Add one button after transcription appears:

**“Open in Editor”**

- It opens a new route/view inside the same Electron window:
  - Tab/left-nav: **ASR** | **Editor** | (later) Glossary | Projects
- The transcript is inserted into a Document Bundle and loaded into the Markdown Editor.

This immediately creates synergy:

- ASR → editable transcript in ALUPEC → exportable Markdown
- Same linting, same highlighting UX, same “approve + save” patterns

---

## Implementation suggestion (within React + Electron)

### Frontend editor choice

- **CodeMirror 6** is typically the best for:
  - Markdown editing
  - inline decorations (highlights)
  - hover tooltips
  - safe plugins
- Monaco is also viable, but CodeMirror tends to be lighter and more “editor-plugin friendly.”

### Markdown safety approach

- Parse Markdown to AST using **unified / remark**.
- Apply suggestions as AST transformations (not raw string replacement).
- Render highlights via CodeMirror decorations, mapped to AST node ranges.

### Local storage (MVP)

- Keep it simple: **SQLite** (or even JSON files) for bundles, versions, and logs.
- Add sync/cloud later if needed.

---

## A practical roadmap (starting from your current skeleton)

### Week 0–2: “Editor appears”

- Add routing/tabs
- Embed Markdown editor component
- Save/load Document Bundle locally
- Export Markdown

### Weeks 3–6: “Trust + ALUPEC”

- ALUPEC lint + auto-fix
- Numbers/links/entity checks
- Simple highlights + suggestion popovers (2–3 candidates)

### Weeks 7–12: “Speed + flywheel”

- Segment approvals
- Diff/history
- Translation memory: reuse approved segments + fuzzy match
- Lightweight evaluation harness (regression set + basic metrics + manual review queue)

---

## One-app vs two-app decision (based on what you’ve shown)

**Right now, I’d build it as one desktop app (Papia Studio) with two modules**:

- ASR module (already exists)
- Editor module (next)

And keep the translation engine modular so you can later:

- extract the editor into a web app, or
- keep desktop-first for offline/privacy audiences

That’s the best “move fast now, keep options later” path.

---

## Next ideation prompt (so we stay concrete)

If you want, I can generate a “Studio IA spec” with:

- navigation structure,
- component breakdown,
- bundle schema,
- and the first 10 UI interactions.

To do that, tell me one thing:
**In the editor, will the primary artifact be**
A) _Kriolu transcript cleanup_ (ASR-first), or  
B) _English→Kriolu translation review_ (translation-first),  
or **both equally**?
```
