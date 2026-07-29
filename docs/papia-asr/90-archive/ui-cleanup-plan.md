# UI Cleanup Plan: Papia ASR Desktop App

> **Status:** Archived — Superseded by [ADR-0007](../../adr/0007-asr-web-first-hybrid.md) (web-first hybrid architecture)
> **Last Updated:** February 2026
>
> **Note:** This plan targeted the Electron desktop app, which is now deprioritized. The web-first `/papia` route in skrebe-web replaces this approach. See [web-first-plan.md](./web-first-plan.md) for the current implementation plan.

## Objective

Cosmetic and UX improvements to the Electron/React desktop UI. **No API contract changes.**

---

## Constraints (Non-Negotiable)

| Constraint         | Details                                                             |
| ------------------ | ------------------------------------------------------------------- |
| **API Contract**   | `window.api.getPythonPort()` remains unchanged                      |
| **Preload Bridge** | No modifications to `src/preload/index.ts`                          |
| **IPC Handlers**   | No changes to main process IPC handlers                             |
| **State Types**    | Keep `TranscriptionState = 'idle' \| 'recording' \| 'transcribing'` |
| **Handler Logic**  | `handleRecord` callback logic stays the same                        |

---

## Roadmap Alignment

From `docs/papia-asr/20-architecture/technical-strategy.md` Phase 3:

- **Audio visualizer** - Adding wavesurfer.js placeholder
- **Electron UI** - Improving existing implementation
- **macOS-first** - Preserving `-webkit-app-region: drag`

This is a **cosmetic cleanup** preparing for future backend integration, not a feature addition.

---

## Design References

Wireframes generated via Google Stitch are available for visual guidance:

| Component     | Wireframe                                                                                                             | Description                                         |
| ------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Layout        | [layout.png](../../design-intent/google-stitch/papia-asr/wireframes/layout.png)                                       | Full-height dark gradient, centered vertical layout |
| Header        | [header.png](../../design-intent/google-stitch/papia-asr/wireframes/header.png)                                       | App title "Papia ASR" with subtitle, drag region    |
| Record Button | [buttons.png](../../design-intent/google-stitch/papia-asr/wireframes/buttons.png)                                     | Three visual states (idle, recording, transcribing) |
| Waveform      | [waveform.png](../../design-intent/google-stitch/papia-asr/wireframes/waveform.png)                                   | Audio visualization container with glass effect     |
| Transcript    | [transcript.png](../../design-intent/google-stitch/papia-asr/wireframes/transcript.png)                               | Transcript display panel with glassmorphism         |
| Error Banner  | [error-notification-banner.png](../../design-intent/google-stitch/papia-asr/wireframes/error-notification-banner.png) | Dismissible error notification                      |

**Design Prompt:** [`design-intent/google-stitch/papia-asr/prompt-v1.md`](../../design-intent/google-stitch/papia-asr/prompt-v1.md)

---

## Scope

### In Scope

- Migrate from pure CSS to Tailwind CSS 4
- Extract reusable React components
- Visual polish (spacing, typography, feedback states)
- Add wavesurfer.js placeholder container
- Improve layout and responsiveness

### Out of Scope

- Audio recording implementation
- ZeroMQ/backend communication
- New IPC handlers
- Any changes to `window.api` interface

---

## Implementation Plan

### Phase 1: Tailwind CSS Setup

**Files to modify:**

- `packages/desktop/package.json` - Add `@tailwindcss/vite` dev dependency
- `packages/desktop/electron.vite.config.ts` - Add Tailwind plugin to renderer config
- `packages/desktop/src/renderer/styles.css` - Replace with Tailwind v4 imports + theme

**Tailwind v4 theme variables:**

```css
@import "tailwindcss";

@theme {
  --color-primary: #4fc3f7;
  --color-navy-dark: #1a1a2e;
  --color-navy-light: #16213e;
  --color-recording: #ef5350;
  --color-transcribing: #ffb74d;
  --color-text-primary: #e0e0e0;
}

@utility drag-region {
  -webkit-app-region: drag;
}
```

---

### Phase 2: Component Extraction

**New files to create:**

```
packages/desktop/src/renderer/components/
├── index.ts              # Barrel export
├── Header.tsx            # Title + drag region
├── Footer.tsx            # System info
├── RecordButton.tsx      # Stateful button (3 states)
├── TranscriptPanel.tsx   # Transcript display
├── WaveformPlaceholder.tsx # Static waveform container
└── ErrorBanner.tsx       # Error display
```

**Component props (preserving existing interface):**

