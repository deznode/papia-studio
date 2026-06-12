import { useCallback, useState } from "react";

import {
  checkBackendHealth,
  getLoopbackHeaders,
  getTranscribeUrl,
  type ASRErrorType,
  type TranscribeResponse,
} from "@/lib/asr";

interface UseTranscribeResult {
  /** The transcription result */
  transcript: TranscribeResponse | null;
  /** Whether transcription is in progress */
  isLoading: boolean;
  /** Error type if transcription failed */
  error: ASRErrorType | null;
  /** The audio blob that failed (for retry/download) */
  failedAudioBlob: Blob | null;
  /** Send audio for transcription */
  transcribe: (audioBlob: Blob) => Promise<TranscribeResponse | null>;
  /** Retry transcription with the failed audio */
  retry: () => Promise<TranscribeResponse | null>;
  /** Clear transcript and error state */
  clear: () => void;
}

/**
 * Hook for sending audio to the transcription backend.
 *
 * Usage:
 * ```tsx
 * const { transcript, isLoading, error, transcribe } = useTranscribe();
 *
 * const handleTranscribe = async (blob: Blob) => {
 *   const result = await transcribe(blob);
 *   if (result) {
 *     console.log('Transcript:', result.text);
 *   }
 * };
 * ```
 */
export function useTranscribe(): UseTranscribeResult {
  const [transcript, setTranscript] = useState<TranscribeResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ASRErrorType | null>(null);
  const [failedAudioBlob, setFailedAudioBlob] = useState<Blob | null>(null);

  /**
   * Send audio blob to the transcription backend.
   */
  const transcribe = useCallback(
    async (audioBlob: Blob): Promise<TranscribeResponse | null> => {
      setIsLoading(true);
      setError(null);
      setTranscript(null);

      try {
        // Check if backend is available first
        const isHealthy = await checkBackendHealth();
        if (!isHealthy) {
          setError("server-unavailable");
          setFailedAudioBlob(audioBlob);
          setIsLoading(false);
          return null;
        }

        // Prepare form data
        const formData = new FormData();
        formData.append("audio", audioBlob, "recording.webm");

        // In the desktop shell, carry the loopback bearer token; `{}` in a browser
        // tab (ADR-0027). Do NOT set Content-Type — let fetch keep the multipart boundary.
        const authHeaders = await getLoopbackHeaders();

        // Send to backend
        const response = await fetch(getTranscribeUrl(), {
          method: "POST",
          body: formData,
          headers: authHeaders,
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          console.error("Transcription error:", errorData);
          setError("processing-failed");
          setFailedAudioBlob(audioBlob);
          setIsLoading(false);
          return null;
        }

        const result: TranscribeResponse = await response.json();
        setTranscript(result);
        setFailedAudioBlob(null);
        setIsLoading(false);
        return result;
      } catch (err) {
        console.error("Transcription failed:", err);

        // Determine error type
        if (
          err instanceof TypeError &&
          err.message.includes("Failed to fetch")
        ) {
          setError("server-unavailable");
        } else {
          setError("processing-failed");
        }

        setFailedAudioBlob(audioBlob);
        setIsLoading(false);
        return null;
      }
    },
    []
  );

  /**
   * Retry transcription with the previously failed audio.
   */
  const retry = useCallback(async (): Promise<TranscribeResponse | null> => {
    if (!failedAudioBlob) {
      return null;
    }
    return transcribe(failedAudioBlob);
  }, [failedAudioBlob, transcribe]);

  /**
   * Clear transcript and error state.
   */
  const clear = useCallback((): void => {
    setTranscript(null);
    setError(null);
    setFailedAudioBlob(null);
  }, []);

  return {
    transcript,
    isLoading,
    error,
    failedAudioBlob,
    transcribe,
    retry,
    clear,
  };
}
