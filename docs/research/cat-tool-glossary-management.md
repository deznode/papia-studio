---
slug: cat-tool-glossary-management
title: CAT Tool Glossary/Terminology Management - UX Patterns and Features
aliases:
  [translation-glossary-ui, termbase-management, terminology-management-ux]
tags:
  [
    cat-tools,
    glossary-management,
    terminology,
    translation-editor,
    ux-patterns,
    tbx-format,
    qa-checks,
    inline-suggestions,
    omegat,
    memoq,
    trados,
    smartcat,
    matecat,
  ]
researched_at: 2026-02-02T00:00:00.000Z
expires_at: 2026-03-04T00:00:00.000Z
promoted_at: 2026-02-02
sources:
  - url: https://capstanlqc.github.io/omegat-guides/en/editing/glossary/
    title: OmegaT Glossary Guide
  - url: https://docs.memoq.com/current/en/Workspace/edit-qa-settings.html
    title: memoQ QA Settings Documentation
  - url: https://docs.rws.com/en-US/sdl-trados-studio-783545/terminology-recognition-341296
    title: SDL Trados Terminology Recognition
  - url: https://help.smartcat.com/1539721-working-with-glossary-terms/
    title: Smartcat Glossary Features
  - url: https://guides.matecat.com/work-with-the-glossary-while-translating
    title: MateCat Glossary Documentation
  - url: https://en.wikipedia.org/wiki/TermBase_eXchange
    title: TBX Format - Wikipedia
---

<!-- AUTO-GENERATED SECTION: Do not edit manually. Use `/research refresh cat-tool-glossary-management` to update. -->

# CAT Tool Glossary/Terminology Management: UX Patterns and Features

## Overview

Professional Computer-Assisted Translation (CAT) tools treat glossary/terminology management as a critical feature for ensuring translation consistency, quality, and efficiency. This research examines UX patterns, features, and implementation approaches across major CAT tools, focusing on what would be most valuable for a lightweight web-based Markdown translation editor.

## Key Findings Summary

**Core Insight**: All major CAT tools follow a similar pattern: **inline term recognition** (terms highlighted in source text) + **suggestion panel** (shows target translations) + **autocomplete/predictive typing** + **QA validation** (checks term usage).

**For a lightweight tool**: Focus on simplicity—import CSV/TBX, show terms inline, autocomplete on typing, basic violation warnings. Avoid over-engineering with complex metadata or multi-language permutations.

---

## 1. OmegaT (Open Source)

### How It Works

**Visual Indicators:**

- Source terms **underlined in blue** when found in glossary
- Target suggestions appear in dedicated **Glossary pane** (right side)

**Adding/Editing Terms:**

1. Select text in source segment
2. Right-click → "Add glossary entry"
3. Dialog pops up: enter target term + optional comments
4. Click OK to save

**Predictive Typing:**

- When you start typing the first character of a glossary term, auto-completer suggests the term
- Press `Enter` to insert

**File Format:**

- **Tab-delimited text files** (`.txt` or `.utf8`)
- Three columns: `source | target | comment`
- UTF-8 for `.utf8` extension, system locale for `.txt`
- Files stored in project's `glossary/` folder

**Metadata:**

- Minimal: source, target, comment only
- No enforcement levels, POS, domain fields

**Import/Export:**

- Direct file editing (CSV/TSV-like)
- No built-in TBX support

**Keyboard Shortcuts:**

- `Ctrl/Cmd + K`: Add glossary entry (context menu alternative)

### Strengths

- **Extremely simple** – just tab-delimited files
- **Low barrier to entry** – users can edit glossaries in Excel
- **Inline + predictive typing** works well

### Weaknesses

- No enforcement levels (must/should/avoid)
- No QA checks for glossary violations
- Limited metadata

---

## 2. memoQ

### How It Works

**Term Recognition:**

- Automatic term recognition with **configurable QA settings**
- Terms highlighted in editor
- Terminology checking integrated into QA workflow

**Qterm (Advanced Feature):**

- memoQ offers **Qterm**, a browser-based terminology management system
- Acts as server extension for enterprise use
- Supports MultiTerm XML and **TBX** import/export

**QA Integration:**

- **QA settings** include terminology checks
- Can flag:
  - Non-usage of target terms (source term present, correct target term missing)
  - Forbidden terms usage
  - Terms without target equivalents
