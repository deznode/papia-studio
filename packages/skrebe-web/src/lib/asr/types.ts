/**
 * ASR Types for Papia speech recognition
 */

/**
 * Recording lifecycle states for the RecordButton component
 */
export type RecordingState =
  | 'initial'     // Ready to record
  | 'starting'    // Requesting mic permission
  | 'recording'   // Actively recording
  | 'processing'  // Sending to backend
  | 'complete'    // Transcript received
  | 'error';      // Something went wrong

/**
 * Response from the transcription API
 */
export interface TranscribeResponse {
  text: string;
  language: string;
  duration?: number;
}

/**
 * Health check response from the backend
 */
export interface HealthResponse {
  status: 'ok' | 'error';
  model: string;
  device: 'mps' | 'cuda' | 'cpu';
  version: string;
}

/**
 * Error response from the backend
 */
export interface ErrorResponse {
  error: string;
  message: string;
}

/**
 * Backend mode for inference
 */
export type BackendMode = 'local' | 'cloud';

/**
 * Error types that can occur during recording/transcription
 */
export type ASRErrorType =
  | 'mic-denied'         // Microphone permission denied
  | 'server-unavailable' // Backend not running
  | 'processing-failed'; // Transcription failed
