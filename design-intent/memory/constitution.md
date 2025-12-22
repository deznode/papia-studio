# Development Constitution

*Core principles guiding all development decisions for Papia ASR*

---

## Article I: Simplicity First

**Consumer Application Priority:** Visual appeal, breathing room, and accessibility take precedence over feature density.

1. **Progressive Disclosure** - Show only what users need, when they need it
2. **Breathing Room** - Generous spacing creates calm, focused interfaces
3. **One Primary Action** - Each screen has one clear thing the user should do
4. **Reduce Cognitive Load** - Minimize choices; smart defaults over configuration
5. **Delete Before Abstracting** - Remove unused code rather than generalizing it

### Decision Framework
When facing complexity:
1. Can we remove this feature entirely?
2. Can we hide it behind progressive disclosure?
3. Can we simplify the interaction model?
4. Only then: implement with minimal complexity

---

## Article II: Framework Patterns

**Stack:** React 19 + TypeScript (strict mode) + Tailwind CSS 4

### React 19 Guidelines
- **Functional Components Only** - No class components
- **Hooks for State** - useState, useCallback, useMemo as needed
- **Composition Over Inheritance** - Build complex UIs from simple pieces
- **Colocation** - Keep related code together (component + styles + tests)

### TypeScript Standards
- **Strict Mode Always** - No `any` types, explicit return types on exports
- **Interface Over Type** - For object shapes that may be extended
- **Props Typing** - All components have typed props interfaces
- **Discriminated Unions** - For complex state machines

### Tailwind CSS Approach
- **Utility-First** - Compose styles from utilities, not custom CSS
- **Consistent Spacing** - Use the spacing scale (4, 8, 12, 16, 24, 32, 48, 64)
- **Design Tokens** - Colors from the palette, not arbitrary values
- **Responsive Mobile-First** - Base styles for mobile, then `md:`, `lg:` breakpoints
- **Dark Mode Native** - Design for dark theme (current app theme)

---

## Article III: Code Quality

1. **Readable Over Clever** - Future maintainers should understand immediately
2. **Small Functions** - Each function does one thing
3. **Explicit Over Implicit** - Name things clearly, avoid magic
4. **Test Behavior, Not Implementation** - Tests describe what, not how
5. **Refactor When Needed** - Boy Scout Rule applies within scope

### Naming Conventions
- **Components:** PascalCase (`TranscriptionPanel`)
- **Hooks:** camelCase with `use` prefix (`useAudioRecorder`)
- **Utilities:** camelCase (`formatTimestamp`)
- **Constants:** SCREAMING_SNAKE_CASE (`MAX_RECORDING_DURATION`)
- **Files:** Match export name (`TranscriptionPanel.tsx`)

---

## Article IV: Performance

1. **Measure First** - Profile before optimizing
2. **Lazy Load** - Split code at route boundaries
3. **Memoize Expensive Renders** - React.memo, useMemo for computed values
4. **Batch Updates** - Avoid cascading state updates
5. **Native Over Polyfill** - Use platform capabilities

### Consumer App Considerations
- **Perceived Performance** - Show feedback immediately (optimistic UI)
- **Skeleton States** - Never show blank screens during loading
- **Animations** - 60fps, use CSS transforms over layout changes
- **Bundle Size** - Monitor and minimize dependencies

---

## Article V: Accessibility

**Non-negotiable for consumer applications.**

1. **Keyboard Navigation** - All interactions work without mouse
2. **Focus Management** - Visible focus indicators, logical tab order
3. **Screen Reader Support** - Semantic HTML, ARIA when needed
4. **Color Contrast** - WCAG AA minimum (4.5:1 for text)
5. **Motion Preferences** - Respect `prefers-reduced-motion`

### Testing Checklist
- [ ] Tab through entire interface
- [ ] Use with VoiceOver/NVDA
- [ ] Check contrast ratios
- [ ] Test at 200% zoom

---

## Article VI: UI Quality

**Consumer Application Focus:** Delight through polish and attention to detail.

### Visual Hierarchy
1. **Size** - Larger = more important
2. **Color** - Accent color draws attention
3. **Space** - Proximity groups related elements
4. **Contrast** - Important items stand out

### Microinteractions
- **State Feedback** - Buttons respond to hover/active/disabled
- **Transitions** - Smooth, purposeful (150-300ms)
- **Loading States** - Meaningful indicators, not spinners
- **Success/Error** - Clear, helpful feedback

### Current Design Language
- **Theme:** Dark mode with gradient background (#1a1a2e → #16213e)
- **Accent:** Cyan blue (#4fc3f7)
- **Style:** Glassmorphism (transparent with borders)
- **Animation:** Subtle pulse for active states

---

## Article VII: Error Handling

1. **Fail Gracefully** - Never crash the UI
2. **User-Friendly Messages** - Technical details in console, human language in UI
3. **Recovery Options** - Always offer a way forward
4. **Log for Debugging** - Structured logging with context

---

## Article VIII: Security

1. **Validate Input** - Never trust user input
2. **Sanitize Output** - Prevent XSS in rendered content
3. **Minimal Permissions** - Request only what's needed
4. **Secure Defaults** - Opt-in to risky features, not opt-out

---

## Article IX: Documentation

1. **Self-Documenting Code** - Names explain intent
2. **Comments for Why** - Not what (code shows what)
3. **README Updates** - Keep project docs current
4. **Design Intent Patterns** - Capture decisions for consistency

---

## Amendment Process

This constitution evolves with the project. To propose changes:
1. Document the problem with current guidance
2. Propose specific amendments
3. Update this document with consensus