- **Severity levels**: High, Medium, Low, Disabled
- **Term picklist fields**: Define which field indicates forbidden status

**Metadata:**

- Full termbase support with custom fields
- Term-level and concept-level attributes
- Domain, subdomain, part of speech, usage notes

**Enforcement:**

- QA checks can be **mandatory** (must fix violations before setting job to "Completed")
- Project managers can disable "ignore" option for critical checks

**Import/Export:**

- **TBX (TermBase eXchange)** – industry standard
- **MultiTerm XML**
- **CSV, XLSX**

**Keyboard Shortcuts:**

- Context-aware term insertion
- QA panel navigation shortcuts

### Strengths

- **Robust QA integration** with mandatory checks
- **Enterprise-grade** terminology management via Qterm
- **Flexible enforcement** levels
- **TBX support** for interoperability

### Weaknesses

- **Complex setup** for small projects
- Qterm requires memoQ server (not standalone)

---

## 3. SDL Trados Studio

### How It Works

**TermBase:**

- Uses **SDL MultiTerm** for terminology databases
- Separate application, integrated into Trados workflow

**Term Recognition:**

- **Automatic recognition** when segment becomes active
- **Manual search** via Termbase Search window
- Terms displayed in **Term Recognition window**
- **Fuzzy matching** for term recognition with configurable similarity threshold

**Recognition Settings:**

- **Show recognized terms with no available translation**: Display source terms even without target
- **Enable recognition of two-letter terms**: Disabled by default (performance)
- **Search hierarchically**: Stop at first match or search all termbases
- **Minimum match value**: Fuzzy match threshold (0-100%)
- **Search depth**: Number of fuzzy matches to retrieve

**Terminology Verifier (QA):**

- **Check for possible non-usage of target terms**
- **Check for forbidden terms** (based on term-level field like "Type")
- **Check for terms without target equivalent**
- **Term picklist fields**: Select field that marks forbidden terms
- **Select forbidden values**: Define which field values = forbidden

**Metadata:**

- Full termbase with **entry-level, language-level, term-level fields**
- Custom fields: domain, client, project, definition, context, POS, gender, number
- **Cross-references** between entries

**Import/Export:**

- **TBX (ISO 30042)** – native support
- **XML**, **XLSX**, **CSV**
- MultiTerm proprietary format

**Keyboard Shortcuts:**

- `F3`: Open Termbase Search
- `Ctrl + Click`: Insert term from Term Recognition window

### Strengths

- **Most mature terminology system** in industry
- **Comprehensive metadata** and custom fields
- **Fuzzy term matching** catches variations
- **Robust QA** with forbidden term checking

### Weaknesses

- **Heavyweight** – requires MultiTerm installation
- **Steep learning curve**
- Not ideal for lightweight web apps

---

## 4. Smartcat

### How It Works

**Inline Recognition:**

- Terms **underlined in editor** when matched
- Count of matched terms shown in UI

**Glossary Tab:**

- Shows matched terms with:
  - **Definition**
  - **Domain and subdomain**
  - **Glossary name** (source)
  - **Forbidden/preferred status**
  - **Part of speech**
  - **Context** or usage examples

**Adding/Editing:**

- **Add from editor**: Select text, add to glossary
- **Bulk import**: CSV, XLSX, TBX V2 Core, TBX V3 Core
- **Inline editing** in glossary management panel
- **Search within glossary** while translating

**Enforcement:**

- **Blocklist** feature: Terms that must NEVER appear in translation
- **Quality checks** flag blocklisted terms
- **Prevents submission** if blocklisted terms present
- Supports **variations** (plurals, gender) unless "exact match" or "case-sensitive" enabled

**Metadata (TBX V3 Support):**

- **Concept-level**: Definition, domain, subdomain
- **Term-level**: Part of speech, gender, number, usage status (preferred/forbidden/obsolete)
- **Multi-language** support (2-10 languages with full permutations, 10+ with first-to-all mapping)

**Import/Export:**

- **TBX V2 Core, TBX V3 Core** (ISO 30042:2019)
- **CSV, XLSX**
- **Excel-friendly** templates available
- **Automatic exports** to external systems (memoQ server, RWS Language Cloud, Smartling itself)

**Keyboard Shortcuts:**

- Quick glossary search
- Term insertion shortcuts

