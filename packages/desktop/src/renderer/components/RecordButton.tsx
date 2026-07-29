import { ReactElement } from "react";

type TranscriptionState = "idle" | "recording" | "transcribing";

interface RecordButtonProps {
  state: TranscriptionState;
  onClick: () => void;
  disabled?: boolean;
}

export function RecordButton({
  state,
  onClick,
  disabled,
}: RecordButtonProps): ReactElement {
  const baseClasses = `
    no-drag
    px-8 py-4
    text-lg font-semibold
    border-none rounded-full
    cursor-pointer
    transition-all duration-300 ease-out
    flex items-center gap-3
    min-w-[200px] justify-center
  `;

  const stateClasses = {
    idle: "bg-gradient-to-br from-primary to-primary-dark text-navy-dark hover:scale-105 hover:shadow-[0_8px_25px_rgba(79,195,247,0.4)]",
    recording:
      "bg-gradient-to-br from-recording to-recording-dark text-white animate-[pulse_1.5s_infinite]",
    transcribing:
      "bg-gradient-to-br from-transcribing to-transcribing-dark text-navy-dark cursor-wait",
  };

  const disabledClasses = disabled
    ? "opacity-70 cursor-not-allowed hover:scale-100"
    : "";

  const renderIcon = () => {
    switch (state) {
      case "idle":
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5z" />
            <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
          </svg>
        );
      case "recording":
        return (
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <rect x="6" y="6" width="12" height="12" rx="2" />
          </svg>
        );
      case "transcribing":
        return (
          <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        );
    }
  };

  const renderLabel = () => {
    switch (state) {
      case "idle":
        return "Start Recording";
      case "recording":
        return "Stop Recording";
      case "transcribing":
        return "Transcribing...";
    }
  };

  return (
    <button
      className={`${baseClasses} ${stateClasses[state]} ${disabledClasses}`}
      onClick={onClick}
      disabled={disabled}
    >
      {renderIcon()}
      {renderLabel()}
    </button>
  );
}
