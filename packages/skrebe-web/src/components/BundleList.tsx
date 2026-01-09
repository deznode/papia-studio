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
    return <div className="text-gray-500">Loading...</div>;
  }

  if (bundles.length === 0) {
    return (
      <div className="text-center text-gray-500 py-12">
        No bundles yet. Create your first one!
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {bundles.map(bundle => (
        <div
          key={bundle.id}
          onClick={() => router.push(`/editor/${bundle.id}`)}
          className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
        >
          <div>
            <h3 className="font-semibold">{bundle.title}</h3>
            <p className="text-sm text-gray-500">
              {new Date(bundle.updatedAt).toLocaleString()}
            </p>
          </div>
          <button
            onClick={(e) => handleDelete(bundle.id, e)}
            className="px-3 py-1 text-red-600 hover:bg-red-50 rounded transition-colors"
          >
            Delete
          </button>
        </div>
      ))}
    </div>
  );
}
