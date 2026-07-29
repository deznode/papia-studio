# Papia ASR — UI Kit

Recreation of the Papia recording interface — offline speech-to-text for Kriolu.

## Components

- `RecordingInterface.jsx` — full recording flow: idle → recording (red pulse) → transcribing → done. Shows the keyboard hint pattern (`Press Space or Enter…`), the timer, and the post-transcript actions (Suggest a fix / Copy / Open in Skrebe).
- `App.jsx` — minimal app shell (header + recording surface).

## Source

Derived from `packages/skrebe-web/src/components/RecordingInterface.tsx`.
