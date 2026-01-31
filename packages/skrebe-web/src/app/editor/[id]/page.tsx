'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { DocumentBundle, Annotation } from '@papia/text-core';
import { EditorSelection } from '@codemirror/state';
import { EditorView as CMEditorView } from '@codemirror/view';
import { Sidebar } from '@/components/Sidebar';
import { Header } from '@/components/Header';
import { EditorView } from '@/components/EditorView';
import { IssuesPanel, IssuesPanelToggle } from '@/components/IssuesPanel';
import { VersionHistoryPanel, VersionHistoryToggle } from '@/components/VersionHistoryPanel';
import type { EditorHandle } from '@/components/Editor';
import {
  listBundlesWithPreview,
  loadBundle,
  saveBundle,
  createBundle,
} from '@/lib/storage/bundles';
import { pruneVersions } from '@/lib/storage/versions';
import { exportBundle } from '@/lib/storage/export';
import { useAutosave } from '@/hooks/useAutosave';
import { useAnnotations } from '@/hooks/useAnnotations';
import { useVersionHistory } from '@/hooks/useVersionHistory';
import type { Variant, BundleListItem } from '@/types';

type RightPanel = 'none' | 'issues' | 'history';

export default function EditorPage() {
  const params = useParams();
  const router = useRouter();
  const bundleId = params.id as string;

  // State
  const [bundles, setBundles] = useState<BundleListItem[]>([]);
  const [bundle, setBundle] = useState<DocumentBundle | null>(null);
  const [variant, setVariant] = useState<Variant>('Sotavento');
  const [isDark, setIsDark] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Right panel state (mutual exclusivity)
  const [activeRightPanel, setActiveRightPanel] = useState<RightPanel>('none');
  const isIssuesPanelExpanded = activeRightPanel === 'issues';
  const isVersionHistoryExpanded = activeRightPanel === 'history';
  const [activeAnnotationId, setActiveAnnotationId] = useState<string | undefined>();
  const [currentIssueIndex, setCurrentIssueIndex] = useState(-1);

  // Ref to target editor for scroll-to-position
  const targetEditorRef = useRef<EditorHandle | null>(null);

  // Load bundle list for sidebar
  const refreshBundleList = useCallback(async () => {
    const list = await listBundlesWithPreview();
    setBundles(list);
  }, []);

  // Load bundle list on mount
  useEffect(() => {
    refreshBundleList();
  }, [refreshBundleList]);

  // Load active bundle when ID changes
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const loaded = await loadBundle(bundleId);
        if (!loaded) {
          setError('Document not found');
          setBundle(null);
        } else {
          // Prune old unnamed versions on load
          const pruned = pruneVersions(loaded);
          if (pruned !== loaded) {
            await saveBundle(pruned);
          }
          setBundle(pruned);
        }
      } catch (err) {
        console.error('Failed to load bundle:', err);
        setError('Failed to load document');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [bundleId]);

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
    data: bundle,
    onSave: async (data) => {
      if (data) {
        await saveBundle(data);
        await refreshBundleList();
      }
    },
    enabled: bundle !== null,
  });

  // Quality checks (ALUPEC linting + preservation + glossary enforcement)
  const {
    annotations,
    summary: checkSummary,
    isChecking,
    runChecks,
  } = useAnnotations(
    bundle?.source.text ?? '',
    bundle?.target.text ?? '',
    { glossary: bundle?.glossary }
  );

  // Version history
  const {
    versions,
    selectedVersionId,
    targetDiff,
    sourceDiff,
    createSnapshot,
    renameVersion,
    restoreVersion,
    deleteVersion,
    selectVersion,
  } = useVersionHistory({ bundle, onBundleChange: setBundle });

  // Handlers
  const handleNewBundle = async () => {
    const newBundle = await createBundle('Untitled Document');
    await refreshBundleList();
    router.push(`/editor/${newBundle.meta.id}`);
  };

  const handleSelectBundle = (id: string) => {
    router.push(`/editor/${id}`);
  };

  const handleGoHome = () => {
    router.push('/');
  };

  const handleSaveWithSnapshot = useCallback(() => {
    createSnapshot();
    triggerSave();
  }, [createSnapshot, triggerSave]);

  const handleExport = () => {
    if (bundle) {
      exportBundle(bundle);
    }
  };

  const handleTitleChange = (title: string) => {
    if (bundle) {
      setBundle({
        ...bundle,
        meta: { ...bundle.meta, title },
      });
    }
  };

  const handleSourceChange = (text: string) => {
    if (bundle) {
      setBundle({
        ...bundle,
        source: { ...bundle.source, text },
      });
    }
  };

  const handleTargetChange = (text: string) => {
    if (bundle) {
      setBundle({
        ...bundle,
        target: { ...bundle.target, text },
      });
    }
  };

  const handleToggleTheme = () => {
    setIsDark(!isDark);
  };

  // Navigate to a specific annotation in the editor (T034)
  const handleNavigateToIssue = useCallback((annotation: Annotation) => {
    const view = targetEditorRef.current?.getView();
    if (!view) return;

    const { start, end } = annotation.range;

    // Validate range is within document bounds
    if (start < 0 || end > view.state.doc.length) return;

    // Select the text and scroll it into view
    view.dispatch({
      selection: EditorSelection.range(start, end),
      effects: CMEditorView.scrollIntoView(EditorSelection.range(start, end), {
        y: 'center',
      }),
    });

    // Focus the editor
    view.focus();

    // Update active annotation
    setActiveAnnotationId(annotation.id);

    // Update current index for F8 navigation
    const index = annotations.findIndex((a) => a.id === annotation.id);
    if (index !== -1) {
      setCurrentIssueIndex(index);
    }
  }, [annotations]);

  // Navigate to next/previous issue (T036)
  const navigateToNextIssue = useCallback(() => {
    if (annotations.length === 0) return;

    const nextIndex = currentIssueIndex < annotations.length - 1
      ? currentIssueIndex + 1
      : 0; // Wrap around to beginning

    const annotation = annotations[nextIndex];
    if (annotation) {
      handleNavigateToIssue(annotation);
    }
  }, [annotations, currentIssueIndex, handleNavigateToIssue]);

  const navigateToPreviousIssue = useCallback(() => {
    if (annotations.length === 0) return;

    const prevIndex = currentIssueIndex > 0
      ? currentIssueIndex - 1
      : annotations.length - 1; // Wrap around to end

    const annotation = annotations[prevIndex];
    if (annotation) {
      handleNavigateToIssue(annotation);
    }
  }, [annotations, currentIssueIndex, handleNavigateToIssue]);

  // Keyboard shortcuts (T036, T037)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // F8: Navigate to next issue
      // Shift+F8: Navigate to previous issue
      if (e.key === 'F8') {
        e.preventDefault();
        if (e.shiftKey) {
          navigateToPreviousIssue();
        } else {
          navigateToNextIssue();
        }
        return;
      }

      // Cmd/Ctrl+Shift+M: Toggle issues panel
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setActiveRightPanel((prev) => prev === 'issues' ? 'none' : 'issues');
        return;
      }

      // Cmd/Ctrl+Shift+H: Toggle version history panel
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setActiveRightPanel((prev) => prev === 'history' ? 'none' : 'history');
        return;
      }

      // Cmd/Ctrl+Shift+K: Check my Kriolu (T041)
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        runChecks();
        return;
      }

      // Cmd/Ctrl+S: Save with version snapshot
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveWithSnapshot();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigateToNextIssue, navigateToPreviousIssue, runChecks, handleSaveWithSnapshot]);

  // Loading state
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

  // Error state
  if (error || !bundle) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-background">
        <p className="text-destructive font-medium">{error || 'Document not found'}</p>
        <button
          onClick={handleGoHome}
          className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-md hover:bg-primary-hover transition-colors"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-background">
      <Sidebar
        bundles={bundles}
        activeBundleId={bundleId}
        onSelectBundle={handleSelectBundle}
        onNewBundle={handleNewBundle}
        onToggleTheme={handleToggleTheme}
        onGoHome={handleGoHome}
        isDark={isDark}
      />

      <main className="flex-1 flex flex-col min-w-0">
        <Header
          bundle={bundle}
          onTitleChange={handleTitleChange}
          onSave={handleSaveWithSnapshot}
          onExport={handleExport}
          variant={variant}
          onVariantChange={setVariant}
          saveStatus={saveStatus}
          onBack={handleGoHome}
          onRunChecks={runChecks}
          isChecking={isChecking}
          checkSummary={checkSummary}
          onToggleHistory={() => setActiveRightPanel((prev) => prev === 'history' ? 'none' : 'history')}
        />
        <div className="flex-1 flex overflow-hidden">
          <EditorView
            bundle={bundle}
            onSourceChange={handleSourceChange}
            onTargetChange={handleTargetChange}
            variant={variant}
            annotations={annotations}
            targetEditorRef={targetEditorRef}
          />
          <IssuesPanel
            annotations={annotations}
            summary={checkSummary}
            isExpanded={isIssuesPanelExpanded}
            onToggleExpanded={() => setActiveRightPanel((prev) => prev === 'issues' ? 'none' : 'issues')}
            onNavigateToIssue={handleNavigateToIssue}
            activeAnnotationId={activeAnnotationId}
            targetText={bundle.target.text}
          />
          <VersionHistoryPanel
            versions={versions}
            selectedVersionId={selectedVersionId}
            targetDiff={targetDiff}
            sourceDiff={sourceDiff}
            isExpanded={isVersionHistoryExpanded}
            onToggleExpanded={() => setActiveRightPanel((prev) => prev === 'history' ? 'none' : 'history')}
            onSelectVersion={selectVersion}
            onCreateSnapshot={() => createSnapshot()}
            onRenameVersion={renameVersion}
            onRestoreVersion={restoreVersion}
            onDeleteVersion={deleteVersion}
          />
        </div>
        <footer className="h-10 border-t border-border bg-background flex items-center px-6 justify-between shrink-0 select-none">
          <div className="flex items-center gap-4 text-[10px] text-foreground-muted font-medium">
            <span className="flex items-center gap-1.5 uppercase tracking-wider">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Modified {new Date(bundle.meta.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            <span className="w-px h-3 bg-border"></span>
            <span className="flex items-center gap-1.5 uppercase tracking-wider">
              {bundle.source.text.length} chars
            </span>
            <span className="flex items-center gap-1.5 text-primary uppercase tracking-wider font-bold">
              {bundle.target.text.split(/\s+/).filter(Boolean).length} Kriolu Words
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
      </main>

      {/* Floating toggle buttons when panels are collapsed */}
      <IssuesPanelToggle
        summary={checkSummary}
        isExpanded={isIssuesPanelExpanded}
        onToggleExpanded={() => setActiveRightPanel('issues')}
      />
      <VersionHistoryToggle
        versionCount={versions.length}
        isExpanded={isVersionHistoryExpanded}
        onToggleExpanded={() => setActiveRightPanel('history')}
      />
    </div>
  );
}