### Strengths

- **Web-native** (no desktop install)
- **Excellent TBX V3 support** (latest standard)
- **Blocklist QA** prevents bad terms
- **User-friendly** for small teams

### Weaknesses

- Less customization than Trados/memoQ for enterprise
- Blocklist is per-language (must define target language blocklisted term)

---

## 5. MateCat (Open Source)

### How It Works

**Inline Recognition:**

- Terms **underlined in blue** in source segment
- **Glossary button** shows count of matched terms

**Glossary Tab:**

- Bottom section shows term info:
  - **Definition**
  - **Domain and subdomain**
  - **Glossary name**
  - **Source and target terms**
  - **Notes/comments**

**Adding/Editing:**

- **Add inline**: Select term in editor, add to glossary
- **Edit existing**: Click term, modify in glossary tab
- **Delete**: Remove from glossary tab
- **Search**: Manual search for terms

**File Format:**

- **XLSX, XLS, ODS** (spreadsheet formats)
- **Minimum**: At least two locale columns (e.g., `en-US`, `es-ES`)
- **Concept-level columns** (first 4 columns):
  1. Concept ID
  2. Definition
  3. Domain
  4. Subdomain
- **Term-level columns** (per language):
  - Term text
  - Term notes
  - Part of speech
  - Gender
  - Number
  - Term status (preferred/forbidden)

**Multi-Language Support:**

- **2-10 locales**: Full permutations (any source-target pair)
- **10+ locales**: Only first locale → all others (to avoid explosion)
- **Synonyms**: Multiple terms in same cell, separated by `*`
- **Multiple values**: Same attribute type, separated by `|`

**Import/Export:**

- **XLSX, XLS, ODS**
- **TBX** (basic support, not as comprehensive as Smartcat/Trados)
- **Template available** for download

### Strengths

- **Open source** and web-based
- **Intuitive spreadsheet format** for glossaries
- **Good balance** of simplicity and power
- **Multi-language permutations** handled well

### Weaknesses

- No explicit "forbidden term" QA enforcement (term status exists but not enforced)
- TBX support is basic

---

## 6. TBX (TermBase eXchange) Format

### What Is It?

**TBX** is an **ISO standard (ISO 30042:2019)** for exchanging structured terminological data between systems.

**Format:** XML-based, concept-oriented (groups terms by concept, not just word pairs)

**Dialects:**

- **TBX-Basic**: Simplified subset, widely supported
- **TBX-Core** (V2, V3): Full standard with extensive metadata
- **TBX-Min**: Minimal for simple use cases

### Structure

**Concept-oriented:**

```xml
<conceptEntry>
  <descripGrp>
    <descrip type="definition">A software bug that causes...</descrip>
    <descrip type="subjectField">software engineering</descrip>
  </descripGrp>

  <langSec xml:lang="en">
    <termSec>
      <term>memory leak</term>
      <termNote type="partOfSpeech">noun</termNote>
      <termNote type="termType">preferredTerm</termNote>
    </termSec>
  </langSec>

  <langSec xml:lang="pt">
    <termSec>
      <term>vazamento de memória</term>
      <termNote type="partOfSpeech">noun</termNote>
    </termSec>
  </langSec>
</conceptEntry>
```

### Common Metadata

**Concept-level:**

- Definition
- Subject field (domain)
- Related concepts
- Source references

**Term-level:**

- Part of speech
- Gender, number
- Term type (preferred, admitted, deprecated, forbidden)
- Usage notes
- Context examples
- Geographic usage
- Register (formal, informal, slang)

### Tools Supporting TBX

- **Full support**: SDL Trados (MultiTerm), memoQ (Qterm), Smartcat, Wordbee
- **Basic support**: MateCat, MadCap Lingo
- **Import/Export**: Most modern CAT tools

### Should You Support It?

**YES, if:**

- You want **interoperability** with professional CAT tools
- Users have existing termbases from Trados, memoQ, etc.
- You're targeting professional translators

**Start with:**

- **TBX-Basic** (simpler, widely compatible)
- **CSV/XLSX** (easier for users to create/edit)
- **Convert CSV ↔ TBX** programmatically

**NO, if:**

- You're building an MVP for small, casual users
- Users don't have existing termbases
- You want to minimize complexity

