'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBundle } from '@/lib/storage/bundles';

export function NewBundleButton() {
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);
  const [showDialog, setShowDialog] = useState(false);
  const [title, setTitle] = useState('');

  const handleCreate = async () => {
    if (!title.trim()) return;

    setIsCreating(true);
    try {
      const bundle = await createBundle(title.trim());
      router.push(`/editor/${bundle.meta.id}`);
    } catch (err) {
      console.error('Failed to create bundle:', err);
      alert('Failed to create bundle');
      setIsCreating(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleCreate();
    if (e.key === 'Escape') setShowDialog(false);
  };

  if (!showDialog) {
    return (
      <button
        onClick={() => setShowDialog(true)}
        className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary-hover font-medium transition-colors"
      >
        New Bundle
      </button>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-card text-card-foreground p-6 rounded-xl shadow-lg max-w-md w-full mx-4 border border-border">
        <h2 className="text-xl font-bold mb-4">Create New Bundle</h2>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter bundle title..."
          className="w-full px-4 py-2 bg-background border border-border-muted rounded-md mb-4 focus:outline-none focus:ring-2 focus:ring-ring text-foreground placeholder:text-foreground-faint"
          autoFocus
        />
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => {
              setShowDialog(false);
              setTitle('');
            }}
            className="px-4 py-2 text-foreground-muted hover:text-foreground hover:bg-background-tertiary rounded-md font-medium transition-colors"
            disabled={isCreating}
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={!title.trim() || isCreating}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary-hover disabled:opacity-50 transition-colors font-medium"
          >
            {isCreating ? 'Creating...' : 'Create'}
          </button>
        </div>
      </div>
    </div>
  );
}
