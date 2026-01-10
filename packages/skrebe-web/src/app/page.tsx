'use client';

import { useState, useEffect, useCallback } from 'react';
import type { DocumentBundle } from '@papia-asr/text-core';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { Home } from '@/components/Home';
import { EditorView } from '@/components/EditorView';
import {
  listBundlesWithPreview,
  loadBundle,
  saveBundle,
  createBundle,
  deleteBundle,
} from '@/lib/storage/bundles';
import { exportBundle, parseImportedBundle } from '@/lib/storage/export';
import { useAutosave } from '@/hooks/useAutosave';
import type { Variant, BundleListItem } from '@/types';

export default function App() {
  // State
  const [bundles, setBundles] = useState<BundleListItem[]>([]);
  const [activeBundleId, setActiveBundleId] = useState<string | null>(null);
  const [activeBundle, setActiveBundle] = useState<DocumentBundle | null>(null);
  const [variant, setVariant] = useState<Variant>('Sotavento');
  const [isDark, setIsDark] = useState(false);
  const [loading, setLoading] = useState(true);

  // Load bundle list on mount
  const refreshBundleList = useCallback(async () => {
    const list = await listBundlesWithPreview();
    setBundles(list);
  }, []);

  useEffect(() => {
    refreshBundleList().finally(() => setLoading(false));
  }, [refreshBundleList]);

  // Load active bundle when ID changes
  useEffect(() => {
    if (activeBundleId) {
      loadBundle(activeBundleId).then((bundle) => {
        if (bundle) {
          setActiveBundle(bundle);
        } else {
          // Bundle not found, go back to home
          setActiveBundleId(null);
          setActiveBundle(null);
        }
      });
    } else {
      setActiveBundle(null);
    }
  }, [activeBundleId]);

  // Apply dark mode class
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Autosave hook
  const { status: saveStatus, save: triggerSave } = useAutosave({
    data: activeBundle,
    onSave: async (data) => {
      if (data) {
        await saveBundle(data);
        await refreshBundleList();
      }
    },
    enabled: activeBundle !== null,
  });

  // Handlers
  const handleNewBundle = async () => {
    const bundle = await createBundle('Untitled Document');
    await refreshBundleList();
    setActiveBundleId(bundle.meta.id);
  };

  const handleSelectBundle = (id: string) => {
    setActiveBundleId(id);
  };

  const handleGoHome = () => {
    setActiveBundleId(null);
  };

  const handleDeleteBundle = async (id: string) => {
    await deleteBundle(id);
    await refreshBundleList();
    if (activeBundleId === id) {
      setActiveBundleId(null);
    }
  };

  const handleImport = async (file: File) => {
    try {
      const imported = await parseImportedBundle(file);
      await saveBundle(imported);
      await refreshBundleList();
      setActiveBundleId(imported.meta.id);
    } catch (err) {
      console.error('Import failed:', err);
      alert('Failed to import file. Please ensure it is a valid .papia.json file.');
    }
  };

  const handleExport = () => {
    if (activeBundle) {
      exportBundle(activeBundle);
    }
  };

  const handleTitleChange = (title: string) => {
    if (activeBundle) {
      setActiveBundle({
        ...activeBundle,
        meta: { ...activeBundle.meta, title },
      });
    }
  };

  const handleSourceChange = (text: string) => {
    if (activeBundle) {
      setActiveBundle({
        ...activeBundle,
        source: { ...activeBundle.source, text },
      });
    }
  };

  const handleTargetChange = (text: string) => {
    if (activeBundle) {
      setActiveBundle({
        ...activeBundle,
        target: { ...activeBundle.target, text },
      });
    }
  };

  const handleToggleTheme = () => {
    setIsDark(!isDark);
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
      <Sidebar
        bundles={bundles}
        activeBundleId={activeBundleId}
        onSelectBundle={handleSelectBundle}
        onNewBundle={handleNewBundle}
        onToggleTheme={handleToggleTheme}
        onGoHome={handleGoHome}
        isDark={isDark}
      />

      <main className="flex-1 flex flex-col min-w-0">
        {activeBundle ? (
          <>
            <Header
              bundle={activeBundle}
              onTitleChange={handleTitleChange}
              onSave={triggerSave}
              onExport={handleExport}
              variant={variant}
              onVariantChange={setVariant}
              saveStatus={saveStatus}
              onBack={handleGoHome}
            />
            <EditorView
              bundle={activeBundle}
              onSourceChange={handleSourceChange}
              onTargetChange={handleTargetChange}
              variant={variant}
            />
            <footer className="h-10 border-t border-border bg-background flex items-center px-6 justify-between shrink-0 select-none">
              <div className="flex items-center gap-4 text-[10px] text-foreground-muted font-medium">
                <span className="flex items-center gap-1.5 uppercase tracking-wider">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Modified {new Date(activeBundle.meta.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className="w-px h-3 bg-border"></span>
                <span className="flex items-center gap-1.5 uppercase tracking-wider">
                  {activeBundle.source.text.length} chars
                </span>
                <span className="flex items-center gap-1.5 text-primary uppercase tracking-wider font-bold">
                  {activeBundle.target.text.split(/\s+/).filter(Boolean).length} Kriolu Words
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div className="text-[9px] text-foreground-faint px-1.5 py-0.5 rounded font-mono border border-border">
                  Markdown
                </div>
                <div className="text-[9px] text-foreground-faint px-1.5 py-0.5 rounded font-mono border border-border">
                  ALUPEC
                </div>
              </div>
            </footer>
          </>
        ) : (
          <Home
            bundles={bundles}
            onSelectBundle={handleSelectBundle}
            onNewBundle={handleNewBundle}
            onImport={handleImport}
            onDeleteBundle={handleDeleteBundle}
          />
        )}
      </main>
    </div>
  );
}
