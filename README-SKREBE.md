# Skrebe

**"Skrebe Kriolu."**

**Skrebe** is a community-friendly writing tool for **Cape Verdean Kriolu (ALUPEC)**.
It starts with **English → Kriolu draft generation**, then lets you **edit and polish the result in a Markdown editor** with helpful highlights and alternatives.

Skrebe is part of the [Papia Studio](README.md) suite:
- **[Papia ASR](README-PAPIA-ASR.md)** — "Bu ta papia. Nu ta skrebe." — Offline speech recognition
- **Skrebe** — "Skrebe Kriolu." — Markdown translation editor

---

## What Skrebe is (in one sentence)
A **Markdown Translation Editor** for creating clean, consistent **ALUPEC Kriolu** text—drafted by an LLM, finished by you.

---

## Product principles
- **You stay in control:** AI drafts, humans decide.
- **Markdown stays valid:** formatting should never break.
- **ALUPEC consistency matters:** we lint and suggest fixes.
- **Local-first MVP:** single-user, no accounts, your drafts live on your device.

---

## MVP scope (now)
- Create/open a document
- Paste English → generate a Kriolu draft
- Edit the Kriolu output as **Markdown**
- Highlight issues (starting with: ALUPEC + glossary + preservation checks)
- Offer 2–3 inline alternatives per highlighted span
- Export:
  - Markdown
  - a portable “bundle” (`.papia.json`) for import/export and future sync

---

## The “spine” (future-proof architecture)
Skrebe is built around four permanent primitives:

1) **Document Bundle** (canonical artifact)  
   Stores source, target Markdown, segments, annotations, versions, glossary, review log.

2) **Checks pipeline → annotations**  
   Lint/QA generates structured highlights (ALUPEC, glossary, numbers/links/names).

3) **Suggestions interface (pluggable)**  
   One contract for alternatives; engine can be prompt-only now, TM/RAG later.

4) **Review log (learning loop)**  
   Every accepted/rejected suggestion and edit becomes training/evaluation fuel.

This design lets us add **Translation Memory**, **RAG**, **fine-tuning**, **collaboration**, or **Electron desktop** later without rewriting the editor.

---

## Repository map
Skrebe docs live here:

- `docs/skrebe/` — ideation, prompts, roadmap, integration notes

The Skrebe app (web) will live here:

- `packages/skrebe-web/` — Next.js web app (local-first MVP)

Related Papia components:

- `packages/desktop/` — Electron UI for Papia ASR
- `packages/inference/` — Python inference server
- `packages/training/` — training code
- `packages/data-pipeline/` — data pipeline utilities

---

## Getting started (once `packages/skrebe-web` exists)
From repo root:

```bash
pnpm install
pnpm -C packages/skrebe-web dev
```

Then open the local URL printed by Next.js.

> MVP is single-user and local-first (no accounts). Drafts are stored in the browser (IndexedDB) and exportable as files.

---

## Docs to read first

If you're building the MVP, start here (paths relative to repo root):

* `docs/skrebe/00-mvp/phase0.md` — Phase 0 implementation notes
* `docs/skrebe/00-mvp/roadmap.md` — milestones and sequencing
* `docs/skrebe/10-product/priority-framework.md` — what to build first and why
* `docs/papia-asr/20-architecture/technical-strategy.md` — shared platform/architecture notes

---

## How Skrebe relates to Papia ASR

Skrebe can ingest text from multiple sources:

* English documents (translate → edit → export)
* Papia ASR transcripts (clean up transcript → export/share)

Long-term: both can converge into a “Studio” experience, but Skrebe is designed to work independently.

---

## Status

* ✅ Ideation + architecture spine captured in `docs/skrebe/`
* ⏳ Web app implementation (Next.js + Markdown editor) in progress

---

## Contributing (lightweight)

* Keep docs and code **simple and readable**
* Prefer **small PRs** that add one capability end-to-end
* Never break Markdown validity in the editor
* Treat ALUPEC rules and glossary enforcement as first-class

---

## License / data note

Skrebe is intended to be respectful of community language norms and data ownership.
MVP is local-first; syncing or cloud features (if added) should be opt-in and privacy-forward.