**Recommendation for lightweight tool**: Support **CSV/XLSX** first, add **TBX import** later for professional users.

---

## 7. Best Practices for Glossary Management

### For Small Translation Projects

**Start Small:**

- Begin with **20-50 critical terms** (brand names, product names, key jargon)
- Add more as you encounter inconsistencies

**Keep It Simple:**

- **Source term | Target term | Notes** (3 columns)
- Avoid over-engineering metadata
- Use **CSV/Excel** for easy editing

**Focus on High-Impact Terms:**

1. **Brand names** (should never be translated)
2. **Product names** (may have official translations)
3. **Technical jargon** (needs consistency)
4. **UI labels** (button names, menu items)
5. **Legal terms** (precise translations required)
6. **Forbidden terms** (politically sensitive, incorrect, deprecated)

**Collaborative Workflow:**

- **Translators add terms** as they encounter new ones
- **Project managers review** and approve
- **Share glossary** with all team members
- **Version control** (Git-friendly CSV)

### Metadata Priorities

**Essential (always include):**

- Source term
- Target term
- Definition or context

**Recommended (add if useful):**

- Part of speech (helps with grammar)
- Domain (if working across multiple industries)
- Usage status (preferred/forbidden/avoid)

**Optional (enterprise-level):**

- Gender, number (for grammatically complex languages)
- Cross-references
- Source citations
- Client/project associations

### Quality Assurance

**Basic QA Checks:**

1. **Missing terms**: Source term present, no target term used
2. **Forbidden terms**: Blocklisted term appears in target
3. **Case sensitivity**: "iPhone" vs "iphone"
4. **Exact match**: "email" vs "e-mail"

**Advanced QA:**

- **Fuzzy matching**: Catch variations (plurals, conjugations)
- **Context-aware**: Same term, different meanings
- **Consistency**: Same source → same target across document

---

## 8. Inline Glossary Suggestion UX Patterns

### Visual Indicators

**In Source Text:**

- **Underline** (blue/dotted): Most common (OmegaT, MateCat, Smartcat)
- **Highlight** (subtle background): Alternative approach
- **Icon/badge**: Less intrusive for dense text

**In Glossary Panel:**

- **Sidebar/pane**: Dedicated space (most CAT tools)
- **Popover/tooltip**: On hover (lighter weight)
- **Inline panel**: Below editor (context-aware)

### Autocomplete/Predictive Typing

**Trigger:**

- Type first 1-3 characters of target term
- Show dropdown with matching glossary terms
- Highlight matched portion

**Interaction:**

- `Enter` or `Tab` to insert (configurable)
- `Esc` to dismiss
- `↑↓` arrows to navigate suggestions
- Click to insert

**Visual Design:**

- **Show term + definition** in dropdown
- **Indicate source**: Which glossary/termbase
- **Highlight match**: Bold the matching characters

**Example (from research):**

```
User types: "mem"

Autocomplete shows:
┌─────────────────────────────────────┐
│ memory leak                          │
│ vazamento de memória                │
│ Definition: A software bug...        │
│ Source: IT Glossary                  │
├─────────────────────────────────────┤
│ memory allocation                    │
│ alocação de memória                  │
│ ...                                  │
└─────────────────────────────────────┘
```

### Keyboard Shortcuts (Common Across Tools)

- `Ctrl/Cmd + G`: Open glossary panel
- `Ctrl/Cmd + K`: Add current selection to glossary
- `F3` or `Ctrl/Cmd + F3`: Search glossary
- `Enter`: Insert suggestion
- `Tab`: Insert suggestion (optional, can hijack browser navigation)

### Mobile/Tablet Considerations

- **Larger touch targets** for term selection
- **Swipe to dismiss** glossary panel
- **Bottom sheet** UI for glossary (easier thumb reach)
- **Autocomplete less aggressive** (typing is harder on mobile)

---

## 9. Import/Export Formats Comparison

| Format            | Complexity | Tooling Support                              | User-Friendly | Use Case                              |
| ----------------- | ---------- | -------------------------------------------- | ------------- | ------------------------------------- |
| **CSV**           | Low        | Universal (Excel, Google Sheets)             | ⭐⭐⭐⭐⭐    | Small projects, quick edits           |
| **XLSX**          | Low        | Excel, LibreOffice                           | ⭐⭐⭐⭐⭐    | Formatted glossaries, multiple sheets |
| **TBX-Basic**     | Medium     | Most CAT tools                               | ⭐⭐⭐        | Interoperability with CAT tools       |
| **TBX-Core V3**   | High       | Professional tools (Trados, memoQ, Smartcat) | ⭐⭐          | Enterprise, rich metadata             |
| **MultiTerm XML** | High       | SDL Trados only                              | ⭐            | Trados-specific workflows             |

