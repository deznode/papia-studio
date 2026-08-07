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

1. **Document Bundle** (canonical artifact)  
   Stores source, target Markdown, segments, annotations, versions, glossary, review log.

2. **Checks pipeline → annotations**  
   Lint/QA generates structured highlights (ALUPEC, glossary, numbers/links/names).

3. **Suggestions interface (pluggable)**  
   One contract for alternatives; engine can be prompt-only now, TM/RAG later.

4. **Review log (learning loop)**  
   Every accepted/rejected suggestion and edit becomes training/evaluation fuel.

This design lets us add **Translation Memory**, **RAG**, **fine-tuning**, **collaboration**, or **Electron desktop** later without rewriting the editor.

---

## ALUPEC Linting & Dictionary

Skrebe validates Kriolu text against ALUPEC orthography rules using a **3,653-word dictionary** extracted from the Peace Corps English-Kriolu Dictionary.

### Data Flow

```mermaid
graph TB
    subgraph extraction["🔧 One-time Extraction"]
        direction LR
        A[("📄 PDF")] --> B["🐍 Docling"] --> C[("📦 JSON")]
    end

    subgraph build["🏗️ Build Time"]
        direction LR
        D["📘 wordlist.ts"] --> E["📦 Next.js Bundle"]
    end

    subgraph runtime["⚡ Runtime"]
        direction LR
        F["✅ ALUPECLinter"] --> G["🎨 Highlights"]
    end

    extraction --> build --> runtime

    style A fill:#f9f,stroke:#333
    style C fill:#ff9,stroke:#333
    style G fill:#9f9,stroke:#333
```

### Key Points

| Aspect            | Detail                                                             |
| ----------------- | ------------------------------------------------------------------ |
| **Extraction**    | One-time Python script using Docling (IBM Research)                |
| **Storage**       | `alupec-wordlist.json` committed to git (745KB, 3,653 entries)     |
| **Integration**   | TypeScript imports JSON at build time — no Python at runtime       |
| **Linting rules** | Digraph validation (dj, lh, nh, tx), forbidden characters, calques |

### Rebuilding the Dictionary

`alupec-wordlist.json` is a generated build output — never hand-edit it (see [ADR-0032](docs/adr/0032-one-normative-home-per-kriolu-claim.md)). To pick up a change to a curator source:

```bash
cd packages/data-pipeline
uv run python -m src.extract_dictionary build
```

Re-extracting from the source PDF is a separate, deliberate step, needed only when the PDF itself changes. It requires the (gitignored) PDF and rewrites the committed extraction artifact:

```bash
uv run python -m src.extract_dictionary extract
```

### Related Documentation

- [ADR-0006: Word List Validation](docs/adr/0006-word-list-validation.md)
- [Dictionary Extraction Strategy](docs/skrebe/30-research/dictionary-extraction-strategy.md)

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

## Getting Started

For installation and running instructions, see [Quick Start](README.md#quick-start) in the root README.

**TL;DR:**

```bash
pnpm install
pnpm dev:web   # Opens at http://localhost:3001
```

> MVP is single-user and local-first (no accounts). Drafts are stored in the browser (IndexedDB) and exportable as files.

---

## Docs to read first

If you're building the MVP, start here (paths relative to repo root):

- `docs/skrebe/roadmap.md` — current state and what's next
- `docs/skrebe/10-product/backlog.md` — post-MVP backlog (9 themes)
- `docs/skrebe/10-product/priority-framework.md` — what to build first and why
- `docs/papia-asr/20-architecture/technical-strategy.md` — shared platform/architecture notes

---

## How Skrebe relates to Papia ASR

Skrebe can ingest text from multiple sources:

- English documents (translate → edit → export)
- Papia ASR transcripts (clean up transcript → export/share)

Long-term: both can converge into a “Studio” experience, but Skrebe is designed to work independently.

---

## Status

- ✅ Ideation + architecture spine captured in `docs/skrebe/`
- ✅ ALUPEC linter with 3,653-word dictionary
- ✅ Split-view Markdown editor with trust guards
- ⏳ Glossary enforcement and suggestions UI

---

## Contributing (lightweight)

- Keep docs and code **simple and readable**
- Prefer **small PRs** that add one capability end-to-end
- Never break Markdown validity in the editor
- Treat ALUPEC rules and glossary enforcement as first-class

---

## License / data note

Skrebe is intended to be respectful of community language norms and data ownership.
MVP is local-first; syncing or cloud features (if added) should be opt-in and privacy-forward.
