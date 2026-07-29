# Tasks: Trust Guards

**Input**: Design documents from `/specs/001-trust-guards/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, quickstart.md
**Context**: `docs/skrebe/90-archive/phase1-context-prime.md` (ALUPEC rules reference, glossary schema, preservation patterns)

**Tests**: Manual testing for MVP (prototype-first per constitution). No automated tests in this phase.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Shared package**: `packages/text-core/src/`
- **Web app**: `packages/skrebe-web/src/`

---

## Phase 1: Setup (Shared Infrastructure) ✅ COMPLETE

**Purpose**: Extend existing text-core package with annotation and QC types

- [x] T001 Extend Annotation types with severity, rule_id, range in `packages/text-core/src/annotations.ts`
- [x] T002 [P] Create QC module directory structure: `packages/text-core/src/qc/`
- [x] T003 [P] Create ALUPEC module directory structure: `packages/text-core/src/alupec/`
- [x] T004 Create Check and CheckContext types in `packages/text-core/src/qc/types.ts`
- [x] T005 Create ALUPEC Rule types in `packages/text-core/src/alupec/types.ts`
- [x] T006 Add lint decoration CSS classes to `packages/skrebe-web/src/globals.css`

---

## Phase 2: Foundational (Blocking Prerequisites) ✅ COMPLETE

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

- [x] T007 Implement CheckPipeline class in `packages/text-core/src/qc/pipeline.ts`
- [x] T008 [P] Implement ALUPECLinter class in `packages/text-core/src/alupec/linter.ts`
- [x] T009 [P] Create forbidden-chars rules in `packages/text-core/src/alupec/rules/forbidden-chars.ts`
- [x] T010 [P] Create digraph rules in `packages/text-core/src/alupec/rules/digraphs.ts` (ch→tx only per scoping decision)
- [x] T011 [P] Create calque rules in `packages/text-core/src/alupec/rules/calques.ts`
- [x] T011a [P] Create function-word rules in `packages/text-core/src/alupec/rules/function-words.ts` (pra/p', n', k'/co, d' - i→e deferred)
- [x] T012 [P] Implement PreservationCheck (numbers, URLs, emails, dates, IDs) in `packages/text-core/src/qc/preservation.ts`
- [x] T013 Create ALUPEC module exports in `packages/text-core/src/alupec/index.ts`
- [x] T014 Create QC module exports in `packages/text-core/src/qc/index.ts`
- [x] T015 Update text-core main exports in `packages/text-core/src/index.ts`
- [x] T016 Build text-core package: `pnpm build:core`

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - View Inline Quality Highlights (Priority: P1) MVP ✅ COMPLETE

**Goal**: Translators see orthography violations and preservation issues highlighted directly in text with colored underlines

**Independent Test**: Type text with known ALUPEC violations (e.g., "mas" instead of "ma", "chiga" instead of "txiga") and verify colored underlines appear beneath the problematic text. Also verify numbers from source are flagged if missing in target.

### Implementation for User Story 1

- [x] T017 [US1] Create lint-decorations StateField extension in `packages/skrebe-web/src/lib/editor/lint-decorations.ts`
- [x] T018 [US1] Implement useAnnotations hook with debounce in `packages/skrebe-web/src/hooks/useAnnotations.ts`
- [x] T019 [US1] Integrate lintField into editor extensions in `packages/skrebe-web/src/lib/editor/extensions.ts`
- [x] T020 [US1] Wire useAnnotations to target editor in `packages/skrebe-web/src/components/SplitView.tsx`
- [x] T021 [US1] Add "Check my Kriolu" button to editor header in `packages/skrebe-web/src/components/Header.tsx` (wired in editor page)

**Checkpoint**: User Story 1 complete - inline highlights visible for ALUPEC violations and preservation issues

---

## Phase 4: User Story 2 - View Issue Details on Hover (Priority: P2) ✅ COMPLETE

**Goal**: Translators can hover over highlighted text to see rule details, explanation, and suggested fix

**Independent Test**: Hover over any highlighted word and verify tooltip appears with rule name, message, and suggested correction. Verify tooltip auto-dismisses when typing resumes.

### Implementation for User Story 2

- [x] T022 [US2] Create AnnotationTooltip component in `packages/skrebe-web/src/components/AnnotationTooltip.tsx`
- [x] T023 [US2] Add hoverTooltip extension to lint-decorations in `packages/skrebe-web/src/lib/editor/lint-decorations.ts`
- [x] T024 [US2] Add tooltip styles to CSS in `packages/skrebe-web/src/app/globals.css`
- [x] T025 [US2] Implement auto-dismiss tooltip on typing in `packages/skrebe-web/src/lib/editor/lint-decorations.ts`

**Checkpoint**: User Story 2 complete - tooltip shows rule details on hover, auto-dismisses on typing

---

## Phase 5: User Story 3 - Apply One-Click Fix (Priority: P2) ✅ COMPLETE

**Goal**: Translators can fix issues with a single click or keyboard shortcut from the tooltip

**Independent Test**: Click "Apply fix" action in tooltip OR press Cmd/Ctrl+. and verify text is replaced and highlight disappears

### Implementation for User Story 3

- [x] T026 [US3] Add applyFix callback to AnnotationTooltip in `packages/skrebe-web/src/components/AnnotationTooltip.tsx`
- [x] T027 [US3] Implement text replacement via EditorView dispatch in `packages/skrebe-web/src/lib/editor/lint-decorations.ts`
- [x] T028 [US3] Wire fix action through hoverTooltip in `packages/skrebe-web/src/lib/editor/lint-decorations.ts`
- [x] T029 [US3] Add keyboard shortcut (Cmd/Ctrl+.) to apply fix in `packages/skrebe-web/src/lib/editor/lint-decorations.ts`

**Checkpoint**: User Story 3 complete - one-click and keyboard autofix working

---

## Phase 6: User Story 4 - Browse Issues in Sidebar (Priority: P3) ✅ COMPLETE

**Goal**: Translators see all issues in a collapsible sidebar panel for systematic review

**Independent Test**: Open document with multiple violations and verify all issues appear in sidebar list with correct counts. Test F8/Shift+F8 navigation and Cmd/Ctrl+Shift+M panel toggle.

### Implementation for User Story 4

- [x] T030 [P] [US4] Create IssuesBadge component in `packages/skrebe-web/src/components/IssuesBadge.tsx`
- [x] T031 [P] [US4] Create IssueRow component in `packages/skrebe-web/src/components/IssueRow.tsx`
- [x] T032 [US4] Create IssuesPanel component with filters in `packages/skrebe-web/src/components/IssuesPanel.tsx`
- [x] T033 [US4] Add IssuesPanel to editor layout in `packages/skrebe-web/src/app/editor/[id]/page.tsx`
- [x] T034 [US4] Implement click-to-navigate from issue row to editor position in `packages/skrebe-web/src/app/editor/[id]/page.tsx`
- [x] T035 [US4] Add empty state "No issues found" to IssuesPanel in `packages/skrebe-web/src/components/IssuesPanel.tsx`
- [x] T036 [US4] Add keyboard shortcuts (F8/Shift+F8) for next/previous issue in `packages/skrebe-web/src/app/editor/[id]/page.tsx`
- [x] T037 [US4] Add keyboard shortcut (Cmd/Ctrl+Shift+M) to toggle panel in `packages/skrebe-web/src/app/editor/[id]/page.tsx`

**Checkpoint**: User Story 4 complete - sidebar panel shows all issues with filtering and keyboard navigation

---

## Phase 7: User Story 5 - Glossary Term Consistency (Priority: P3)

**Goal**: Translators are alerted when terminology doesn't match glossary requirements

**Independent Test**: Create glossary entry with "must" policy for "hello" → "oi", type alternative translation, verify error appears

### Implementation for User Story 5

- [x] T038 [US5] Implement GlossaryCheck in `packages/text-core/src/qc/glossary.ts`
- [x] T039 [US5] Register glossary check in pipeline in `packages/text-core/src/qc/index.ts`
- [x] T040 [US5] Pass glossary from bundle to CheckContext in `packages/skrebe-web/src/hooks/useAnnotations.ts`

**Checkpoint**: User Story 5 complete - glossary enforcement active

---

## Phase 8: Polish & Cross-Cutting Concerns ✅ COMPLETE

**Purpose**: Improvements that affect multiple user stories

- [x] T041 [P] Add keyboard shortcut (Cmd/Ctrl+Shift+K) for "Check my Kriolu" in `packages/skrebe-web/src/app/editor/[id]/page.tsx`
- [x] T042 [P] Verify all keyboard shortcuts documented in quickstart.md
- [x] T043 [P] Create test fixture file with known violations in `packages/text-core/src/__fixtures__/test-violations.md`
- [x] T044 Run lint check: `pnpm lint` (SKIPPED - ESLint 9.x migration needed for desktop/text-core)
- [x] T045 Build full project: `pnpm build:web`
- [x] T046 Manual verification using quickstart.md test scenarios (verified via Playwright)

**Checkpoint**: Phase 8 complete - Trust Guards feature fully implemented

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3-7)**: All depend on Foundational phase completion
  - US1 must complete before US2, US3 (tooltip/fix depend on highlights)
  - US2 must complete before US3 (fix depends on tooltip)
  - US4 can run in parallel with US2/US3 (independent UI)
  - US5 can run in parallel with US4 (independent checks)
- **Polish (Phase 8)**: Depends on all user stories being complete

### User Story Dependencies

```
Foundational ─┬─► US1 (P1) ─► US2 (P2) ─► US3 (P2)
              │
              └─► US4 (P3) ──────────────────────────► Polish
              │
              └─► US5 (P3) ──────────────────────────►
