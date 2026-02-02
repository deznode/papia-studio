'use client';

import * as React from 'react';

import { useAudioRecorder } from '@/hooks/useAudioRecorder';
import { useAudioAnalysis } from '@/hooks/useAudioAnalysis';
import { useTranscribe } from '@/hooks/useTranscribe';
import type { RecordingState } from '@/lib/asr';

import { setBackendMode, type ASRErrorType } from '@/lib/asr';

import { AudioVisualizer } from './AudioVisualizer';
import { ErrorState } from './ErrorState';
import { RecordButton } from './RecordButton';
import { RecordingTimer } from './RecordingTimer';
import { TranscriptPanel } from './TranscriptPanel';

/**
 * Main recording interface for Papia ASR.
 *
 * Manages the recording state machine:
 * initial -> starting -> recording -> processing -> complete
 *                                 \-> error
 */
export function RecordingInterface() {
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

  // Determine current error type
  const currentError: ASRErrorType | null = recorderError || transcribeError || null;

  // Show error panel when error occurs
  React.useEffect(() => {
    if (currentError) {
      setShowError(true);
    }
  }, [currentError]);

  // Derive recording state from hook states
  const recordingState: RecordingState = React.useMemo(() => {
    if (recorderError || transcribeError) return 'error';
    if (transcript) return 'complete';
    if (isTranscribing) return 'processing';
    if (isRecording) return 'recording';
    if (isStarting) return 'starting';
    return 'initial';
  }, [isRecording, isStarting, isTranscribing, transcript, recorderError, transcribeError]);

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
      case 'initial':
        setIsStarting(true);
        try {
          await startRecording();
        } finally {
          setIsStarting(false);
        }
        break;

      case 'recording':
        const blob = await stopRecording();
        if (blob) {
          await transcribe(blob);
        }
        break;

      case 'complete':
      case 'error':
        // Reset for new recording
        clearAudio();
        clearTranscript();
        break;

      default:
        // Do nothing for starting/processing states
        break;
    }
  }, [recordingState, startRecording, stopRecording, transcribe, clearAudio, clearTranscript]);

  // Handle keyboard shortcuts
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Space or Enter to start/stop
      if (e.code === 'Space' || e.code === 'Enter') {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
          return; // Don't interfere with form inputs
        }
        e.preventDefault();
        handleButtonClick();
      }

      // Escape to cancel
      if (e.code === 'Escape' && isRecording) {
        e.preventDefault();
        stopRecording(); // Cancel without transcribing
        clearAudio();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleButtonClick, isRecording, stopRecording, clearAudio]);

  // Screen reader announcements
  const [announcement, setAnnouncement] = React.useState('');

  React.useEffect(() => {
    switch (recordingState) {
      case 'recording':
        setAnnouncement('Recording started');
        break;
      case 'processing':
        setAnnouncement('Recording stopped, transcribing audio');
        break;
      case 'complete':
        setAnnouncement('Transcription complete');
        break;
      case 'error':
        if (recorderError === 'mic-denied') {
          setAnnouncement('Error: microphone access denied');
        } else if (transcribeError === 'server-unavailable') {
          setAnnouncement('Error: transcription service unavailable');
        } else {
          setAnnouncement('Error: transcription failed');
        }
        break;
    }
  }, [recordingState, recorderError, transcribeError]);

  return (
    <div className="flex flex-col items-center gap-6 py-12 px-6">
      {/* Screen reader announcements */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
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
      {(isRecording || recordingState === 'processing') && (
        <RecordingTimer isRecording={isRecording} />
      )}

      {/* Record button */}
      <RecordButton
        state={recordingState}
        onClick={handleButtonClick}
        aria-describedby="recording-hint"
      />

      {/* Keyboard hints (visible) */}
      {(recordingState === 'initial' || recordingState === 'recording') && (
        <p className="text-xs text-foreground-faint text-center">
          {recordingState === 'recording'
            ? 'Press Space or Enter to stop • Esc to cancel'
            : 'Press Space or Enter to start recording'}
        </p>
      )}

      {/* Error state */}
      {showError && currentError && (
        <ErrorState
          errorType={currentError}
          audioBlob={audioBlob}
          onRetry={() => {
            setShowError(false);
            clearAudio();
            clearTranscript();
          }}
          onSwitchToCloud={() => {
            setBackendMode('cloud');
            setShowError(false);
            clearAudio();
            clearTranscript();
            // Reload to pick up new backend
            window.location.reload();
          }}
          onDismiss={() => {
            setShowError(false);
            clearAudio();
            clearTranscript();
          }}
        />
      )}

      {/* Transcript panel */}
      {!showError && (
        <TranscriptPanel
          transcript={transcript?.text ?? null}
          audioBlob={audioBlob}
          onTryAgain={handleButtonClick}
          isEmpty={recordingState === 'initial'}
        />
      )}
    </div>
  );
}
