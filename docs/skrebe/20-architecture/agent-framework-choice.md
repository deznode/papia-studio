# Agent Framework Choice: Google ADK (Python)

## Decision

Use **Google Agent Development Kit (ADK)** as the orchestrator framework for `packages/skrebe-agents/`.

## Why ADK

- **Full Python SDK** — ADK has a complete Python SDK, keeping the agent layer in Python alongside existing packages (`inference/`, `training/`, `data-pipeline/`)
- **Model-agnostic** — Optimized for Gemini but supports other providers; we can swap LLMs as needed
- **Workflow agents** — Built-in `SequentialAgent` maps directly to our translation pipeline
- **Multi-agent patterns** — Well-documented patterns for state passing between sub-agents

## Pipeline-First Constraint

ADK is the orchestrator, but we keep the workflow **pipeline-first**:

- Build deterministic tools (`ingest`, `segment`, `translate`, `checks`, `repair`, `qa`, `export`) as normal Python functions
- Wrap them in ADK agents (or ADK tool calls)
- Run them in a `SequentialAgent` pipeline with explicit step order

This gives us:

- Explicit step order + shared state (the bundle)
- Better debugging with ADK's developer workflow
- Easy upgrade path to human-in-the-loop patterns

**Critical constraint:** No freeform rewriting outside tools. All edits go through explicit tools and produce diffs.

## ADK-Specific Patterns

### Project structure

```
packages/skrebe-agents/
  src/skrebe_agents/
    tools/           # Deterministic tool functions
    workflows/       # Pipeline orchestration
    adk/             # ADK-specific layer
      pipeline.py    # SequentialAgent + sub-agents
      agents.py      # Thin agent wrappers
```

### Pipeline shape (conceptual)

| Agent            | Reads                                     | Writes                               |
| ---------------- | ----------------------------------------- | ------------------------------------ |
| `IngestAgent`    | input path/URL                            | `state["bundle"]`                    |
| `TranslateAgent` | `state["bundle"]`                         | `state["bundle"]` (translated)       |
| `ChecksAgent`    | `state["bundle"]`                         | `state["annotations"]`               |
| `RepairAgent`    | `state["bundle"]`, `state["annotations"]` | `state["bundle"]` (max 2 iterations) |
| `QAAgent`        | `state["bundle"]`, `state["annotations"]` | `state["qa_report"]`                 |
| `ExportAgent`    | `state["bundle"]`                         | files + paths                        |

ADK supports this state-passing pattern in its multi-agent examples.

## When NOT to use ADK

For the simplest V0, we could run the pipeline as a normal Python script first and add ADK after. But since we already want agents and ADK supports Python well, starting with ADK is reasonable **as long as we stay pipeline-first**.

## References

- [ADK Python Docs](https://google.github.io/adk-docs/get-started/python/)
- [Sequential Agents](https://google.github.io/adk-docs/agents/workflow-agents/sequential-agents/)
- [Multi-Agent Patterns](https://google.github.io/adk-docs/agents/multi-agents/)
- [Developer's Guide to Multi-Agent Patterns](https://developers.googleblog.com/developers-guide-to-multi-agent-patterns-in-adk/)
