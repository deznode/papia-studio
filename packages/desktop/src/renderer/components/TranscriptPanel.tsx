import { ReactElement } from "react";

interface TranscriptPanelProps {
  transcript: string;
}

export function TranscriptPanel({
  transcript,
}: TranscriptPanelProps): ReactElement {
  const hasTranscript = transcript.length > 0;

  return (
    <div
      className="
        w-full max-w-3xl
        bg-glass
        backdrop-blur-sm
        border border-glass-border
        rounded-2xl
        p-6
      "
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-primary font-medium flex items-center gap-2">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z" />
          </svg>
          Transcript
        </h2>
        {hasTranscript && (
          <div className="flex items-center gap-2">
            <button
              className="
                no-drag
                text-text-muted text-xs
                hover:text-text-primary
                transition-colors
                flex items-center gap-1
                px-2 py-1
                rounded
                hover:bg-glass
              "
              onClick={() => navigator.clipboard.writeText(transcript)}
            >
              <svg
                className="w-3.5 h-3.5"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" />
              </svg>
              Copy
            </button>
          </div>
        )}
      </div>
      <div
        className="
          text-text-primary
          text-lg
          leading-relaxed
          whitespace-pre-wrap
          min-h-[150px]
          max-h-[300px]
          overflow-y-auto
        "
      >
        {hasTranscript ? (
          transcript
        ) : (
          <span className="text-text-muted italic">
            Record audio to see transcription here.
          </span>
        )}
      </div>
    </div>
  );
}
