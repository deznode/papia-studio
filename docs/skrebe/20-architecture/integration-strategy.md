# Skrebe Integration Strategy

> **Historical Context:** This document consolidates the Papia ASR + Skrebe integration analysis. Earlier versions (v0–v0.2) explored desktop-first vs web-first approaches. The decision was made to go **web-first** with IndexedDB storage, with Electron as a future enhancement. See `90-archive/merger-*.md` for the exploration history.

---

## The Principle: "Build the spine now, add muscles later"

We will implement a minimal experience, but we will NOT throw away:

- highlighting + suggestions,
- ALUPEC grounding,
- glossary enforcement,
- review/approval loop,
- translation memory,
- evaluation harness,
- later RAG/fine-tuning/community.

We preserve them by designing 4 permanent primitives.

---

## The 4 Primitives That Preserve Your Whole Vision

### 1) Document Bundle (canonical artifact)

**One JSON bundle** that always represents the project, even if stored locally.

Example shape:

- `source`: English (plain text or Markdown)
- `target`: Kriolu Markdown (ALUPEC)
- `segments[]`: stable IDs + ranges + alignment
- `annotations[]`: highlights, issues, suggestions, severities
- `versions[]`: snapshots + diffs + timestamps
- `glossary`: embedded or referenced
- `meta`: dialect preference, style choices, model info

If you have this, you can later add:

- accounts, sync, collaboration, team glossaries,
- Electron offline,
- ASR import/export,
- training pipelines,

without changing how the editor thinks.

---

### 2) Checks Pipeline (lint as a first-class citizen)

A "check runner" that outputs structured findings:

- ALUPEC lint issues
- glossary mismatches
- numbers/links/entity preservation
- format safety warnings
- "risky span" heuristics

Output always becomes `annotations[]`.

**Today:** heuristics.
**Later:** model-based confidence, dialect detection, RAG-backed citations.

---

### 3) Suggestions Interface (pluggable engines)

Define one contract:

```typescript
suggest(span, context, constraints) -> candidates[]
```

Where candidates include:

- replacement text
- reason label
- confidence / severity
- proof/trace (optional later: "from glossary entry" or "from reference snippet")

**MVP engine:** prompt-only.
**Next engine:** translation memory.
**Next engine:** RAG.
**Next engine:** fine-tuned model.

No UI rewrite needed.

---

### 4) Review Log (the flywheel)

Every meaningful user action is logged:

- edits
- accepted suggestion
- rejected suggestion
- approvals
- error tags

**MVP** uses it only for history.
**Later** it becomes:

- translation memory,
- evaluation datasets,
- fine-tuning supervision,
- community signals.

---

## MVP Scope (single-user, no accounts)

### What we ship now (minimal vertical slice)

1. **Next.js web app** (local-first)
2. Markdown editor (CodeMirror 6) + split view optional
3. "Translate" button (English → Kriolu draft)
4. Document Bundle saved **locally** (IndexedDB) + export/import `.papia.json`
5. Checks pipeline v0:
   - ALUPEC linter (basic rules + house list)
   - glossary highlight (simple exact/lemma match)
   - numbers + links preservation
6. Suggestions v0:
   - 2–3 alternatives per highlighted span (prompt-only)
7. Version snapshots (light): "generated", "edited", "final"

This is small enough to ship, but it contains the entire architecture.

---

## Local-First Storage (single user)

Use:

- **IndexedDB** for bundles + history (via Dexie or similar)
- Export/Import file format: `.papia.json` (your Document Bundle)
- Optional: "Export Markdown" and "Export package" (markdown + bundle)

Later, when you add accounts:

- the same bundle syncs to Postgres/S3.

No re-architecture needed.

---

## How We Preserve the 7 Alternative Ideation Tracks

You are not choosing one forever; you are choosing a **starting engine**.

### Start: Alt 1 + Alt 2 "in embryo"

- Alt 1 (No-RAG): prompt-based translation + suggestions
- Alt 2 (TM): log edits now; turn them into TM later with zero UI changes

### Add quietly: Alt 5 (Evaluator Lab) as a dev tool

- a small regression test set you run locally/CI
- protects you as you iterate prompts/models

### Natural pivots later (enabled by the primitives)

- Alt 3 (RAG-heavy): just plug RAG into `suggest()` and/or `check()`
- Alt 4 (Fine-tune): train on Review Log + approved bundles
- Alt 6 (Community): the same review events become reputation signals
- Alt 7 (Offline): Electron becomes a different runtime for the same bundle + UI

---

## Idea → Primitive Mapping

| Idea                     | Maps To                         |
| ------------------------ | ------------------------------- |
| Highlight risky words    | `checks pipeline → annotations` |
| Inline alternatives      | `suggest() candidates`          |
| ALUPEC enforcement       | `alupec lint + autofix`         |
| Approvals + diff history | `versions[] + review log`       |
| Translation memory       | derived from `approved edits`   |
| RAG references           | `suggest() proof/trace`         |
| Fine-tuning              | `approved pairs + tags`         |

Nothing gets forgotten; it's just scheduled.