```

- **User Story 1 (P1)**: Requires Foundational - No dependencies on other stories - MVP
- **User Story 2 (P2)**: Requires US1 (needs highlights to hover over)
- **User Story 3 (P2)**: Requires US2 (needs tooltip to show fix action)
- **User Story 4 (P3)**: Requires Foundational only - Can parallelize with US2/US3
- **User Story 5 (P3)**: Requires Foundational only - Can parallelize with US4

### Parallel Opportunities

**Phase 1 (Setup):**

- T002 and T003 can run in parallel (different directories)

**Phase 2 (Foundational):**

- T008, T009, T010, T011, T011a, T012 can run in parallel (different files)

**Phase 6 (US4):**

- T030 and T031 can run in parallel (different components)

---

## Parallel Example: Foundational Phase

```bash
# Launch ALUPEC rule implementations together:
Task: "Create forbidden-chars rules in packages/text-core/src/alupec/rules/forbidden-chars.ts"
Task: "Create digraph rules in packages/text-core/src/alupec/rules/digraphs.ts"
Task: "Create calque rules in packages/text-core/src/alupec/rules/calques.ts"
Task: "Create function-word rules in packages/text-core/src/alupec/rules/function-words.ts"
Task: "Implement PreservationCheck in packages/text-core/src/qc/preservation.ts"
```

## Parallel Example: User Story 4

```bash
# Launch badge and row components together:
Task: "Create IssuesBadge component in packages/skrebe-web/src/components/IssuesBadge.tsx"
Task: "Create IssueRow component in packages/skrebe-web/src/components/IssueRow.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (6 tasks)
2. Complete Phase 2: Foundational (10 tasks)
3. Complete Phase 3: User Story 1 (5 tasks)
4. **STOP and VALIDATE**: Type ALUPEC violations, verify highlights appear
5. Deploy/demo if ready - core value delivered!

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready (16 tasks)
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!) (+5 tasks = 21 total)
3. Add User Story 2 → Test hover tooltips → Deploy/Demo (+4 tasks = 25 total)
4. Add User Story 3 → Test one-click fix → Deploy/Demo (+4 tasks = 29 total)
5. Add User Story 4 → Test sidebar panel → Deploy/Demo (+8 tasks = 37 total)
6. Add User Story 5 → Test glossary enforcement → Deploy/Demo (+3 tasks = 40 total)
7. Polish → Final release (+5 tasks = 45 total)