| Component             | Props                                                                    |
| --------------------- | ------------------------------------------------------------------------ |
| `Header`              | None (static)                                                            |
| `Footer`              | None (static)                                                            |
| `RecordButton`        | `state: TranscriptionState`, `onClick: () => void`, `disabled?: boolean` |
| `TranscriptPanel`     | `transcript: string`                                                     |
| `WaveformPlaceholder` | `isRecording: boolean`, `isActive: boolean`                              |
| `ErrorBanner`         | `error: string \| null`, `onDismiss?: () => void`                        |

---

### Phase 3: App.tsx Refactor

**File:** `packages/desktop/src/renderer/App.tsx`

After refactoring (state logic unchanged):

```tsx
import {
  Header,
  Footer,
  RecordButton,
  TranscriptPanel,
  WaveformPlaceholder,
  ErrorBanner,
} from "./components";

// State types and handleRecord callback UNCHANGED

return (
  <div className="min-h-screen flex flex-col bg-gradient-to-br from-navy-dark to-navy-light">
    <Header />
    <main className="flex-1 flex flex-col items-center gap-8">
      <RecordButton
        state={state}
        onClick={handleRecord}
        disabled={state === "transcribing"}
      />
      <WaveformPlaceholder
        isRecording={state === "recording"}
        isActive={state !== "idle"}
      />
      <ErrorBanner error={error} onDismiss={() => setError(null)} />
      <TranscriptPanel transcript={transcript} />
    </main>
    <Footer />
  </div>
);
```

---

### Phase 4: Visual Polish

- Improved spacing with Tailwind's spacing scale
- Better button hover/active states with transitions
- Glass morphism effect on panels (`bg-white/5 backdrop-blur`)
- Recording pulse animation (keep existing keyframes)
- Typography improvements (letter-spacing on headers)

---

## Files Summary

| Action  | File                                                               | Description                     |
| ------- | ------------------------------------------------------------------ | ------------------------------- |
| Modify  | `packages/desktop/package.json`                                    | Add `@tailwindcss/vite`         |
| Modify  | `packages/desktop/electron.vite.config.ts`                         | Add Tailwind plugin             |
| Replace | `packages/desktop/src/renderer/styles.css`                         | Tailwind v4 theme               |
| Modify  | `packages/desktop/src/renderer/App.tsx`                            | Import components, use Tailwind |
| Create  | `packages/desktop/src/renderer/components/index.ts`                | Barrel export                   |
| Create  | `packages/desktop/src/renderer/components/Header.tsx`              | Header component                |
| Create  | `packages/desktop/src/renderer/components/Footer.tsx`              | Footer component                |
| Create  | `packages/desktop/src/renderer/components/RecordButton.tsx`        | Button component                |
| Create  | `packages/desktop/src/renderer/components/TranscriptPanel.tsx`     | Transcript component            |
| Create  | `packages/desktop/src/renderer/components/WaveformPlaceholder.tsx` | Waveform placeholder            |
| Create  | `packages/desktop/src/renderer/components/ErrorBanner.tsx`         | Error component                 |

---

## Verification Checklist

After implementation, verify:

- [ ] `pnpm dev` runs without errors
- [ ] UI displays correctly with all 3 states (idle, recording, transcribing)
- [ ] Error display works
- [ ] macOS window dragging works (header region)
- [ ] No changes to `window.api` interface
- [ ] No TypeScript errors

---

## Risk Mitigation

| Risk                                      | Mitigation                                |
| ----------------------------------------- | ----------------------------------------- |
| Tailwind v4 + electron-vite compatibility | Test early; fallback to PostCSS if needed |
| Breaking existing styling                 | Migrate one component at a time           |
| Scope creep to API changes                | Strictly no modifications to preload/IPC  |

---

## Best Practices (Verified via Exa Research)

### Tailwind CSS 4 + Vite Setup

**Confirmed pattern for electron-vite:**

```typescript
// electron.vite.config.ts
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  renderer: {
    plugins: [react(), tailwindcss()],
  },
});
```

**CSS import (v4 syntax):**

```css
@import "tailwindcss";
```

### React Component Architecture

**Use named exports (not default exports):**

```typescript
// components/Header.tsx
export function Header(): React.ReactElement {
  return <header>...</header>;
}

// components/index.ts (barrel export)
export { Header } from './Header';
export { Footer } from './Footer';
export { RecordButton } from './RecordButton';
```

**React 19 typing:**

```typescript
import { ReactElement } from 'react';
function MyComponent(): ReactElement { ... }
```

### Wavesurfer.js React Integration

**Use `@wavesurfer/react` package with hook pattern:**

```typescript
import { useRef } from 'react';
import { useWavesurfer } from '@wavesurfer/react';

function WaveformPlaceholder() {
  const containerRef = useRef<HTMLDivElement>(null);

  // For now: static placeholder, ready for future integration
  return <div ref={containerRef} className="..." />;
}
```

**Note:** For static placeholder, we won't call `useWavesurfer` yet - just prepare the container ref pattern for future audio integration.
