"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Home } from "@/components/Home";
import { Spinner } from "@/components/ui/Spinner";
import {
  listBundlesWithPreview,
  createBundle,
  deleteBundle,
  saveBundle,
} from "@/lib/storage/bundles";
import { parseImportedBundle } from "@/lib/storage/export";
import type { BundleListItem } from "@/types";

export default function App() {
  const router = useRouter();

  // State
  const [bundles, setBundles] = useState<BundleListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isImporting, setIsImporting] = useState(false);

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
    const bundle = await createBundle({ title: "Untitled Document" });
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
    setIsImporting(true);
    try {
      const imported = await parseImportedBundle(file);
      await saveBundle(imported);
      await refreshBundleList();
      router.push(`/editor/${imported.meta.id}`);
    } catch (err) {
      console.error("Import failed:", err);
      const message = err instanceof Error ? err.message : "Unknown error";
      toast.error(`Failed to import file: ${message}`);
    } finally {
      setIsImporting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-foreground-muted">
          <Spinner className="h-5 w-5" />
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
        isImporting={isImporting}
      />
    </div>
  );
}