### Parallel Team Strategy

With multiple developers after Foundational:

- Developer A: User Story 1 → User Story 2 → User Story 3 (critical path)
- Developer B: User Story 4 (can start immediately after Foundational)
- Developer C: User Story 5 (can start immediately after Foundational)

---

## Keyboard Shortcuts Reference

| Action              | Shortcut           | Task |
| ------------------- | ------------------ | ---- |
| Check my Kriolu     | `Cmd/Ctrl+Shift+K` | T041 |
| Apply Fix           | `Cmd/Ctrl+.`       | T029 |
| Next Issue          | `F8`               | T036 |
| Previous Issue      | `Shift+F8`         | T036 |
| Toggle Issues Panel | `Cmd/Ctrl+Shift+M` | T037 |
| Dismiss Tooltip     | Auto on typing     | T025 |

---

## Task Summary

| Phase                           | Tasks  | Parallel |
| ------------------------------- | ------ | -------- |
| 1. Setup                        | 6      | 2        |
| 2. Foundational                 | 11     | 6        |
| 3. US1 - Inline Highlights (P1) | 5      | 0        |
| 4. US2 - Hover Tooltip (P2)     | 4      | 0        |
| 5. US3 - One-Click Fix (P2)     | 4      | 0        |
| 6. US4 - Issues Sidebar (P3)    | 8      | 2        |
| 7. US5 - Glossary (P3)          | 3      | 0        |
| 8. Polish                       | 6      | 3        |
| **Total**                       | **47** | **13**   |

