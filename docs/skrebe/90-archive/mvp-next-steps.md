# Skrebe MVP Next Steps

Actionable checklist for building the Skrebe MVP. Complete in order.

## Phase 0: Bundle + Editor (2-4 days) ✅ COMPLETE

- [x] Create `packages/skrebe-web` Next.js scaffold
- [x] Define `DocumentBundle` TypeScript schema in `packages/text-core`
- [x] Implement Dexie IndexedDB wrapper with CRUD operations
- [x] Wire CodeMirror 6 editor to `bundle.target` with autosave
- [x] Build split-view layout (source | target)
- [x] Add export/import for `.papia.json` files

## Phase 1: Trust Guards (1-2 weeks) ✅ COMPLETE

### Phase 1a-b: Core Quality Checks — PR #3, #4

- [x] Implement ALUPEC linter (basic orthography checks)
- [x] Add glossary enforcement (term consistency) — GlossaryCheck in qc/glossary.ts
- [x] Build basic preservation checks (numbers, links, formatting) — PreservationCheck in qc/preservation.ts
- [x] Add digraph rules (DJ, LH, NH) with dictionary (3,653 entries)
- [x] Add conjunction rule (i → e)

### Phase 1c: Advanced Grammar Rules — PR #6

- [x] Implement TMA marker consistency (`ALUPEC_TMA_INCONSISTENT`)
- [x] Implement ka negation validation (`ALUPEC_NEGATION_KA`, `ALUPEC_NEGATION_NPI`)

### Phase 1d: Version History UI — commit 2fa521a

- [x] Add version history panel with inline diff viewer
- [x] Snapshot creation on explicit save (Cmd+S)
- [x] Version naming and restoration

### Phase 1e: UX & Settings Sprint — PRs #8–#12

- [x] MVP enhancement sprint: sidebar navigation, document management — PR #8
- [x] Safe autofix + user dictionary for ALUPEC linter — PR #9
- [x] Sidebar collapse toggle — PR #10
- [x] Theme toggle (light/dark mode) — PR #11
- [x] Settings page (autosave interval, check toggles, model config) — PR #12

## Phase 2: Intelligence (2-4 weeks) ✅ COMPLETE

- [x] Add "Translate" button (English → Kriolu draft via Vercel AI SDK + Google Gemini, enhanced prompts with ALUPEC rules and few-shot examples) — PR #13
- [x] Add annotation display (inline highlights + issues panel with navigation) — PR #13
- [x] Implement suggestions interface (static + LLM candidates, accept/reject logging, Apply fix ReviewEvent logging) — Spec 010, PR #14, feat/017
- [x] Build review log (chronological timeline of all review events with filtering) — Spec 011, PR #15
- [x] Add segment-level approvals (per-paragraph draft/edited/approved workflow) — Spec 011, PR #15
- [x] Add multi-provider AI support (Google Gemini, Anthropic Claude, OpenAI GPT) with BYOK key management — Spec 016, PR #25
- [x] Add rate limiting with auth-aware reset time tracking — PR #24

## Phase 3: Polish + Deploy ✅ COMPLETE

> Segment approvals (originally Phase 3) were completed in Phase 2. Phase 3 pivots to hardening and deployment.

### Phase 3a: UX Polish — Spec 012, PRs #17–#18

- [x] Replace `alert()` calls with toast/notification UI (sonner)
- [x] Improve empty states (no documents, no source text)
- [x] Ensure loading states for translate, save, and import
- [x] Visual consistency pass with design system tokens
- [x] Add meta tags (title, description, OG tags)
- [x] Add favicon / app icon
- [x] Basic mobile responsiveness check (MobileNotice component)

### Phase 3b: Deploy to Fly.io — Spec 013, PRs #19

- [x] Create Dockerfile with standalone Next.js output
- [x] Configure `fly.toml` for Fly.io deployment
- [x] Set `GOOGLE_GENERATIVE_AI_API_KEY` secret via `fly secrets set`
- [x] Verify production build (`pnpm build:web`)
- [x] Add `/api/health` endpoint for health checks
- [x] Deploy via `fly deploy` (deployment script in `scripts/deploy-skrebe.sh`)

---

## Quick Reference

| Task          | Package      | Key File                    |
| ------------- | ------------ | --------------------------- |
| Bundle schema | `text-core`  | `src/bundle/types.ts`       |
| IndexedDB     | `skrebe-web` | `src/lib/storage/db.ts`     |
| Editor        | `skrebe-web` | `src/components/Editor.tsx` |
| ALUPEC lint   | `text-core`  | `src/alupec/` _(Phase 1)_   |

## Related Documents

- [phase0.md](./phase0.md) — Detailed Phase 0 spec
- [requirements.md](./requirements.md) — Non-negotiable constraints
- [project-structure.md](../20-architecture/project-structure.md) — Where to put code
