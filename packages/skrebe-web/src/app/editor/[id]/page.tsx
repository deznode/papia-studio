'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { DocumentBundle } from '@papia-asr/text-core';
import { loadBundle, saveBundle } from '@/lib/storage/bundles';
import { SplitView } from '@/components/SplitView';
import { ExportButton } from '@/components/ExportButton';
import { SaveIndicator } from '@/components/SaveIndicator';
import { useAutosave } from '@/hooks/useAutosave';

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

  // Loading state
  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  // Error state
  if (error || !bundle) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-red-600">{error || 'Bundle not found'}</p>
        <button
          onClick={() => router.push('/')}
          className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700"
        >
          Back to Home
        </button>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b bg-white">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push('/')}
            className="text-gray-600 hover:text-gray-900 transition-colors"
          >
            ← Back
          </button>
          <h1 className="text-lg font-semibold truncate max-w-md">
            {bundle.meta.title}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <SaveIndicator status={saveStatus} />
          <ExportButton bundle={bundle} />
        </div>
      </header>

      {/* Split View Editor */}
      <SplitView
        bundle={bundle}
        onTargetChange={handleTargetChange}
      />
    </div>
  );
}
