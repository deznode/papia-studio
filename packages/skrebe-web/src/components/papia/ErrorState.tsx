'use client';

import * as React from 'react';
import { AlertTriangle, Server, X, ExternalLink } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import type { ASRErrorType } from '@/lib/asr';

interface ErrorStateProps {
  /** Type of error to display */
  errorType: ASRErrorType;
  /** Audio blob for download (processing-failed only) */
  audioBlob?: Blob | null;
  /** Callback when "Try Again" or "Retry" is clicked */
  onRetry: () => void;
  /** Callback when "Switch to Cloud" is clicked */
  onSwitchToCloud?: () => void;
  /** Callback to dismiss the error */
  onDismiss: () => void;
  /** Additional class names */
  className?: string;
}

/**
 * Error state cards for different failure scenarios.
 *
 * Three variants per Stitch design:
 * 1. mic-denied: Orange icon, instructions to enable microphone
 * 2. server-unavailable: Gray icon, terminal command, cloud switch option
 * 3. processing-failed: Red icon, preserve audio, download + retry
 */
export function ErrorState({
  errorType,
  audioBlob,
  onRetry,
  onSwitchToCloud,
  onDismiss,
  className,
}: ErrorStateProps) {
  const handleDownload = () => {
    if (!audioBlob) return;

    const url = URL.createObjectURL(audioBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `recording-${new Date().toISOString().slice(0, 10)}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Card
      className={cn(
        'w-full max-w-[500px] p-4 relative',
        // Border color based on error type
        errorType === 'mic-denied' && 'border-l-4 border-l-warning',
        errorType === 'server-unavailable' && 'border-l-4 border-l-foreground-muted',
        errorType === 'processing-failed' && 'border-l-4 border-l-destructive',
        className
      )}
      role="alert"
    >
      {/* Dismiss button */}
      <button
        onClick={onDismiss}
        className="absolute top-3 right-3 p-1 text-foreground-faint hover:text-foreground hover:bg-background-tertiary rounded-md transition-colors"
        aria-label="Dismiss error"
      >
        <X className="h-4 w-4" />
      </button>

      {/* Microphone Permission Denied */}
      {errorType === 'mic-denied' && (
        <div className="pr-8">
          <div className="flex items-start gap-3 mb-3">
            <div className="p-2 bg-warning/10 rounded-full">
              <AlertTriangle className="h-5 w-5 text-warning" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Microphone access required</h3>
              <p className="text-sm text-foreground-muted mt-1">
                To transcribe your Kriolu speech, please enable microphone permissions in your browser settings.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-4">
            <a
              href="https://support.google.com/chrome/answer/2693767"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-sm text-primary hover:underline"
            >
              How to enable
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {/* Backend Unavailable */}
      {errorType === 'server-unavailable' && (
        <div className="pr-8">
          <div className="flex items-start gap-3 mb-3">
            <div className="p-2 bg-foreground-faint/10 rounded-full">
              <Server className="h-5 w-5 text-foreground-muted" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Local server not running</h3>
              <p className="text-sm text-foreground-muted mt-1">
                The backend service is unavailable. Please start the server using your terminal or switch to our cloud-based processing.
              </p>
            </div>
          </div>

          {/* Terminal command */}
          <div className="bg-background-tertiary border border-border rounded-md p-3 font-mono text-sm mt-3">
            <code className="text-foreground">$ uv run python -m src.http_server</code>
          </div>

          <div className="flex items-center gap-2 mt-4">
            {onSwitchToCloud && (
              <Button onClick={onSwitchToCloud}>
                Switch to Cloud
              </Button>
            )}
            <Button variant="secondary" onClick={onRetry}>
              Check Status
            </Button>
          </div>
        </div>
      )}

      {/* Processing Failed */}
      {errorType === 'processing-failed' && (
        <div className="pr-8">
          <div className="flex items-start gap-3 mb-3">
            <div className="p-2 bg-destructive/10 rounded-full">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">Transcription failed</h3>
              <p className="text-sm text-foreground-muted mt-1">
                Something went wrong while processing the audio. Your recording has been preserved and is ready for download if you wish to try transcribing it later.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 mt-4">
            <Button onClick={onRetry}>
              Try Again
            </Button>
            {audioBlob && (
              <Button variant="secondary" onClick={handleDownload}>
                Download Audio
              </Button>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
