'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Home } from '@/components/Home';
import {
  listBundlesWithPreview,
  createBundle,
  deleteBundle,
  saveBundle,
} from '@/lib/storage/bundles';
import { parseImportedBundle } from '@/lib/storage/export';
import type { BundleListItem } from '@/types';

export default function App() {
  const router = useRouter();

  // State
  const [bundles, setBundles] = useState<BundleListItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Load bundle list on mount
  const refreshBundleList = useCallback(async () => {
    const list = await listBundlesWithPreview();
    setBundles(list);
  }, []);

  useEffect(() => {
    refreshBundleList().finally(() => setLoading(false));
  }, [refreshBundleList]);

  // Handlers
  const handleNewBundle = async () => {
    const bundle = await createBundle('Untitled Document');
    await refreshBundleList();
    router.push(`/editor/${bundle.meta.id}`);
  };

  const handleSelectBundle = (id: string) => {
    router.push(`/editor/${id}`);
  };

  const handleDeleteBundle = async (id: string) => {
    await deleteBundle(id);
    await refreshBundleList();
  };

  const handleImport = async (file: File) => {
    try {
      const imported = await parseImportedBundle(file);
      await saveBundle(imported);
      await refreshBundleList();
      router.push(`/editor/${imported.meta.id}`);
    } catch (err) {
      console.error('Import failed:', err);
      const message = err instanceof Error ? err.message : 'Unknown error';
      alert(`Failed to import file: ${message}`);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-foreground-muted">
          <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          Loading...
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <Home
        bundles={bundles}
        onSelectBundle={handleSelectBundle}
        onNewBundle={handleNewBundle}
        onImport={handleImport}
        onDeleteBundle={handleDeleteBundle}
      />
    </div>
  );
}
