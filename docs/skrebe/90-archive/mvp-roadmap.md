````markdown
# One-Page Product Spine Spec — Papia Markdown Translation Editor (Single-User MVP, Future-Proof)

## 0) Product statement

A local-first web app that turns **English → Cabo Verde Kriolu (ALUPEC)** into an **editable Markdown document** with **lint-driven highlights** and **inline alternatives**, while logging edits to power **translation memory, evaluation, and future training**.

---

## 1) Non-negotiables

- Markdown stays valid (edits/suggestions must not break structure).
- ALUPEC consistency is enforceable (lint + autofix).
- Glossary is enforceable (must-use/avoid; highlights + suggestions).
- Everything is stored locally for MVP (single-user, no accounts).
- All “future ideas” attach to extension points (checks, suggestions, log).

---

## 2) Core primitives (the permanent spine)

### A) Document Bundle (canonical artifact)

**File extension:** `.papia.json`  
**Storage:** IndexedDB (MVP), later syncable to cloud/Electron.

**Schema v0 (minimal)**

```json
{
  "bundle_version": "0.1",
  "meta": {
    "id": "uuid",
    "title": "string",
    "created_at": "ISO-8601",
    "updated_at": "ISO-8601",
    "source_lang": "en",
    "target_lang": "kea",
    "orthography": "ALUPEC",
    "dialect_preference": "brava|none",
    "model_info": {
      "provider": "string",
      "model": "string",
      "prompt_rev": "string"
    }
  },
  "source": {
    "format": "text|markdown",
    "text": "string"
  },
  "target": {
    "format": "markdown",
    "text": "string"
  },
  "segments": [
    {
      "id": "seg_001",
      "source_range": [0, 120],
      "target_range": [0, 145],
      "status": "draft|edited|approved",
      "hash": "string"
    }
  ],
  "annotations": [
    {
      "id": "ann_001",
      "type": "alupec|glossary|preservation|risk|style",
      "severity": "info|warn|error",
      "range": { "side": "target", "start": 34, "end": 52 },
      "message": "string",
      "rule_id": "string",
      "data": {
        "expected": "string",
        "found": "string",
        "candidates": ["string"]
      }
    }
  ],
  "versions": [
    {
      "id": "ver_001",
      "label": "generated|edited|approved",
      "created_at": "ISO-8601",
      "target_text": "string",
      "diff_from": "ver_000"
    }
  ],
  "glossary": {
    "version": "0.1",
    "entries": [
      {
        "src": "string",
        "tgt": ["string"],
        "policy": "must|should|avoid",
        "notes": "string"
      }
    ]
  },
  "review_log": [
    {
      "ts": "ISO-8601",
      "event": "translate|edit|accept_suggestion|reject_suggestion|approve_segment|export",
      "payload": {
        "segment_id": "seg_001",
        "before": "string",
        "after": "string",
        "ann_id": "ann_001"
      }
    }
  ]
}
```
````

**Why this matters:** this bundle is what enables every pivot (TM, RAG, fine-tune, collaboration) without rewriting the editor.

---

### B) Checks Pipeline (lint → annotations)

**Contract**

- Input: `(bundle, house_style)`
- Output: `annotations[]` (structured, UI-renderable)

**Checks v0 (MVP)**

1. `alupec_lint`: inconsistent spellings, forbidden chars, house spellings
2. `glossary_check`: must/avoid matches and misses
3. `preservation_check`: numbers, URLs, email, @handles, IDs, dates

**Checks v1+ (later)**

- named entity drift, punctuation drift, length ratio anomalies
- dialect-variance hints (soft)
- model-based confidence/risk scoring

---

### C) Suggestions Engine (pluggable)

**Contract**
`suggest({span, context, constraints}) -> Candidate[]`

**Candidate**

```json
{
  "text": "string",
  "label": "more idiomatic|matches glossary|ALUPEC fix|simpler",
  "confidence": 0.0,
  "source": "prompt|tm|rag|finetune",
  "proof": { "glossary_entry_id": "optional", "reference_snippet": "optional" }
}
```

**MVP sources**

- prompt-only alternatives (2–3)
- ALUPEC autofix candidate
- glossary-driven candidate

**Later sources**

- TM (fuzzy match suggestions)
- RAG (reference-backed)
- fine-tuned model

---

