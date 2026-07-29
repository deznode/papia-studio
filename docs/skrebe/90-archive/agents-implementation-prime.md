# Implementation Prime — Generate `packages/skrebe-agents/` (Python, uv-managed) with Stubs + CLI

You are a **senior Python engineer**. Your task is to generate the initial code scaffolding for a new package inside a monorepo:

**Target path:** `packages/skrebe-agents/`
**Package manager:** `uv` (pyproject.toml)
**Language:** Python 3.11+ (use whatever the repo's python baseline is; default to 3.11 if unknown)

This package will run **agent-orchestrated translation jobs** for Skrebe:
**ingest → segment → translate → lint → repair → QA → export**

It must produce a `.papia.json` **Document Bundle** and final Markdown.

---

## Repo context you must assume

Monorepo: `papia-asr`

Relevant existing packages:

- `packages/skrebe-web/` — Next.js UI (single-user local-first)
- `packages/text-core/` — TS types for bundle/annotations/glossary (source of truth today)

Python packages already exist and are uv-managed:

- `packages/inference/`, `packages/training/`, `packages/data-pipeline/`

You must mirror their style (pyproject-based packaging).

---

## Hard requirements

1. Create **exact files and content** for:
   - `packages/skrebe-agents/pyproject.toml`
   - `packages/skrebe-agents/README.md`
   - `packages/skrebe-agents/src/skrebe_agents/__init__.py`
   - `packages/skrebe-agents/src/skrebe_agents/cli.py`
   - `packages/skrebe-agents/src/skrebe_agents/schema/bundle.schema.json`
   - `packages/skrebe-agents/src/skrebe_agents/types.py`
   - `packages/skrebe-agents/src/skrebe_agents/tools/*.py`
   - `packages/skrebe-agents/src/skrebe_agents/workflows/translate_job.py`
   - `packages/skrebe-agents/src/skrebe_agents/io/*.py`
   - `packages/skrebe-agents/src/skrebe_agents/logging.py`
   - `packages/skrebe-agents/src/skrebe_agents/validators.py`

2. Provide a working CLI command:
   - `skrebe-agents translate --input <path_or_url> --out <dir> [--glossary <path>]`
   - It must create:
     - `out/bundle.papia.json`
     - `out/output.md`
     - `out/run.log`
     - step snapshots under `out/runs/<run_id>/`

3. The system must be **pipeline-first**:
   - "Agents" orchestrate explicit tool calls.
   - No freeform rewriting outside tools.

4. Safety constraints:
   - Preserve numbers, URLs, emails, handles, IDs (basic checks)
   - Do not break Markdown structure (initially: conservative rule-based edits only)

5. Interop strategy:
   - Include a **JSON Schema** for the bundle (`bundle.schema.json`) and validate output.
   - Add `bundle_version` field and validation logic.
   - Keep schema versioned for future compatibility.

---

## MVP assumptions (make these defaults)

- Single-user local run (CLI)
- Translation uses a placeholder `translate_llm()` that returns mock output unless env vars exist.
- LLM provider can be swapped later; provide a clean interface.

Environment variables (optional):

- `SKREBE_LLM_PROVIDER` (e.g., "openai", "anthropic", "gemini")
- `SKREBE_LLM_MODEL`
- `SKREBE_API_KEY`
  If not set, the CLI should still run with deterministic placeholder behavior.

---

## Required module responsibilities

### `types.py`

Define minimal typed structures:

- `DocumentBundle`, `Annotation`, `Segment`, `GlossaryEntry`, `ReviewEvent`
  Use `TypedDict` or `pydantic` (choose one, but keep dependencies minimal).
  If using pydantic, include it in pyproject deps.

### `schema/bundle.schema.json`

Define JSON schema matching your `types.py` and including:

- meta.id, meta.title, source, target, segments, annotations, versions, glossary, review_log
- bundle_version

### `validators.py`

Functions:

- `validate_bundle(bundle: dict) -> None` (raises with clear message)
- `check_preservation(source: str, target: str) -> list[Annotation]` (numbers, urls, emails)

### `tools/`

Provide these tool modules (stubs acceptable but must be callable):

- `ingest.py`: `ingest_input(input: str) -> dict`
- `segment.py`: `segment_bundle(bundle: dict) -> dict`
- `translate.py`: `translate_bundle(bundle: dict, constraints: dict) -> dict`
- `checks.py`: `run_checks(bundle: dict, constraints: dict) -> list[dict]`
- `repair.py`: `repair_bundle(bundle: dict, annotations: list[dict], constraints: dict) -> dict`
- `qa.py`: `qa_report(bundle: dict, annotations: list[dict]) -> dict`
- `export.py`: `export_outputs(bundle: dict, out_dir: str) -> dict`

### `workflows/translate_job.py`

- Orchestrate the end-to-end flow
- Save artifacts per step
- Implement retry loop for repair (max 2 iterations)
- Set `needs_review` flag in final report if errors remain

### `io/`

- `fs.py`: load/save json, write markdown, create run dirs
- `url.py`: fetch URL content (simple requests-based; if you add requests dependency, include it)

### `logging.py`

- structured log writer (append JSON lines or readable text)
- always write `run.log`

### `cli.py`

- argparse-based CLI with `translate` command
- run_id generation
- prints where outputs were written

---

## Output format

Return:

1. A directory tree for `packages/skrebe-agents/`
2. Then each file with its full contents, fenced in code blocks, labeled by path.

Do not omit any required files.
Do not include placeholders like "TODO: implement later" without also providing a working stub implementation.

Begin now.
