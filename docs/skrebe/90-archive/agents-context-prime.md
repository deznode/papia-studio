# Context Prime — Skrebe Python Agents (Orchestrated Translation Jobs)

You are a **principal engineer** designing a **Python-based agent orchestrator** for Skrebe inside an existing monorepo.

## 1) Repo context (source of truth)

Monorepo: `papia-asr`

### Existing packages (today)

- `packages/skrebe-web/` — Next.js UI (single-user, local-first MVP)
- `packages/text-core/` — shared TypeScript types (Document Bundle, annotations, glossary)
- `packages/desktop/` — Electron UI for Papia ASR
- `packages/inference/`, `packages/training/`, `packages/data-pipeline/` — Python packages (uv-managed)

### Docs layout (today)

- `docs/papia-asr/**` — ASR-only docs
- `docs/skrebe/**` — Skrebe-only docs, including:
  - `00-mvp/` requirements + execution plan
  - `20-architecture/` tech stack + integration strategy

## 2) Goal

Add a **Python agent layer** that can take a user instruction like:

> "I have a tutorial/article. Translate it to Cabo Verde Kriolu (ALUPEC) and deliver a polished Markdown doc."

The agent system must orchestrate a full workflow:
**ingest → segment → translate → lint → repair → QA → export**
and output a **Document Bundle** (`.papia.json`) plus final Markdown.

Dialiect: **Brava preferred, not constrained**
Orthography: **ALUPEC required**

## 3) Where this project lives (required)

Create a new uv-managed Python package:

- `packages/skrebe-agents/`

It should NOT be part of pnpm. It should be managed like your other Python packages.

## 4) Non-negotiables

- Must not break Markdown formatting.
- Must preserve links, numbers, names, IDs, and formatting.
- Must enforce ALUPEC consistency and glossary policies.
- Must be traceable and debuggable (step logs + artifacts).
- Must integrate with Skrebe's existing "spine":
  - Document Bundle
  - Checks → annotations
  - Suggestions contract (optional)
  - Review log (events)

## 5) Document Bundle contract (interoperability requirement)

Skrebe-web already uses a TS bundle type in `packages/text-core`.
The Python agents must produce/consume the same bundle shape.

Instruction:

- Define a **bundle schema file** that is language-neutral (JSON Schema recommended).
- Python agents validate bundles against the schema before exporting.
- Bundles are stored and exchanged as `.papia.json`.

## 6) Agent architecture style

Use "pipeline-first, agents-as-control-plane":

- implement deterministic tools (pure functions/services)
- agents orchestrate the tools
- keep agent behavior constrained and auditable

Do NOT build a clever chatty agent that modifies text ad hoc.
All edits should go through explicit tools and produce diffs.

## 7) Required toolchain in the agent service (conceptual)

Tools (functions or services) the orchestrator can call:

1. `ingest(input) -> bundle`
2. `segment(bundle) -> bundle`
3. `translate(bundle, constraints) -> bundle`
4. `run_checks(bundle) -> annotations[]`
5. `repair(bundle, annotations) -> bundle`
6. `qa(bundle) -> report`
7. `export(bundle, format) -> files`

Constraints include:

- ALUPEC house-style rules
- glossary entries (must/avoid/should)
- "do not change markdown structure" policy

## 8) Human-in-the-loop escalation rules

Define when the agent must stop and require manual review in Skrebe-web:

- too many `error` severity findings
- unresolved glossary "must" misses
- significant preservation failures
- repeated repair loops without improvement

Output must include a clear "needs_review" flag and reasons.

## 9) Implementation requirements

You must output (in order):

### A) `packages/skrebe-agents/` scaffolding plan

- folder layout
- `pyproject.toml` essentials (uv style)
- entry points (CLI and/or server)
- how it reads/writes bundles

### B) Agent workflow spec

- step-by-step flow
- what each step reads/writes
- artifacts saved per step (bundle snapshots, QA reports)

### C) Tool contracts (Python signatures)

Provide function signatures and JSON shapes for inputs/outputs.

### D) Bundle schema strategy

- where to store JSON Schema
- how TS and Python stay in sync
- versioning strategy (`bundle_version`)

### E) Integration with Skrebe-web

- how Skrebe-web triggers the agent job (for MVP: local file-based or HTTP)
- how Skrebe-web opens the resulting bundle for review/edit
- how review edits feed back into agent improvements later

### F) Roadmap (2 phases)

- Phase 1: "agent runner v0" (single document, CLI, deterministic steps)
- Phase 2: "job system" (queues, retries, multiple docs, richer tracing)

### G) Risks + mitigations (at least 8)

Cover markdown corruption, meaning drift, cost/latency, eval gaps, dialect variance, schema drift, and privacy.

## 10) Output style requirements

- Be concrete and implementable.
- Use checklists and explicit file paths.
- Assume single-user local-first MVP.
- Assume we will keep namespace consistent with the repo.

Begin now.
