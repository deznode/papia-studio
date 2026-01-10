'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { listBundles, deleteBundle } from '@/lib/storage/bundles';

interface BundleItem {
  id: string;
  title: string;
  updatedAt: string;
}

export function BundleList() {
  const router = useRouter();
  const [bundles, setBundles] = useState<BundleItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadBundles = async () => {
    setLoading(true);
    const items = await listBundles();
    setBundles(items);
    setLoading(false);
  };

  useEffect(() => {
    loadBundles();
  }, []);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Delete this bundle?')) return;

    await deleteBundle(id);
    await loadBundles();
  };

  if (loading) {
    return <div className="text-foreground-muted">Loading...</div>;
  }

  if (bundles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="text-foreground-faint mb-4">
          <svg
            className="w-12 h-12"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
            />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-foreground-muted">No documents yet</h3>
        <p className="text-sm text-foreground-faint mt-1">
          Create your first Kriolu translation
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {bundles.map(bundle => (
        <button
          key={bundle.id}
          onClick={() => router.push(`/editor/${bundle.id}`)}
          className="w-full flex items-center justify-between p-4 bg-card border border-border rounded-lg hover:bg-background-secondary cursor-pointer transition-colors text-left focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <div>
            <h3 className="font-semibold text-foreground">{bundle.title}</h3>
            <p className="text-sm text-foreground-muted">
              {new Date(bundle.updatedAt).toLocaleString()}
            </p>
          </div>
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => handleDelete(bundle.id, e)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleDelete(bundle.id, e as unknown as React.MouseEvent);
              }
            }}
            className="px-4 py-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-destructive hover:bg-destructive/10 rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-ring"
            aria-label={`Delete ${bundle.title}`}
          >
            Delete
          </span>
        </button>
      ))}
    </div>
  );
}