**Recommendation:**

1. **Start with CSV/XLSX** (easy for users to create)
2. **Add TBX import** (let users import from professional tools)
3. **TBX export** (optional, for round-tripping)

---

## 10. Glossary UI Components for Lightweight Web Editor

### Essential Components

**1. Glossary Management Panel**

```
┌─────────────────────────────────────────────┐
│ Glossary: Project Terminology          [+]  │
├─────────────────────────────────────────────┤
│ Search: [________________]           [🔍]   │
├─────────────────────────────────────────────┤
│ Source         │ Target        │ Notes      │
├────────────────┼───────────────┼────────────┤
│ memory leak    │ vazamento de  │ Software   │
│                │ memória       │ term       │
├────────────────┼───────────────┼────────────┤
│ API            │ API           │ Do not     │
│                │ (não traduzir)│ translate  │
├────────────────┼───────────────┼────────────┤
│ deprecated     │ obsoleto      │ Avoid      │
│ [FORBIDDEN]    │               │            │
└─────────────────────────────────────────────┘
```

**2. Inline Term Highlighting**

```
Source:  The API has a [memory leak].
                      └─ glossary term (blue underline)

Target:  A API tem um [vazamento de memória].
                     └─ suggested term
```

**3. Autocomplete Dropdown**

```
Type: "vaza"

┌─────────────────────────────────────┐
│ vazamento de memória                │
│ (memory leak)                       │
│ Definition: Software bug...         │
└─────────────────────────────────────┘
```

**4. Add Term Dialog**

```
┌─────────────────────────────────────┐
│ Add Glossary Entry                  │
├─────────────────────────────────────┤
│ Source:   memory leak               │
│ Target:   [___________________]     │
│ Notes:    [___________________]     │
│ Status:   ○ Preferred               │
│           ○ Forbidden               │
│           ○ Avoid                   │
├─────────────────────────────────────┤
│           [Cancel]  [Add Entry]     │
└─────────────────────────────────────┘
```

**5. QA Violations Panel**

```
┌─────────────────────────────────────┐
│ ⚠ Glossary Issues (2)               │
├─────────────────────────────────────┤
│ Segment 5:                          │
│ ⚠ Missing term: "API" not used      │
│                                     │
│ Segment 12:                         │
│ 🚫 Forbidden term: "obsoleto"       │
│    Suggestion: Use "descontinuado"  │
└─────────────────────────────────────┘
```

### React Component Structure (Conceptual)

```tsx
// Glossary data structure
interface GlossaryEntry {
  id: string;
  source: string;
  target: string;
  notes?: string;
  status?: "preferred" | "forbidden" | "avoid";
  partOfSpeech?: string;
  domain?: string;
}

// Component hierarchy
<GlossaryProvider>
  <TranslationEditor>
    <SourceEditor
      onTermClick={handleTermClick}
      highlightTerms={glossaryTerms}
    />
    <TargetEditor autocomplete={glossaryAutocomplete} />
  </TranslationEditor>

  <GlossaryPanel>
    <GlossarySearch />
    <GlossaryList entries={filteredEntries} />
    <AddTermButton />
  </GlossaryPanel>

  <QAPanel>
    <GlossaryViolations violations={qaViolations} />
  </QAPanel>
</GlossaryProvider>;
```

---

## 11. Enforcement Levels Implementation

### Three-Tier System (Common Pattern)

**1. MUST (Forbidden/Required)**

- **Forbidden terms**: Block submission if present
- **Required terms**: Warn if source term present but target not used
- **UI**: 🚫 Red badge, error message
- **Example**: "Do not use 'obsoleto' – use 'descontinuado'"

**2. SHOULD (Preferred)**

- **Suggestion**: Show warning but allow submission
- **UI**: ⚠ Yellow badge, warning message
- **Example**: "Consider using 'vazamento de memória' for 'memory leak'"

**3. MAY (Optional)**

