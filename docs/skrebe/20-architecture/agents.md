# Skrebe Python Agents

Agent orchestrator for automated translation jobs: English → Cabo Verde Kriolu (ALUPEC).

## Location

- Package: `packages/skrebe-agents/` (uv-managed Python)
- Not part of pnpm workspace
- Mirrors style of existing Python packages (`inference/`, `training/`, `data-pipeline/`)

## Workflow Pipeline

```
ingest → segment → translate → checks → repair → QA → export
```

### Tool Contracts

| Tool      | Signature                                                           | Input             | Output               |
| --------- | ------------------------------------------------------------------- | ----------------- | -------------------- |
| ingest    | `ingest_input(input: str)`                                          | path or URL       | bundle               |
| segment   | `segment_bundle(bundle: dict)`                                      | bundle            | bundle with segments |
| translate | `translate_bundle(bundle: dict, constraints: dict)`                 | bundle + rules    | translated bundle    |
| checks    | `run_checks(bundle: dict, constraints: dict)`                       | bundle            | annotations[]        |
| repair    | `repair_bundle(bundle: dict, annotations: list, constraints: dict)` | bundle + findings | fixed bundle         |
| qa        | `qa_report(bundle: dict, annotations: list)`                        | bundle            | report               |
| export    | `export_outputs(bundle: dict, out_dir: str)`                        | bundle            | files dict           |

## Document Bundle Interoperability

- **Schema location:** `packages/skrebe-agents/src/skrebe_agents/schema/bundle.schema.json`
- **TS types:** `packages/text-core/` (source of truth)
- **Exchange format:** `.papia.json`
- **Versioning:** `bundle_version` field in schema

The Python agents must produce/consume the same bundle shape as Skrebe-web.

### Bundle structure (minimal)

```json
{
  "bundle_version": "1.0",
  "meta": { "id": "...", "title": "..." },
  "source": { "lang": "en", "content": "..." },
  "target": { "lang": "gcv", "content": "..." },
  "segments": [],
  "annotations": [],
  "glossary": [],
  "review_log": []
}
```

## Constraints

| Type        | Requirement                         |
| ----------- | ----------------------------------- |
| Orthography | ALUPEC required                     |
| Dialect     | Brava preferred (not constrained)   |
| Preserve    | Numbers, URLs, emails, handles, IDs |
| Structure   | Do not break Markdown formatting    |
| Glossary    | must/avoid/should term policies     |

## Human-in-the-Loop Gates

`needs_review` flag is set when:

- Too many `error` severity findings
- Unresolved glossary "must" misses
- Preservation failures detected
- Repair loops without improvement (max 2 iterations)

Output includes clear reasons array when review is required.

## Execution Modes

### Phase 1 (MVP): CLI

```bash
skrebe-agents translate --input <path_or_url> --out <dir> [--glossary <path>]
```

Outputs:

- `out/bundle.papia.json`
- `out/output.md`
- `out/run.log`
- `out/runs/<run_id>/` (step snapshots)

### Phase 2: Job System

- Queue-based processing
- Retries with backoff
- Multiple document batches
- Richer tracing

## Observability

- **run_id:** UUID per execution
- **Step artifacts:** `out/runs/<run_id>/step-{N}-{name}.json`
- **Logs:** `out/run.log` (JSON lines or text)
- **QA report:** Final quality report with pass/fail + reasons

## Integration with Skrebe-web

### MVP (file-based)

1. User triggers job from web UI
2. Web spawns CLI process with input file
3. Web watches for output bundle
4. User opens bundle in editor for review

### Later (HTTP API)

- FastAPI endpoint for job submission
- WebSocket or polling for status
- Bundle returned via response or file path

## LLM Configuration

Environment variables (optional):

- `SKREBE_LLM_PROVIDER` — "openai", "anthropic", "gemini"
- `SKREBE_LLM_MODEL` — model identifier
- `SKREBE_API_KEY` — provider API key

Without these, CLI runs with deterministic placeholder output.

## Risks and Mitigations

| Risk                | Mitigation                                                   |
| ------------------- | ------------------------------------------------------------ |
| Markdown corruption | Conservative rule-based edits; structure preservation checks |
| Meaning drift       | Segment-level translation; back-translation spot checks      |
| Cost/latency        | Caching; batch similar segments; model selection             |
| Eval gaps           | Build regression test set; human review sampling             |
| Dialect variance    | Brava-leaning but flexible; glossary-based enforcement       |
| Schema drift        | JSON Schema validation; version field; sync protocol with TS |
| Privacy             | Local-first default; no data sent without explicit config    |
| Glossary coverage   | Iterative expansion; "must" vs "should" distinction          |

## Related Docs

- [Framework Choice (ADK)](./agent-framework-choice.md)
- [Context Prime (archived prompt)](../90-archive/agents-context-prime.md)
- [Implementation Prime (archived prompt)](../90-archive/agents-implementation-prime.md)
- [Tech Stack](./tech-stack.md)
- [Integration Strategy](./integration-strategy.md)
