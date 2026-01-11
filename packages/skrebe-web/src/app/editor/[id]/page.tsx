'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { DocumentBundle } from '@papia-asr/text-core';
import { loadBundle, saveBundle } from '@/lib/storage/bundles';
import { SplitView } from '@/components/SplitView';
import { ExportButton } from '@/components/ExportButton';
import { SaveIndicator } from '@/components/SaveIndicator';
import { useAutosave } from '@/hooks/useAutosave';
import { useAnnotations } from '@/hooks/useAnnotations';
import { Button } from '@/components/ui/Button';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { Spinner } from '@/components/ui/Spinner';

export default function EditorPage() {
  const params = useParams();
  const router = useRouter();
  const [bundle, setBundle] = useState<DocumentBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load bundle on mount
  useEffect(() => {
    const load = async () => {
      const id = params.id as string;

      try {
        const loaded = await loadBundle(id);

        if (!loaded) {
          setError('Bundle not found');
          setLoading(false);
          return;
        }

        setBundle(loaded);
      } catch (err) {
        console.error('Failed to load bundle:', err);
        setError('Failed to load bundle');
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [params.id]);

  // Autosave hook
  const { status: saveStatus } = useAutosave({
    data: bundle,
    onSave: async (data) => {
      if (data) {
        await saveBundle(data);
      }
    },
    delay: 500,
    enabled: bundle !== null,
  });

  // Handle target text changes
  const handleTargetChange = useCallback((text: string) => {
    setBundle(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        target: {
          ...prev.target,
          text,
        },
      };
    });
  }, []);

  // Quality checks with annotations
  const { annotations, summary, isChecking, runChecks } = useAnnotations(
    bundle?.source.text ?? '',
    bundle?.target.text ?? ''
  );

  // Loading state
  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <Spinner className="w-6 h-6" />
      </div>
    );
  }

  // Error state
  if (error || !bundle) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4 bg-background">
        <p className="text-destructive font-medium">{error || 'Bundle not found'}</p>
        <Button
          variant="secondary"
          onClick={() => router.push('/')}
        >
          Back to Home
        </Button>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="h-14 flex items-center justify-between px-4 border-b border-border bg-background shrink-0 z-10">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => router.push('/')}
            title="Back to Documents"
          >
            <ArrowLeft className="w-5 h-5 text-foreground-muted" />
          </Button>
          <div className="flex flex-col">
            <h1 className="text-sm font-semibold text-foreground truncate max-w-md">
              {bundle.meta.title}
            </h1>
            <span className="text-xs text-foreground-muted">
              Last edited {new Date(bundle.meta.updatedAt).toLocaleTimeString()}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <SaveIndicator status={saveStatus} />
          <div className="h-4 w-px bg-border" />
          <Button
            variant="secondary"
            size="sm"
            onClick={runChecks}
            disabled={isChecking}
            className="gap-2"
          >
            {isChecking ? (
              <Spinner className="w-4 h-4" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>Check my Kriolu</span>
            {summary && summary.total > 0 && (
              <span
                className={`ml-1 px-1.5 py-0.5 rounded-full text-xs font-medium ${
                  summary.errors > 0
                    ? 'bg-destructive/10 text-destructive'
                    : summary.warnings > 0
                    ? 'bg-warning/10 text-warning-foreground'
                    : 'bg-primary/10 text-primary'
                }`}
              >
                {summary.total}
              </span>
            )}
          </Button>
          <div className="h-4 w-px bg-border" />
          <ExportButton bundle={bundle} />
        </div>
      </header>

      {/* Split View Editor */}
      <SplitView
        bundle={bundle}
        onTargetChange={handleTargetChange}
        annotations={annotations}
      />
    </div>
  );
}
