'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBundle } from '@/lib/storage/bundles';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';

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
      <Button onClick={() => setShowDialog(true)}>
        New Document
      </Button>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 animate-in fade-in duration-200">
      <Card className="p-6 w-full max-w-md mx-4 shadow-lg border-border">
        <h2 className="text-xl font-bold mb-4 text-foreground">Create New Document</h2>
        <Input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Enter document title..."
          className="mb-6"
          autoFocus
        />
        <div className="flex gap-2 justify-end">
          <Button
            variant="ghost"
            onClick={() => {
              setShowDialog(false);
              setTitle('');
            }}
            disabled={isCreating}
          >
            Cancel
          </Button>
          <Button
            onClick={handleCreate}
            disabled={!title.trim() || isCreating}
          >
            {isCreating ? 'Creating...' : 'Create'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
