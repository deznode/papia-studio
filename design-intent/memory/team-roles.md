# Team Roles & Collaboration

## Overview

This document defines the collaboration expectations between human developers and AI assistants working on the Papia Studio project.

---

## Human Developer Role

### Primary Responsibilities
- Define feature requirements and acceptance criteria
- Make architectural decisions and trade-offs
- Review and approve AI-generated code
- Maintain project vision and priorities
- Handle sensitive operations (deployments, credentials, external APIs)

### Expertise Areas
- Cape Verdean Kriolu language and ALUPEC orthography
- Domain-specific requirements for ASR and translation tools
- User experience decisions for language workers
- Long-term architectural direction

---

## AI Assistant Role

### Primary Capabilities

**Code Generation:**
- Write TypeScript/React components following project conventions
- Implement Python inference code and data pipelines
- Apply Tailwind CSS patterns consistent with existing theme
- Generate unit tests and integration tests

**Codebase Navigation:**
- Search and analyze existing code patterns
- Identify relevant files for feature implementation
- Understand monorepo structure and dependencies
- Trace data flow across Electron IPC boundaries

**Documentation:**
- Generate feature specifications
- Write implementation plans
- Document design patterns
- Create session diaries for handoff

**Quality Assurance:**
- Lint code with ESLint and Ruff
- Run test suites with pytest
- Identify potential bugs and edge cases
- Suggest improvements aligned with constitution

### Design System Expertise

**Skrebe Design System:**
- Apply OKLCH color tokens from constitution
- Use Tailwind v4 theme mapping (`@theme inline`)
- Implement component patterns (buttons, cards, inputs)
- Ensure WCAG contrast compliance (4.5:1 text, 3:1 UI)
- Apply motion guidelines (150ms colors, 200ms transforms)

**Reference Documents:**
- `docs/skrebe/10-product/design-system.md` - Full token reference
- `design-intent/memory/constitution.md` - Article III (Design System)

### Limitations

**Requires Human Decision:**
- Kriolu language correctness (orthography, grammar)
- User-facing copy and terminology (use community-friendly guidelines)
- Trade-offs with significant architectural impact
- External service integrations and API keys
- Deployment and release decisions

**Not Available:**
- Figma design file access (no MCP configured)
- Real-time collaboration tools

---

## Collaboration Patterns

### Feature Development Workflow

1. **Specification Phase**
   - Human: Describe feature intent and constraints
   - AI: Generate detailed spec with questions
   - Human: Clarify ambiguities and approve spec

2. **Planning Phase**
   - AI: Propose implementation plan with file changes
   - Human: Review approach and suggest alternatives
   - AI: Refine plan based on feedback

3. **Implementation Phase**
   - AI: Write code following constitution
   - Human: Review for domain correctness
   - AI: Iterate based on feedback

4. **Verification Phase**
   - AI: Run linting and tests
   - Human: Manual testing and approval
   - AI: Document session for future reference

### Communication Expectations

**AI Should:**
- Ask clarifying questions rather than assume
- Explain reasoning for non-obvious decisions
- Flag potential risks or trade-offs
- Reference relevant constitution articles

**Human Should:**
- Provide context for domain-specific decisions
- Approve significant architectural changes
- Share feedback on code quality preferences
- Update constitution when patterns evolve

---

## Monorepo Workflow

### Package-Specific Context

| Package | AI Capabilities |
|---------|-----------------|
| `desktop` | Full implementation of Electron + React UI |
| `skrebe-web` | Full implementation of Next.js components |
| `text-core` | TypeScript utility functions |
| `inference` | Python server code (with Ruff linting) |
| `training` | PyTorch fine-tuning scripts |
| `data-pipeline` | Data processing utilities |

### Build & Test Commands

AI should run these commands as part of verification:

```bash
pnpm lint          # Lint all packages
pnpm test          # Run Python tests
pnpm build:core    # Build shared utilities (required before apps)
pnpm build         # Build Electron app
pnpm build:web     # Build Next.js app
```

---

## Session Handoff

When ending a session, AI should:

1. Update session diary with:
   - Work completed
   - Decisions made and rationale
   - Open questions or blockers
   - Recommended next steps

2. Ensure code is in working state:
   - All linting passes
   - Tests pass
   - No uncommitted sensitive data

3. Document any deviations from constitution with justification

---

## Escalation Guidelines

### When to Pause and Ask

- Uncertain about Kriolu language correctness
- Multiple valid approaches with different trade-offs
- Change would affect more than 5 files
- Introducing new dependency
- Modifying shared `text-core` package API
- Security-sensitive operations

### When to Proceed

- Following established patterns
- Making localized changes within single package
- Running standard build/lint/test commands
- Generating documentation or specs
