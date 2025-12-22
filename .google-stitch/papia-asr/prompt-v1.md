<!-- Layout: Papia ASR Desktop -->
Design a modern desktop speech recognition app for transcribing Cape Verdean Kriolu audio.

- Full-height dark gradient background transitioning from deep navy (#1a1a2e) to lighter navy (#16213e)
- Centered vertical layout with header at top, main content area in middle, footer at bottom
- Header includes app title "Papia ASR" and subtitle, serves as macOS window drag region
- Main area contains record button, audio waveform visualization, error banner, and transcript panel
- Footer displays system info ("Brava dialect • mlx-whisper on Apple Silicon")

**Style cues:** Dark mode, glassmorphism panels, cyan accent (#4fc3f7), smooth transitions, macOS-native feel, minimal and focused interface.

**Constraints:** Desktop viewport (1200x800), single-page layout, vertically centered content.

---

<!-- Component: Header -->
Design an app header for a speech recognition desktop application.

- App title "Papia ASR" in large cyan (#4fc3f7) bold text, centered
- Subtitle "Cape Verdean Kriolu Speech Recognition" in muted gray (#90a4ae) below title
- Generous top padding for macOS title bar integration
- Full-width background matching app gradient

**Style cues:** Clean typography, -apple-system font stack, letter-spacing on title, draggable region indicator.

---

<!-- Component: Record Button -->
Design a prominent recording button with three visual states for a speech-to-text app.

- Large pill-shaped button (50px border radius) with bold text
- Idle state: Cyan gradient background (#4fc3f7 to #29b6f6), dark text, microphone icon + "Start Recording"
- Recording state: Red gradient (#ef5350 to #e53935), pulsing glow animation, stop icon + "Stop Recording"
- Transcribing state: Orange/amber gradient (#ffb74d to #ffa726), spinner icon + "Transcribing...", disabled appearance
- Hover effect: Scale up 1.05x with glowing shadow

**Style cues:** High contrast, clear state feedback, smooth 300ms transitions, accessible touch target.

---

<!-- Component: Waveform Visualizer -->
Design an audio waveform visualization container for a speech recognition app.

- Horizontal bar container with rounded corners (16px radius)
- Glass effect background (white at 5% opacity with backdrop blur)
- Subtle border (white at 10% opacity)
- Contains array of vertical bars representing audio amplitude
- Time indicators at left (0:00) and right (--:--)
- Static placeholder state shows decorative wave pattern

**Style cues:** Frosted glass panel, animated bars during recording (red tint), placeholder text when inactive, 96px height.

---

<!-- Component: Transcript Panel -->
Design a transcript display panel for showing speech-to-text results.

- Card container with glass morphism effect (white 5% opacity, backdrop blur)
- Rounded corners (16px) with subtle white border
- Section header "Transcript" in cyan (#4fc3f7) with medium weight
- Large scrollable text area with light gray (#e0e0e0) text
- Empty state message: "Record audio to see transcription here."
- Pre-wrap text formatting for multi-line transcripts

**Style cues:** 800px max-width, 200px min-height, generous padding (1.5rem), line-height 1.8 for readability.

---

<!-- Component: Error Banner -->
Design a dismissible error notification banner for a desktop app.

- Semi-transparent red background (rgba red at 20% opacity)
- Red border and red text (#ef5350)
- Rounded corners (8px)
- Error message text centered
- Optional dismiss button (X icon) on right side
- Conditionally visible only when error state exists

**Style cues:** Attention-grabbing but not intrusive, max-width 600px, centered placement, fade-in animation.
