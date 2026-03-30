"use client";

import { AlertTriangle, Server, X, ExternalLink } from "lucide-react";

import { cn, downloadBlob, getRecordingFilename } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import type { ASRErrorType } from "@/lib/asr";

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
}: ErrorStateProps): React.JSX.Element {
  function handleDownload(): void {
    if (!audioBlob) return;
    downloadBlob(audioBlob, getRecordingFilename());
  }

  return (
    <Card
      className={cn(
        "relative w-full max-w-[500px] p-4",
        // Border color based on error type
        errorType === "mic-denied" && "border-l-4 border-l-warning",
        errorType === "server-unavailable" &&
          "border-l-4 border-l-foreground-muted",
        errorType === "processing-failed" && "border-l-4 border-l-destructive",
        className
      )}
      role="alert"
    >
      {/* Dismiss button */}
      <button
        onClick={onDismiss}
        className="absolute top-3 right-3 rounded-md p-1 text-foreground-faint transition-colors hover:bg-background-tertiary hover:text-foreground"
        aria-label="Dismiss error"
      >
        <X className="h-4 w-4" />
      </button>

      {/* Microphone Permission Denied */}
      {errorType === "mic-denied" && (
        <div className="pr-8">
          <div className="mb-3 flex items-start gap-3">
            <div className="rounded-full bg-warning/10 p-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">
                Microphone access required
              </h3>
              <p className="mt-1 text-sm text-foreground-muted">
                To transcribe your Kriolu speech, please enable microphone
                permissions in your browser settings.
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-2">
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
      {errorType === "server-unavailable" && (
        <div className="pr-8">
          <div className="mb-3 flex items-start gap-3">
            <div className="rounded-full bg-foreground-faint/10 p-2">
              <Server className="h-5 w-5 text-foreground-muted" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">
                Local server not running
              </h3>
              <p className="mt-1 text-sm text-foreground-muted">
                The backend service is unavailable. Please start the server
                using your terminal or switch to our cloud-based processing.
              </p>
            </div>
          </div>

          {/* Terminal command */}
          <div className="mt-3 rounded-md border border-border bg-background-tertiary p-3 font-mono text-sm">
            <code className="text-foreground">
              $ uv run python -m src.http_server
            </code>
          </div>

          <div className="mt-4 flex items-center gap-2">
            {onSwitchToCloud && (
              <Button onClick={onSwitchToCloud}>Switch to Cloud</Button>
            )}
            <Button variant="secondary" onClick={onRetry}>
              Check Status
            </Button>
          </div>
        </div>
      )}

      {/* Processing Failed */}
      {errorType === "processing-failed" && (
        <div className="pr-8">
          <div className="mb-3 flex items-start gap-3">
            <div className="rounded-full bg-destructive/10 p-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <h3 className="font-semibold text-foreground">
                Transcription failed
              </h3>
              <p className="mt-1 text-sm text-foreground-muted">
                Something went wrong while processing the audio. Your recording
                has been preserved and is ready for download if you wish to try
                transcribing it later.
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <Button onClick={onRetry}>Try Again</Button>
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
