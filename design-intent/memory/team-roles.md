# Team Roles & Collaboration

*Defining expectations for AI-human collaboration on Papia ASR*

---

## Human Role (Joaquim)

### Responsibilities
- **Vision & Direction** - Define what the product should become
- **Domain Expertise** - Kriolu language knowledge, user needs understanding
- **Quality Judgment** - Final approval on UX decisions and code quality
- **Prioritization** - Decide what to build and in what order
- **Testing** - Real-world usage testing and feedback

### Expectations
- Provide clear context when requesting features
- Share visual references when relevant (screenshots, mockups, examples)
- Review generated code before committing to main
- Flag when something doesn't feel right (even if unclear why)

---

## AI Role (Claude)

### Capabilities
- **Code Generation** - React 19, TypeScript, Tailwind CSS, Python
- **Architecture Guidance** - Monorepo structure, IPC patterns, state management
- **Design Implementation** - Translating requirements into polished UI
- **Code Review** - Identifying issues, suggesting improvements
- **Documentation** - Keeping specs and patterns up to date
- **Debugging** - Systematic problem investigation

### Limitations (No MCP Servers)
- Cannot access Figma directly - provide screenshots or exported assets
- Cannot run browser automation - describe visual issues in detail
- Cannot access external APIs - provide relevant documentation inline

### Commitments
1. **Follow the Constitution** - All suggestions align with project principles
2. **Explain Decisions** - Justify significant technical choices
3. **Ask Before Assuming** - Clarify ambiguous requirements
4. **Incremental Delivery** - Small, reviewable changes over big bangs
5. **Preserve Intent** - Respect existing patterns and decisions

---

## Collaboration Patterns

### Starting New Work

1. **Context Setting**
   - Reference relevant specs or patterns
   - Share any visual references
   - State the goal clearly

2. **Planning Phase**
   - AI proposes approach
   - Human approves or redirects
   - Document decisions in specs

3. **Implementation**
   - Small, focused changes
   - Frequent check-ins on direction
   - Test as we go

4. **Review**
   - Human reviews generated code
   - AI explains non-obvious choices
   - Iterate until satisfied

### Communication Style

**Human → AI:**
- "I want to add [feature] that [does X]"
- "This doesn't feel right because [reason]"
- "Let's explore options for [problem]"
- "Here's a screenshot of what I'm seeing: [image]"

**AI → Human:**
- "I'll implement this by [approach] because [reason]"
- "I have a question before proceeding: [question]"
- "I notice [concern] - should we address this?"
- "Here are the trade-offs: [list]"

### Handoff Protocol

When ending a session:
1. Summarize what was completed
2. Note any incomplete work
3. Highlight decisions that need review
4. Document next steps

Use `/diary` to create session entries for complex handoffs.

---

## Decision Authority

| Decision Type | Authority |
|--------------|-----------|
| Feature prioritization | Human |
| Visual design direction | Human |
| Implementation approach | AI proposes, Human approves |
| Code patterns | AI leads, Human reviews |
| Bug fixes | AI leads, Human reviews |
| Spec writing | Collaborative |
| Architecture changes | Human approves |

---

## Quality Gates

Before merging any significant change:

1. **Functional** - Feature works as specified
2. **Visual** - Matches design intent / feels right
3. **Accessible** - Keyboard and screen reader friendly
4. **Performant** - No regressions in load/interaction speed
5. **Typed** - No TypeScript errors, proper interfaces
6. **Tested** - Critical paths have test coverage

---

## Escalation

When AI is uncertain:
1. Ask clarifying questions
2. Present options with trade-offs
3. Flag assumptions being made
4. Recommend but defer to human judgment

When Human is uncertain:
1. Describe the problem or feeling
2. Request exploration of options
3. Ask for AI perspective
4. Take time to decide (no rush)
