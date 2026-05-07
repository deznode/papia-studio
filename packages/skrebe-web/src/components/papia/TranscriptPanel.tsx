"use client";

import * as React from "react";
import { Copy, Download, RotateCcw, Check, FileText } from "lucide-react";

import { cn, downloadBlob, getRecordingFilename } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

interface TranscriptPanelProps {
  /** The transcribed text */
  transcript: string | null;
  /** The audio blob for download */
  audioBlob: Blob | null;
  /** Callback when user wants to record again */
  onTryAgain: () => void;
  /** Callback to create a bundle from the transcript and open it in the editor */
  onOpenInEditor?: () => void;
  /** When true, the Open in Editor button is disabled (handler is in flight) */
  isOpeningInEditor?: boolean;
  /** Whether to show empty state */
  isEmpty?: boolean;
  className?: string;
}

/**
 * Transcript display panel.
 *
 * Features:
 * - "TRANSCRIPT" header with Skrebe design system styling
 * - Empty state placeholder
 * - Copy to clipboard with feedback
 * - Download audio file
 * - Try again button
 */
export function TranscriptPanel({
  transcript,
  audioBlob,
  onTryAgain,
  onOpenInEditor,
  isOpeningInEditor = false,
  isEmpty = false,
  className,
}: TranscriptPanelProps): React.JSX.Element | null {
  const [copied, setCopied] = React.useState(false);

  async function handleCopy(): Promise<void> {
    if (!transcript) return;

    try {
      await navigator.clipboard.writeText(transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  }

  function handleDownload(): void {
    if (!audioBlob) return;
    downloadBlob(audioBlob, getRecordingFilename());
  }

  const showContent = transcript || isEmpty;

  if (!showContent) {
    return null;
  }

  return (
    <Card
      className={cn(
        "w-full max-w-[600px] rounded-lg border-border bg-card p-4 shadow-sm",
        className
      )}
      role="region"
      aria-label="Transcript"
      aria-live="polite"
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[10px] font-bold tracking-[0.2em] text-foreground-faint uppercase">
          TRANSCRIPT
        </h2>
        {copied && (
          <span className="flex items-center gap-1 text-xs font-medium text-success">
            <Check className="h-3 w-3" />
            Copied!
          </span>
        )}
      </div>

      {/* Transcript text */}
      <div className="min-h-[120px] leading-relaxed text-foreground">
        {transcript ? (
          <p className="text-[15px]">{transcript}</p>
        ) : (
          <p className="text-foreground-faint italic">
            Start speaking to see transcript...
          </p>
        )}
      </div>

      {/* Action buttons */}
      {transcript && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {onOpenInEditor && (
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenInEditor}
              disabled={isOpeningInEditor}
            >
              <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
              Open in Editor
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            disabled={copied}
            aria-label={
              copied ? "Copied to clipboard" : "Copy transcript to clipboard"
            }
          >
            {copied ? (
              <Check className="mr-2 h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            {copied ? "Copied" : "Copy"}
          </Button>

          {audioBlob && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDownload}
              aria-label="Download audio recording"
            >
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Download Audio
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={onTryAgain}
            aria-label="Record again"
          >
            <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      )}
    </Card>
  );
}