### D) Review Log (learning loop)

Everything meaningful becomes an event:

- edit/accept/reject/approve
  This is how you later build:
- translation memory (Alt 2)
- evaluator lab datasets (Alt 5)
- supervised training pairs (Alt 4)
- community reputation signals (Alt 6)

---

## 3) UI spine (MVP information architecture)

Single-user app, no accounts:

**Left nav or top tabs**

- **Documents**
- **Editor**
- **Glossary**
- **Settings**
- (Dev) **Evaluation**

**Editor screen (MVP)**

- Source pane (read-only) + Target Markdown editor
- Highlights (annotations) in target editor
- Hover/side panel: message + 2–3 suggestions + apply
- Buttons: Translate / Re-run checks / Export Markdown / Export Bundle

---

## 4) Tech choices (web-first, local-first)

### Editor

- **CodeMirror 6** (Markdown, decorations, tooltips)

### Markdown safety

- **unified + remark** pipeline
- Suggestions applied via **range mapping** with guardrails; later upgrade to AST-based transforms if needed.

### Local storage

- IndexedDB via **Dexie**
- Export/import `.papia.json`

### Minimal backend (optional for MVP)

Two viable MVP modes:

- **Pure client** calling hosted LLM directly (fastest, but exposes keys—often not acceptable)
- **Tiny Next.js API route** as LLM proxy (recommended)

---

## 5) Milestones (small but vision-preserving)

### Phase 0 (2–4 days): “Bundle + Editor”

- Create/open/save bundles in IndexedDB
- CodeMirror editor loads/saves `target.text`
- Export/import `.papia.json`
- Export Markdown

### Phase 1 (Week 1–2): “Translate + Checks”

- Translate English → target Markdown draft
- Run checks → annotations (ALUPEC + glossary + preservation)
- Render highlights + issues list

### Phase 2 (Week 3–6): “Suggestions + Versions” ✅ COMPLETE

- Suggestion popover with 2–3 candidates
- Accept/reject logs
- Version snapshots: generated/edited
- Segmenting v0 (paragraph-based)

### Phase 3 (Week 7–10): "Polish + Deploy" ✅ COMPLETE

> **Scope change (2026-02):** Segment approvals were completed in Phase 2 (PR #15). Phase 3 pivots to hardening the product for real usage and deploying to production. Deployment target changed from Vercel to Fly.io (spec 013).

**Phase 3a: UX Polish** ✅

- Walk the full user flow (create → translate → edit → fix → approve → export) and fix rough edges
- Replace `alert()` calls with proper toast/notification UI (sonner)
- Improve empty states, loading states, and error feedback
- Ensure visual consistency with the design system
- Add meta tags, favicon, and OG images for sharing
- Basic mobile responsiveness (desktop-first, MobileNotice component for < 768px)

**Phase 3b: Deploy to Fly.io** ✅

- Deploy skrebe-web to Fly.io (Dockerfile + `fly.toml`)
- Configure environment (Gemini API key via `fly secrets set`)
- Verify production build with `text-core` workspace dependency
- Add `/api/health` endpoint for health checks
- Deployment script: `scripts/deploy-skrebe.sh`

### Phase 4 (Future): "TM + Eval"

- Derive TM candidates from approved segments
- Basic eval harness: store a small test set + run regressions
- RAG-backed suggestions using Kriolu reference corpus

---

## 6) "Future ideas" mapping (so nothing gets lost)

- RAG references → `suggest().proof` + `checks` adding citation-based warnings
- Fine-tuning → training pairs from `review_log` + `approved segments`
- Collaboration/accounts → sync bundles + multi-user review log
- Electron/desktop → same bundle + adapters (filesystem, offline caches, ASR import)
- Community platform → review log becomes reputation + moderation queue

---

## 7) Definition of Done (MVP)

- User can: paste English → translate → edit Markdown → fix highlighted issues → export Markdown and bundle.
- ALUPEC lint + glossary + preservation checks generate visible highlights.
- Suggestions apply safely and are logged.
- Bundles persist locally and are portable via export/import.

```

If you want, I can also generate:
- a **starter repo structure** (Next.js folders + types + services),
- TypeScript types for the bundle schema and annotations,
- and a “first 10 tasks” engineering checklist aligned to Phase 0–1.
::contentReference[oaicite:0]{index=0}
```
