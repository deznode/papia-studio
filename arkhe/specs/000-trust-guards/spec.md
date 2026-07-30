# Feature Specification: Trust Guards

**Feature Branch**: `001-trust-guards`
**Created**: 2026-01-10
**Status**: Complete
**Input**: Quality enforcement for Skrebe translation editor through lint-driven highlights and annotations

## Clarifications

### Session 2026-01-10

- Q: Should the issues panel be visible, collapsed, or hidden by default? → A: Collapsed by default (user expands when needed)
- Q: Should annotations persist to the document bundle or be regenerated on load? → A: Ephemeral (regenerate all annotations when document opens)

## User Scenarios & Testing _(mandatory)_

### User Story 1 - View Inline Quality Highlights (Priority: P1)

As a translator working in the Skrebe editor, I need to see orthography violations and preservation issues highlighted directly in my text so I can immediately identify problems without leaving my editing context.

**Why this priority**: This is the core value proposition - visual feedback enables translators to catch errors in real-time. Without inline highlights, users cannot see where problems exist.

**Independent Test**: Can be fully tested by typing text with known ALUPEC violations (e.g., "mas" instead of "ma") and verifying colored underlines appear beneath the problematic text.

**Acceptance Scenarios**:

1. **Given** I am editing Kriolu text in the target pane, **When** I type a word that violates ALUPEC orthography rules (e.g., using "ch" instead of "tx"), **Then** the word is underlined with a red wavy line
2. **Given** I am editing Kriolu text, **When** I type a word that triggers a warning (e.g., "mas" when "ma" is preferred), **Then** the word is underlined with an amber wavy line
3. **Given** I have source text containing numbers, **When** those numbers are missing from my target text, **Then** the missing location is marked with an info indicator
4. **Given** highlighted text exists, **When** I correct the text to a valid form, **Then** the highlight disappears immediately

---

### User Story 2 - View Issue Details on Hover (Priority: P2)

As a translator, I need to hover over a highlighted word to understand what rule was violated and see suggested corrections so I can make informed fixes.

**Why this priority**: Highlights alone show where problems are, but translators need context to understand why something is wrong and how to fix it.

**Independent Test**: Can be tested by hovering over any highlighted word and verifying the tooltip appears with rule name, message, and suggested fix.

**Acceptance Scenarios**:

1. **Given** a word is highlighted as an error, **When** I hover my cursor over it, **Then** a tooltip appears showing the rule type, explanation message, and suggested correction
2. **Given** a tooltip is displayed, **When** I move my cursor away from the highlighted word, **Then** the tooltip disappears
3. **Given** a tooltip shows a suggested fix, **When** I press Escape, **Then** the tooltip closes without applying changes

---

### User Story 3 - Apply One-Click Fix (Priority: P2)

As a translator, I need to apply suggested corrections with a single click so I can fix issues quickly without manual retyping.

**Why this priority**: Fast correction reduces friction and encourages translators to address all issues rather than skipping minor ones.

**Independent Test**: Can be tested by clicking the "Apply fix" action in a tooltip and verifying the text is replaced and the highlight disappears.

**Acceptance Scenarios**:

1. **Given** a tooltip displays a suggested fix, **When** I click the "Apply fix" action, **Then** the highlighted text is replaced with the suggested correction
2. **Given** I apply a fix, **When** the text is replaced, **Then** the highlight immediately clears
3. **Given** a rule has no autofix available, **When** I view its tooltip, **Then** no "Apply fix" action is shown

---

### User Story 4 - Browse Issues in Sidebar (Priority: P3)

As a translator reviewing a document, I need to see all issues listed in a sidebar panel so I can understand the overall quality status and systematically work through problems.

**Why this priority**: While inline highlights help during active editing, a consolidated list helps during review phases and for documents with many issues.

**Independent Test**: Can be tested by opening a document with multiple violations and verifying all issues appear in the sidebar list with correct counts.

**Acceptance Scenarios**:

1. **Given** my document has quality issues, **When** I view the issues panel, **Then** I see a list of all issues with their severity icons and messages
2. **Given** the issues panel is visible, **When** I click an issue row, **Then** the editor scrolls to and highlights that location
3. **Given** multiple issue types exist, **When** I click a filter tab (Errors/Warnings/Info), **Then** only issues of that type are shown
4. **Given** my document has no issues, **When** I view the issues panel, **Then** I see a "No issues found" success state

---

### User Story 5 - Glossary Term Consistency (Priority: P3)

