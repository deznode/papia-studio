<!-- Layout: Papia ASR Page -->
Design a single-page voice recording interface for Cape Verdean Kriolu speech-to-text transcription.

- Light neutral background (#fafafa) with centered content area (max-width 600px)
- Minimal header: "Papia ASR" title left-aligned, backend toggle control right-aligned
- Main content vertically stacked: large record button at center, waveform visualizer below, timer display
- Transcript panel below recording area with result text and action buttons
- Generous vertical spacing between sections (32px gaps)
- Footer area reserved for contextual error messages

**Style cues:** Obsidian Light aesthetic, minimal chrome, ample whitespace, Inter font family, subtle shadows, blue primary accent, content-first hierarchy.

**Constraints:** Desktop centered layout (≥1024px), mobile stacked (<768px), keyboard-accessible focus states.

---

<!-- Component: Record Button -->
Design a multi-state recording button with six distinct visual states for speech capture.

- Large pill-shaped button (min-width 200px, height 56px), horizontally centered
- **Initial state:** Microphone icon + "Start Recording", blue background (#3b82f6), white text
- **Starting state:** Spinner icon + "Connecting...", muted gray background (#9ca3af), disabled cursor
- **Recording state:** Solid red circle icon + "Stop Recording", red background (#ef4444), subtle pulse animation on border
- **Processing state:** Spinner icon + "Transcribing...", muted gray background, disabled appearance
- **Complete state:** Microphone icon + "Record Again", blue background (#3b82f6)
- **Error state:** Warning triangle icon + "Try Again", orange background (#f59e0b)

**Style cues:** High contrast between states, 200ms transitions, accessible touch target (min 48px height), visible focus ring (2px blue outline), rounded corners (28px radius).

---

<!-- Component: Audio Visualizer + Timer -->
Design a real-time audio visualization container with elapsed time display for recording feedback.

- Horizontal container (full content width, 80px height) with subtle rounded corners
- Array of 12-16 vertical frequency bars, evenly spaced
- Bars animate height based on audio amplitude (20px min, 60px max)
- Timer display centered below bars: "0:00" format in monospace font
- **Idle state:** Flat gray bars (#d1d5db), timer hidden or shows "0:00"
- **Recording state:** Animated blue bars (#3b82f6), timer counts up in real-time
- Respects prefers-reduced-motion: static height bars when reduced motion enabled

**Style cues:** Subtle container background (#f3f4f6), muted bar colors, JetBrains Mono for timer, minimal decoration, smooth 100ms bar transitions.

---

<!-- Component: Transcript Panel -->
Design a transcript display card with result text and action buttons for completed recordings.

- Card container with subtle border (#e5e7eb), light shadow, rounded corners (12px)
- Header row: "Transcript" label in muted text, or empty state message "Record audio to see transcription"
- Large text area for transcription result: dark text (#1f2937), readable line-height (1.6)
- Action row below text: Copy, Download Audio, Try Again buttons in horizontal layout
- Buttons use ghost/secondary style: gray text, subtle hover background, icon + text labels
- Copy button shows brief "Copied!" feedback on success

**Style cues:** White background, generous padding (24px), muted secondary buttons, readable typography, success state for copy action (green checkmark).

**Constraints:** Min-height 120px, scrollable text area for long transcripts.

---

<!-- Component: Backend Toggle -->
Design a compact segmented control toggle for switching between local and cloud transcription backends.

- Two-option toggle: "Local" and "Cloud" labels
- Pill-shaped container with subtle border, compact size (fits in header)
- **Selected state:** Filled blue background (#3b82f6), white text
- **Unselected state:** Transparent background, gray text (#6b7280)
- Smooth sliding indicator animation between options
- Small icon before each label: server icon for Local, cloud icon for Cloud

**Style cues:** Subtle toggle appearance, doesn't dominate header, muted when not focused, keyboard-accessible with visible focus ring, 150ms transition.

---

<!-- Component: Error States -->
Design three error message panel variants for different failure scenarios in the recording flow.

- **Mic Permission Denied:**
  - Warning icon (orange) + "Microphone access required" heading
  - Body text: "Allow microphone access in your browser settings to record audio."
  - Link or button: "How to enable" with external link indicator

- **Backend Unavailable:**
  - Server icon (gray) + "Local server not running" heading
  - Code block showing terminal command: `uv run python -m src.http_server`
  - Secondary button: "Switch to Cloud" to change backend toggle

- **Processing Failed:**
  - Error icon (red) + "Transcription failed" heading
  - Body text: "Something went wrong. Your audio has been preserved."
  - Two buttons: "Download Audio" (secondary) and "Try Again" (primary)

**Style cues:** Rounded card container, left-aligned icon + text layout, warning colors (orange #f59e0b, red #ef4444), actionable buttons, dismissible X button in corner, appears below transcript panel area.
