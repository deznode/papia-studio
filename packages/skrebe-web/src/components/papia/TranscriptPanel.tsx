'use client';

import * as React from 'react';
import { Copy, Download, RotateCcw, Check } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

interface TranscriptPanelProps {
  /** The transcribed text */
  transcript: string | null;
  /** The audio blob for download */
  audioBlob: Blob | null;
  /** Callback when user wants to record again */
  onTryAgain: () => void;
  /** Whether to show empty state */
  isEmpty?: boolean;
  className?: string;
}

/**
 * Transcript display panel with Kriolu labels.
 *
 * Features:
 * - "TRASNKRISON" header (Kriolu for "Transcription")
 * - Empty state with Kriolu placeholder
 * - Copy to clipboard with feedback
 * - Download audio file
 * - Try again button
 */
export function TranscriptPanel({
  transcript,
  audioBlob,
  onTryAgain,
  isEmpty = false,
  className,
}: TranscriptPanelProps) {
  const [copied, setCopied] = React.useState(false);

  const handleCopy = async () => {
    if (!transcript) return;

    try {
      await navigator.clipboard.writeText(transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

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

  const showContent = transcript || isEmpty;

  if (!showContent) {
    return null;
  }

  return (
    <Card
      className={cn('w-full max-w-[600px] rounded-xl border-[#e5e7eb] p-4', className)}
      role="region"
      aria-label="Transcript"
      aria-live="polite"
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-foreground-muted">
          TRASNKRISON
        </h2>
        {copied && (
          <span className="flex items-center gap-1 text-xs font-medium text-success animate-in fade-in zoom-in duration-200">
            <Check className="h-3 w-3" />
            Kopiadu!
          </span>
        )}
      </div>

      {/* Transcript text */}
      <div className="min-h-[120px] text-foreground leading-relaxed">
        {transcript ? (
          <p className="text-[15px]">{transcript}</p>
        ) : (
          <p className="text-foreground-faint italic">
            Kumesa papia pa odja trasnkrison...
          </p>
        )}
      </div>

      {/* Action buttons */}
      {transcript && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            disabled={copied}
            aria-label={copied ? 'Copied to clipboard' : 'Copy transcript to clipboard'}
          >
            {copied ? (
              <Check className="mr-2 h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            {copied ? 'Kopiadu' : 'Kopia'}
          </Button>

          {audioBlob && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDownload}
              aria-label="Download audio recording"
            >
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Báxa Audio
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={onTryAgain}
            aria-label="Record again"
          >
            <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
            Tenta di novu
          </Button>
        </div>
      )}
    </Card>
  );
}