- **Informational**: Show in glossary panel, no warnings
- **UI**: ℹ Blue badge, suggestion only
- **Example**: "Alternative translation available: 'defeito de memória'"

### Implementation Approach

**Data Model:**

```typescript
interface GlossaryEntry {
  source: string;
  target: string;
  enforcement: "must" | "should" | "may";
  type: "forbidden" | "preferred" | "alternative";
}
```

**QA Check Logic:**

```typescript
function checkGlossaryCompliance(
  sourceText: string,
  targetText: string,
  glossary: GlossaryEntry[]
): Violation[] {
  const violations: Violation[] = [];

  for (const entry of glossary) {
    const sourceHasTerm = sourceText.includes(entry.source);
    const targetHasTerm = targetText.includes(entry.target);

    if (entry.type === "forbidden" && targetHasTerm) {
      violations.push({
        level: "error",
        message: `Forbidden term used: "${entry.target}"`,
        suggestion: "Remove this term",
      });
    }

    if (entry.enforcement === "must" && sourceHasTerm && !targetHasTerm) {
      violations.push({
        level: "error",
        message: `Required term missing: "${entry.target}"`,
        suggestion: `Add "${entry.target}" to translation`,
      });
    }

    if (entry.enforcement === "should" && sourceHasTerm && !targetHasTerm) {
      violations.push({
        level: "warning",
        message: `Preferred term not used: "${entry.target}"`,
        suggestion: `Consider using "${entry.target}"`,
      });
    }
  }

  return violations;
}
```

---

## 12. Recommendations for Skrebe (Lightweight Web Editor)

### Phase 1: MVP (Do This First)

**File Format:**

- ✅ **CSV import/export** (3 columns: source, target, notes)
- ✅ **IndexedDB storage** (via Dexie, already in use)
- ❌ Skip TBX for now

**UI Components:**

1. **Glossary panel** (sidebar, similar to existing annotation panel)
2. **Inline term highlighting** (blue underline in source editor)
3. **Simple autocomplete** (dropdown when typing in target editor)
4. **Add term button** (+ icon in toolbar)

**Interactions:**

- Select text in source → Right-click → "Add to glossary"
- Type in target → Autocomplete suggests glossary terms
- Click glossary term → Insert into target editor

**Metadata:**

- Just source, target, notes (keep it simple)
- No enforcement levels yet

**Keyboard Shortcuts:**

- `Cmd/Ctrl + K`: Add selection to glossary
- `Enter`: Insert autocomplete suggestion

### Phase 2: Quality Features

**Enforcement Levels:**

- Add `status` field: preferred | forbidden | avoid
- Basic QA warnings (non-blocking)

**Visual Indicators:**

- 🚫 Red underline for forbidden terms
- ⚠ Yellow badge for missing preferred terms

**QA Panel:**

- Show glossary violations in existing QA checks panel
- Similar to ALUPEC linter output

### Phase 3: Professional Features (Optional)

**TBX Import:**

- Let users import existing TBX-Basic files
- Convert to internal CSV format

**Fuzzy Matching:**

- Catch plural/conjugation variations
- "memory leak" matches "memory leaks"

**Multi-Project Glossaries:**

- Share glossary across multiple documents
- Glossary templates for different domains

### Integration with Existing Skrebe Features

**Glossary + ALUPEC Linter:**

- Both run as QA checks
- Show violations in same panel
- Different badge colors (glossary vs orthography)

**Glossary + AST-Safe Editing:**

- Glossary operations don't break Markdown AST
- Terms can span inline code, bold, italic

**Glossary in `.papia.json` Bundle:**

```json
{
  "source": "...",
  "target": "...",
  "glossary": [
    {
      "source": "memory leak",
      "target": "vazamento de memória",
      "notes": "Software term"
    }
  ]
}
```

### UI/UX Mockup (Obsidian Light Style)

```
┌────────────────────────────────────────────────────────┐
│ ☰ Skrebe                    [Split] [Glossary] [⚙️]    │
├────────────────────┬───────────────────────────────────┤
│ Source (English)   │ Target (Kriolu - ALUPEC)          │
├────────────────────┼───────────────────────────────────┤
│ The API has a      │ A API ten un vazamento de         │
│ [memory leak].     │ memoria.                          │
│  └─ blue underline │  └─ autocomplete inserted         │
│                    │                                   │
├────────────────────┴───────────────────────────────────┤
│ 📖 Glossary (3 terms)                          [+ Add] │
├────────────────────────────────────────────────────────┤
│ memory leak → vazamento de memória                     │
│ API → API (não traduzir)                               │
│ deprecated → descontinuado [FORBIDDEN: obsoleto]       │
└────────────────────────────────────────────────────────┘
```