As a translator using a project glossary, I need to be alerted when my terminology doesn't match glossary requirements so translations stay consistent across the project.

**Why this priority**: Terminology consistency is important for professional translations but depends on having a glossary defined, making it secondary to core linting.

**Independent Test**: Can be tested by creating a glossary entry with a "must" policy and typing an alternative translation, then verifying an error appears.

**Acceptance Scenarios**:

1. **Given** a glossary entry has policy "must" for translating "hello" as "oi", **When** I translate "hello" as something else, **Then** an error highlight appears
2. **Given** a glossary entry has policy "should" for preferring "ma" over "mas", **When** I use "mas", **Then** a warning highlight appears suggesting "ma"
3. **Given** a glossary entry has policy "avoid" for a forbidden term, **When** I type that term, **Then** an error appears suggesting alternatives

---

### Edge Cases

- What happens when the same text span triggers multiple rules? Display the highest severity; combine messages in tooltip
- How does the system handle very long documents? Checks run incrementally and never block the editor
- What happens when a user types faster than checks can run? Debounce checks; never block input
- How are overlapping glossary entries handled? Longer/more specific matches take precedence
- What if the user's cursor is inside a highlighted word while they're still typing? Don't show tooltip during active typing

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: System MUST highlight ALUPEC orthography violations inline in the target editor pane
- **FR-002**: System MUST distinguish three severity levels visually: error (red wavy underline), warning (amber wavy underline), info (blue dotted underline)
- **FR-003**: System MUST display a tooltip on hover showing rule type, message, and suggested fix when available
- **FR-004**: System MUST apply autofix corrections when user clicks "Apply fix" in tooltip
- **FR-005**: System MUST verify that numbers, URLs, and email addresses from source text are preserved in target text
- **FR-006**: System MUST enforce glossary policies (must/should/avoid) when a glossary is active
- **FR-007**: System MUST display an issues panel listing all annotations with severity and message; panel is collapsed by default and user-expandable
- **FR-008**: System MUST navigate to issue location when user clicks an issue row in the panel
- **FR-009**: System MUST filter issues by severity type (errors, warnings, info, all)
- **FR-010**: System MUST run all checks locally without network requests
- **FR-011**: System MUST NOT block or delay user typing while checks are running
- **FR-012**: System MUST clear highlights immediately when the underlying text becomes valid

### Key Entities

- **Annotation**: A quality issue identified in the document (type, severity, range, message, rule ID, suggested fix); ephemeral—regenerated on document load, not persisted
- **Rule**: A validation rule that checks text against ALUPEC standards or glossary policies
- **Glossary Entry**: A source term with target translations and enforcement policy (must/should/avoid)
- **Check Result**: Output from running a check, containing zero or more annotations

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Translators can identify ALUPEC violations within 1 second of typing (visual feedback appears promptly)
- **SC-002**: Editor input latency remains under 100ms with quality checks active
- **SC-003**: 90% of common orthography errors are caught by the initial rule set
- **SC-004**: Translators can fix a highlighted issue in under 3 seconds using one-click autofix
- **SC-005**: All quality checks function without network connectivity
- **SC-006**: Issues panel correctly displays all document violations with accurate severity classification

## Scope

### In Scope

- Inline text highlighting with three severity levels
- Hover tooltips with issue details and suggestions
- One-click autofix for rules that support it
- Issues sidebar panel with filtering and click-to-navigate
- ALUPEC orthography rules (forbidden characters, digraph consistency, common calques)
- Glossary enforcement with must/should/avoid policies
- Preservation checks for numbers, URLs, emails, and handles

### Out of Scope

- Machine learning or AI-based suggestions
- Translation memory integration
- Multi-user collaboration features
- Custom rule authoring UI
- Dialect-specific rule variations beyond Brava dialect
- Spellcheck dictionaries or word lists (ALUPEC rules are pattern-based)

## Assumptions

- The Skrebe editor already has a functioning split-view with source (left) and target (right) panes
- Glossary schema is defined and can be loaded from the document bundle
- ALUPEC orthography rules are based on documented standards (not invented rules)
- Initial implementation targets 30-50 high-impact rules
- Translators are working with English source and Kriolu (ALUPEC) target text

## Constraints

- All quality checks must execute entirely in the browser (no server calls)
- Checks must never block or delay keyboard input
- Highlights must not obscure text or interfere with editing
- Tooltip and panel UI must follow the existing Skrebe design system (Obsidian Light + Linear aesthetic)