_Note: Task IDs T001–T046 + T011a = 47 tasks total. T011a was added post-planning for function-word rules._

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story should be independently completable and testable
- No automated tests per constitution (prototype-first)
- Commit after each task or logical group
- Stop at any checkpoint to validate story independently
- Wireframes available in `design-intent/google-stitch/skrebe-trust-guards/` for UI reference
- All keyboard shortcuts follow VS Code conventions for familiarity

---

## Deferred to Phase 1b

The following features require more complex implementation and are deferred to a subsequent phase.

### Scoping Decision (2026-01-11)

**Rationale**: Align with "prototype-first" constitution. Implement high-confidence rules that won't produce false positives. Defer rules that need word lists or context-aware matching. Refine based on real user feedback.

**What we ARE implementing in Phase 2:**

- Forbidden chars: `ç`→`s`, `õ`→`on`, `ã` (warn only)
- Digraphs: `ch`+vowel→`tx` only (e.g., "chiga"→"txiga")
- Calques: `mas`→`ma`, `porque`/`porkê`→`pamodi`, `não`/`nao`→`ka`
- Function words: `pra`/`p'`→`pa`, `n'`→`na`, `k'`/`co`→`ku`, `d'`→`di`

---

### Deferred Digraph Rules (High False Positive Risk)

| Rule                | Pattern          | Why Deferred                                                    | Prerequisite     |
| ------------------- | ---------------- | --------------------------------------------------------------- | ---------------- |
| `ALUPEC_DIGRAPH_DJ` | `j` → `dj`       | Not every `j` should be `dj`; only when representing /dʒ/ sound | ALUPEC word list |
| `ALUPEC_DIGRAPH_LH` | `li`/`ly` → `lh` | Many valid words contain `li` that shouldn't change             | ALUPEC word list |
| `ALUPEC_DIGRAPH_NH` | Various → `nh`   | Needs word context to avoid false positives                     | ALUPEC word list |

**Required**: Process Peace Corps Dictionary to create word list of valid ALUPEC spellings.

---

### Deferred Function Word Rules (Context-Dependent)

| Rule            | Pattern   | Why Deferred                                                   | Prerequisite           |
| --------------- | --------- | -------------------------------------------------------------- | ---------------------- |
| `ALUPEC_FUNC_I` | `i` → `e` | Only valid for "and" conjunction; `i` appears in many contexts | Context-aware matching |

**Required**: Develop heuristics to detect conjunction usage vs. other word occurrences.

---

### Deferred TMA Marker Consistency

| Rule                      | Description                 | Why Deferred                                   | Prerequisite         |
| ------------------------- | --------------------------- | ---------------------------------------------- | -------------------- |
| `ALUPEC_TMA_INCONSISTENT` | Flag mixing `ta`/`sta`/`sa` | Requires tracking usage across entire document | Document-level state |

**Required**: Document-scope analysis, not single-pattern matching.
**Reference**: `phase1-context-prime.md` Section 2.4

---

### Deferred Advanced Negation

| Rule                 | Description               | Why Deferred                | Prerequisite             |
| -------------------- | ------------------------- | --------------------------- | ------------------------ |
| `ALUPEC_NEGATION_KA` | Validate `ka` before verb | Requires syntactic analysis | Part-of-speech awareness |

**Required**: Verb list or basic POS tagging.
**Reference**: `phase1-context-prime.md` Section 2.5

---

### Phase 1b Implementation Checklist

When ready to implement deferred rules:

1. [ ] Process Peace Corps Dictionary → `data/alupec-wordlist.json`
2. [ ] Create word-based digraph rules using word list lookup
3. [ ] Develop `i`→`e` heuristics (preceding punctuation, sentence start)
4. [ ] Implement document-level TMA tracking
5. [ ] Build basic verb detection for negation validation