---

## 13. Trade-offs & Considerations

### For Lightweight Web Editors

**Keep Simple:**

- ✅ CSV > TBX (easier for users)
- ✅ 3 fields > 10 fields (less cognitive load)
- ✅ Inline suggestions > Separate termbase app

**When to Add Complexity:**

- User requests TBX import (they have existing termbases)
- Multiple translators need forbidden term enforcement
- Working across multiple domains (need domain field)

**When NOT to Add:**

- "Just in case" metadata fields that users won't populate
- Complex multi-language permutations (2 languages is enough for most small projects)
- Enterprise features (approval workflows, audit logs) for casual users

### Performance Considerations

**For Inline Highlighting:**

- **Debounce term detection** (don't re-scan on every keystroke)
- **Index glossary terms** for fast lookup (Trie data structure)
- **Limit glossary size** for real-time highlighting (warn at 500+ terms)

**For Autocomplete:**

- **Cache suggestions** based on input prefix
- **Rank by frequency** (most-used terms first)
- **Limit dropdown** to 5-10 suggestions

---

## 14. Key Takeaways

### Universal Patterns Across All CAT Tools

1. **Inline term recognition** (visual indicator in source text)
2. **Dedicated glossary panel** (shows term info + suggestions)
3. **Autocomplete/predictive typing** (speeds up translation)
4. **QA checks** (validates term usage)
5. **Import/export** (CSV, XLSX, TBX)

### Differentiation

**Heavyweight (Trados, memoQ):**

- Rich metadata, complex termbases, enterprise workflows
- **Best for**: Large organizations, professional translators

**Lightweight (MateCat, Smartcat):**

- Simple formats, web-based, quick setup
- **Best for**: Small teams, casual translators, web-first workflows

**For Skrebe:**

- Follow the **lightweight pattern** (MateCat, Smartcat)
- **Start with CSV**, add TBX import later
- **Focus on UX**: inline suggestions + autocomplete + basic QA
- **Avoid over-engineering**: Keep metadata minimal

### What NOT to Build

- ❌ Separate terminology management app (keep it integrated)
- ❌ Complex approval workflows (overkill for small projects)
- ❌ Multi-language permutations beyond 2 languages
- ❌ Custom field designer (just use fixed fields)

### What Users Really Want

1. **Easy term addition** (select text, click button)
2. **Autocomplete while typing** (saves time)
3. **Violation warnings** (catches mistakes)
4. **CSV import/export** (easy to edit in Excel)
5. **Keyboard shortcuts** (power user efficiency)

---

## References

1. OmegaT Glossary Documentation: https://capstanlqc.github.io/omegat-guides/en/editing/glossary/
2. memoQ QA Settings: https://docs.memoq.com/current/en/Workspace/edit-qa-settings.html
3. SDL Trados Terminology Recognition: https://docs.rws.com/en-US/sdl-trados-studio-783545/terminology-recognition-341296
4. Smartcat Glossary Features: https://help.smartcat.com/1539721-working-with-glossary-terms/
5. MateCat Glossary Guide: https://guides.matecat.com/work-with-the-glossary-while-translating
6. TBX Standard (ISO 30042:2019): https://en.wikipedia.org/wiki/TermBase_eXchange
7. Smartcat Glossary Creation Guide: https://www.smartcat.com/blog/making-the-perfect-glossary/
8. Translation QA Best Practices: https://blog.openl.io/translation-qa-checklist-15-must-check-items/
9. UX Patterns for Autocomplete: https://uxpatterns.dev/patterns/forms/autocomplete
10. Terminology Management Best Practices: https://lokalise.com/blog/localization-glossary/

<!-- END AUTO-GENERATED SECTION -->

<!-- TEAM-NOTES SECTION: Add project-specific notes, decisions, and customizations below. This section is preserved during refresh. -->

## Team Notes

_Add project-specific notes, implementation decisions, and customizations here. This section will be preserved when the research is refreshed._
