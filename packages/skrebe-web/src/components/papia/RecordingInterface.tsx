"use client";

import * as React from "react";

import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { useAudioAnalysis } from "@/hooks/useAudioAnalysis";
import { useTranscribe } from "@/hooks/useTranscribe";
import {
  setBackendMode,
  type ASRErrorType,
  type RecordingState,
} from "@/lib/asr";
import { useStorageAdapter } from "@/components/storage/StorageModeProvider";
import { buildTranscriptBundleInput } from "@/lib/papia/transcript-to-bundle";

import { AudioVisualizer } from "./AudioVisualizer";
import { ErrorState } from "./ErrorState";
import { RecordButton } from "./RecordButton";
import { RecordingTimer } from "./RecordingTimer";
import { TranscriptPanel } from "./TranscriptPanel";

/** Screen reader announcements for each recording state */
const ANNOUNCEMENTS: Partial<Record<RecordingState, string>> = {
  recording: "Recording started",
  processing: "Recording stopped, transcribing audio",
  complete: "Transcription complete",
};

/** Error-specific announcements */
const ERROR_ANNOUNCEMENTS: Record<ASRErrorType, string> = {
  "mic-denied": "Error: microphone access denied",
  "server-unavailable": "Error: transcription service unavailable",
  "processing-failed": "Error: transcription failed",
};

/**
 * Main recording interface for Papia ASR.
 *
 * Manages the recording state machine:
 * initial -> starting -> recording -> processing -> complete
 *                                 \-> error
 */
export function RecordingInterface(): React.JSX.Element {
  const {
    isRecording,
    audioBlob,
    error: recorderError,
    stream,
    startRecording,
    stopRecording,
    clearAudio,
  } = useAudioRecorder();

  const { frequencyData, startAnalysis, stopAnalysis } = useAudioAnalysis({
    barCount: 16,
    updateInterval: 50,
  });

  const {
    transcript,
    isLoading: isTranscribing,
    error: transcribeError,
    transcribe,
    clear: clearTranscript,
  } = useTranscribe();

  const [isStarting, setIsStarting] = React.useState(false);
  const [showError, setShowError] = React.useState(false);

  const router = useRouter();
  const adapter = useStorageAdapter();
  const [isOpening, setIsOpening] = React.useState(false);

  const currentError: ASRErrorType | null =
    recorderError || transcribeError || null;

  /** Reset all state for a fresh recording session */
  const resetState = React.useCallback(() => {
    setShowError(false);
    clearAudio();
    clearTranscript();
  }, [clearAudio, clearTranscript]);

  /** Create a target-only bundle from the transcript and navigate to the editor. */
  const handleOpenInEditor = React.useCallback(async () => {
    if (!transcript?.text || isOpening) return;
    setIsOpening(true);
    try {
      const input = buildTranscriptBundleInput(transcript.text);
      const bundle = await adapter.create(input);
      router.push(`/editor/${bundle.meta.id}`);
      // Don't reset isOpening — the route is changing, component will unmount.
    } catch (err) {
      console.error("Open in Editor failed:", err);
      toast.error("Couldn't create bundle. Try again.");
      setIsOpening(false);
    }
  }, [adapter, router, transcript?.text, isOpening]);

  // Show error panel when error occurs
  React.useEffect(() => {
    if (currentError) {
      setShowError(true);
    }
  }, [currentError]);

  // Derive recording state from hook states
  const recordingState: RecordingState = React.useMemo(() => {
    if (recorderError || transcribeError) return "error";
    if (transcript) return "complete";
    if (isTranscribing) return "processing";
    if (isRecording) return "recording";
    if (isStarting) return "starting";
    return "initial";
  }, [
    isRecording,
    isStarting,
    isTranscribing,
    transcript,
    recorderError,
    transcribeError,
  ]);

  // Start/stop audio analysis when stream changes
  React.useEffect(() => {
    if (stream && isRecording) {
      startAnalysis(stream);
    } else {
      stopAnalysis();
    }
  }, [stream, isRecording, startAnalysis, stopAnalysis]);

  // Handle button click based on current state
  const handleButtonClick = React.useCallback(async () => {
    switch (recordingState) {
      case "initial":
        setIsStarting(true);
        try {
          await startRecording();
        } finally {
          setIsStarting(false);
        }
        break;

      case "recording":
        const blob = await stopRecording();
        if (blob) {
          await transcribe(blob);
        }
        break;

      case "complete":
      case "error":
        // Reset for new recording
        clearAudio();
        clearTranscript();
        break;

      default:
        // Do nothing for starting/processing states
        break;
    }
  }, [
    recordingState,
    startRecording,
    stopRecording,
    transcribe,
    clearAudio,
    clearTranscript,
  ]);

  // Handle keyboard shortcuts
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Space or Enter to start/stop
      if (e.code === "Space" || e.code === "Enter") {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement
        ) {
          return; // Don't interfere with form inputs
        }
        e.preventDefault();
        handleButtonClick();
      }

      // Escape to cancel
      if (e.code === "Escape" && isRecording) {
        e.preventDefault();
        stopRecording(); // Cancel without transcribing
        clearAudio();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleButtonClick, isRecording, stopRecording, clearAudio]);

  // Screen reader announcements
  const [announcement, setAnnouncement] = React.useState("");

  React.useEffect(() => {
    if (recordingState === "error" && currentError) {
      setAnnouncement(ERROR_ANNOUNCEMENTS[currentError]);
    } else {
      const message = ANNOUNCEMENTS[recordingState];
      if (message) setAnnouncement(message);
    }
  }, [recordingState, currentError]);

  return (
    <div className="flex flex-col items-center gap-6 px-6 py-12">
      {/* Screen reader announcements */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcement}
      </div>

      {/* Recording hint */}
      <p id="recording-hint" className="sr-only">
        Press Space or Enter to start recording. Press Escape to cancel.
      </p>

      {/* Audio visualizer */}
      <AudioVisualizer
        frequencyData={frequencyData}
        isRecording={isRecording}
        className="w-full max-w-[400px]"
      />

      {/* Recording timer - only show during recording */}
      {(isRecording || recordingState === "processing") && (
        <RecordingTimer isRecording={isRecording} />
      )}

      {/* Record button */}
      <RecordButton
        state={recordingState}
        onClick={handleButtonClick}
        aria-describedby="recording-hint"
      />

      {/* Keyboard hints (visible) */}
      {(recordingState === "initial" || recordingState === "recording") && (
        <p className="text-center text-xs text-foreground-faint">
          {recordingState === "recording"
            ? "Press Space or Enter to stop • Esc to cancel"
            : "Press Space or Enter to start recording"}
        </p>
      )}

      {/* Error state */}
      {showError && currentError && (
        <ErrorState
          errorType={currentError}
          audioBlob={audioBlob}
          onRetry={resetState}
          onSwitchToCloud={() => {
            setBackendMode("cloud");
            resetState();
            window.location.reload();
          }}
          onDismiss={resetState}
        />
      )}

      {/* Transcript panel */}
      {!showError && (
        <TranscriptPanel
          transcript={transcript?.text ?? null}
          audioBlob={audioBlob}
          onTryAgain={handleButtonClick}
          onOpenInEditor={handleOpenInEditor}
          isOpeningInEditor={isOpening}
          isEmpty={recordingState === "initial"}
        />
      )}
    </div>
  );
}
