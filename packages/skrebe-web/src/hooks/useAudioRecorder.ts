import { useCallback, useRef, useState } from 'react';

import type { ASRErrorType } from '@/lib/asr';

interface UseAudioRecorderResult {
  /** Whether recording is currently in progress */
  isRecording: boolean;
  /** The recorded audio blob (available after stopRecording) */
  audioBlob: Blob | null;
  /** Error type if something went wrong */
  error: ASRErrorType | null;
  /** The active MediaStream (for audio analysis) */
  stream: MediaStream | null;
  /** Request microphone permission */
  requestPermission: () => Promise<boolean>;
  /** Start recording audio */
  startRecording: () => Promise<void>;
  /** Stop recording and return the audio blob */
  stopRecording: () => Promise<Blob | null>;
  /** Cancel recording without saving */
  cancelRecording: () => void;
  /** Clear the current audio blob */
  clearAudio: () => void;
}

/**
 * Hook for recording audio using the MediaRecorder API.
 *
 * Usage:
 * ```tsx
 * const { isRecording, audioBlob, startRecording, stopRecording } = useAudioRecorder();
 *
 * const handleClick = async () => {
 *   if (isRecording) {
 *     const blob = await stopRecording();
 *     // Use blob for transcription
 *   } else {
 *     await startRecording();
 *   }
 * };
 * ```
 */
export function useAudioRecorder(): UseAudioRecorderResult {
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<ASRErrorType | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  /**
   * Get the best supported MIME type for recording.
   * Prefer webm/opus for smaller files, fallback to wav.
   */
  const getMimeType = useCallback((): string => {
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
      'audio/wav',
    ];

    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }

    return 'audio/webm'; // Default fallback
  }, []);

  /**
   * Request microphone permission without starting recording.
   */
  const requestPermission = useCallback(async (): Promise<boolean> => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      // Stop all tracks immediately - we just wanted to check permission
      mediaStream.getTracks().forEach((track) => track.stop());
      setError(null);
      return true;
    } catch (err) {
      console.error('Microphone permission denied:', err);
      setError('mic-denied');
      return false;
    }
  }, []);

  /**
   * Start recording audio from the microphone.
   */
  const startRecording = useCallback(async (): Promise<void> => {
    // Clear previous state
    setError(null);
    setAudioBlob(null);
    chunksRef.current = [];

    try {
      // Request microphone access
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      setStream(mediaStream);

      // Create MediaRecorder with best supported format
      const mimeType = getMimeType();
      const recorder = new MediaRecorder(mediaStream, { mimeType });

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = (event) => {
        console.error('MediaRecorder error:', event);
        setError('processing-failed');
        setIsRecording(false);
      };

      // Store recorder reference
      mediaRecorderRef.current = recorder;

      // Start recording
      recorder.start(100); // Collect data every 100ms for visualizer
      setIsRecording(true);
    } catch (err) {
      console.error('Failed to start recording:', err);
      if (
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
      ) {
        setError('mic-denied');
      } else {
        setError('processing-failed');
      }
    }
  }, [getMimeType]);

  /**
   * Stop recording and return the audio blob.
   */
  const stopRecording = useCallback(async (): Promise<Blob | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      return audioBlob;
    }

    return new Promise((resolve) => {
      recorder.onstop = () => {
        // Stop all tracks
        stream?.getTracks().forEach((track) => track.stop());
        setStream(null);

        // Create blob from chunks
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });

        setAudioBlob(blob);
        setIsRecording(false);
        mediaRecorderRef.current = null;
        chunksRef.current = [];

        resolve(blob);
      };

      recorder.stop();
    });
  }, [audioBlob, stream]);

  /**
   * Cancel recording without saving the audio.
   */
  const cancelRecording = useCallback((): void => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }

    // Stop all tracks
    stream?.getTracks().forEach((track) => track.stop());
    setStream(null);

    // Clear state
    setIsRecording(false);
    setAudioBlob(null);
    mediaRecorderRef.current = null;
    chunksRef.current = [];
  }, [stream]);

  /**
   * Clear the current audio blob.
   */
  const clearAudio = useCallback((): void => {
    setAudioBlob(null);
    setError(null);
  }, []);

  return {
    isRecording,
    audioBlob,
    error,
    stream,
    requestPermission,
    startRecording,
    stopRecording,
    cancelRecording,
    clearAudio,
  };
}
