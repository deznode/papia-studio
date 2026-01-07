You’ve got *two* projects that are surprisingly complementary:

* **Markdown Translation Editor** = the “truth surface” for *editable, publishable Kriolu text* (ALUPEC, glossary, QA, approvals).
* **Papia ASR** = the “capture surface” for *spoken Kriolu → text* with **offline, local inference** and a Brava-first beachhead. 

The question “one project or separate?” comes down to *go-to-market and coupling*, not tech.

---

## What Papia ASR and the Markdown Editor share (strong overlap)

### Shared artifacts (this is the real glue)

1. **ALUPEC normalization + style transfer**

   * Your ASR strategy explicitly calls out ALUPEC vs etymological spellings and suggests an app-layer post-processor. That same normalizer/linter is *exactly* what the Markdown Editor needs. 
     ✅ This should be a **shared library**.

2. **“Correct & Submit” / review loop**

   * Your ASR roadmap already anticipates collecting human corrections to improve the model. That’s the same loop as the translation editor approvals → TM/training data. 
     ✅ Shared **annotation schema** + **review UI patterns**.

3. **Electron + React UI**

   * Papia ASR already has Electron + React + TS + Tailwind. 
     ✅ The Markdown Editor can be built as a **module inside the same Electron shell** if you choose “one app,” or reused as a package if separate.

---

## Where they differ (why you might keep them separate)

### Different “center of gravity”

* **ASR** is ML-heavy, offline-first, device-performance sensitive, audio pipeline complexity, model fine-tuning. 
* **Markdown Translation Editor** is UX-heavy, collaboration/versioning, glossary/QA, and likely benefits from **cloud** (accounts, shared glossaries, team review).

If you bundle them too early, you risk shipping neither because the complexity multiplies.

---

## Recommendation for MVP strategy

### Best MVP: **Separate products, shared platform**

Ship them as two experiences, but architect them like one company:

* **Project A:** Papia ASR (desktop/offline)
* **Project B:** Markdown Translation Editor (web-first *or* desktop module)
* **Shared Core:** “Papia Language Core” packages + shared data formats

This lets you validate:

* ASR with Brava community/offline users
* Editor with translators/reviewers and content teams

…and still converge later if it’s obvious they belong together.

---

## The “pivot-friendly” way to implement (so you can merge later)

### 1) Create shared packages (highest priority)

Make these **reusable across both**:

* `@papia/alupec` (TS) and/or `papia_alupec` (Python)

  * normalize, lint, auto-fix, style-transfer (ALUPEC ↔ etymological)
* `@papia/text-qc`

  * checks: numbers preserved, links preserved, named entity lock, glossary compliance
* `@papia/segments`

  * segmentation rules + stable IDs (so ASR transcript segments and translation segments can align)
* `@papia/annotation-schema`

  * JSON schema for: highlights, suggestions, reviewer edits, approvals, error tags

This is the foundation that makes pivoting cheap.

### 2) Standardize the interchange format (also very high priority)

Define one canonical “document bundle” format used everywhere:

* Source text (English)
* Kriolu text (Markdown)
* Segment map
* Annotations (highlights/suggestions)
* Review history (diffs, approvals)

Then:

* Papia ASR outputs transcripts into this bundle.
* The Markdown Editor loads/saves this bundle.
* Future training pipelines consume this bundle.

### 3) Defer the “unification decision”

You can keep:

* separate apps,
* shared core,
* shared data formats,
  …and decide later whether to ship as:
* **One app (“Papia Studio”)** with modules, or
* **Two apps** with seamless import/export.

---

## Which “one app” shape makes the most sense (if you do unify)

### Option 1: “Papia Studio” (desktop-first)

Since Papia ASR already uses Electron + Python backend + local inference. 
Add a new module: **Markdown Editor** (CodeMirror/Monaco), and you get:

**Audio → Transcript (ALUPEC) → Edit Markdown → Translate → Export**

This is especially coherent if your users are:

* community researchers
* diaspora orgs
* educators
* anyone who cares about offline/privacy

### Option 2: “Web Editor + Desktop ASR Companion” (most common SaaS route)

* Web app = collaboration, shared glossary, review workflows
* Desktop app = offline transcription
* Bridge = “import transcript bundle” and “sync corrections”

This is cleaner if your users are:

* teams / orgs
* editors who want browser workflows
* people who don’t want an Electron app unless needed

---

## What should be the priority *right now*

If your primary goal remains “grounded Kriolu translation” + editor:

1. **Markdown Editor MVP loop**

   * translate → edit markdown → export
2. **ALUPEC linter + auto-fix**

   * shared with Papia ASR immediately (huge leverage)
3. **Glossary + terminology highlights**
4. **Save review edits + approvals (translation memory)**
5. Only then: fancy suggestion scoring, RAG, model fine-tuning

Meanwhile on ASR:

* Keep moving on the audio → transcript loop, but design its output to drop straight into the editor bundle format. 

---

## How one benefits the other (practical flywheel)

* **ASR produces Kriolu text at scale** → gives you monolingual Kriolu corpora + common phrasing patterns for the editor’s suggestions.
* **Editor produces high-quality corrected Kriolu** → becomes gold data for ASR language modeling/normalization and later MT fine-tuning.
* **Same QA layer** (ALUPEC + glossary + consistency) improves both outputs.

---

## A simple decision rule: keep separate unless this is true

Unify into one product only if:

* the same user, in the same session, routinely needs **both** “transcribe” and “translate/edit markdown,” **and**
* you can ship a coherent “Studio” workflow without doubling scope.

If not, ship separately with shared core and shared file formats.

---

If you want, paste (or summarize) what the Papia ASR UI already includes (main screens + navigation). I’ll propose **two concrete product packaging options**:

1. “Papia Studio” unified IA (tabs, flows, data handoffs)
2. “Two apps” with a clean bridge (import/sync model, shared bundles, shared libs)
