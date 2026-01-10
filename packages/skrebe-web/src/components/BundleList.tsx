'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Clock, Trash2 } from 'lucide-react';
import { listBundles, deleteBundle } from '@/lib/storage/bundles';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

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
    return <div className="text-foreground-muted animate-pulse">Loading documents...</div>;
  }

  if (bundles.length === 0) {
    // Empty state is handled by the parent page based on the wireframe design 
    // where the empty state is a full screen center component.
    // However, since BundleList is just the list part, I should probably render
    // the empty state here if it's responsible for the list.
    // The prompt "Screen: Home / My Drafts" says:
    // "Empty state when no documents: centered message..."
    
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="bg-background-secondary p-4 rounded-full mb-4">
          <FileText className="w-8 h-8 text-foreground-muted" />
        </div>
        <h3 className="text-lg font-medium text-foreground mb-1">No documents yet</h3>
        <p className="text-sm text-foreground-muted max-w-xs mx-auto">
          Create your first Kriolu translation to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {bundles.map(bundle => (
        <Card
          key={bundle.id}
          onClick={() => router.push(`/editor/${bundle.id}`)}
          className="group relative flex items-center justify-between p-4 cursor-pointer hover:shadow-md transition-all hover:border-primary/20 bg-card hover:bg-background-tertiary/50"
        >
          <div>
             <div className="flex items-center gap-2 mb-1">
               <FileText className="w-4 h-4 text-primary" />
               <h3 className="font-semibold text-foreground text-base group-hover:text-primary transition-colors">
                 {bundle.title}
               </h3>
             </div>
             <div className="flex items-center gap-4 text-xs text-foreground-muted">
               <span className="flex items-center gap-1">
                 <Clock className="w-3 h-3" />
                 {new Date(bundle.updatedAt).toLocaleDateString(undefined, {
                   month: 'short', 
                   day: 'numeric',
                   hour: '2-digit',
                   minute: '2-digit'
                 })}
               </span>
               <span className="text-foreground-faint">English → Kriolu</span>
             </div>
          </div>
          
          <Button
            variant="ghost"
            size="icon"
            onClick={(e) => handleDelete(bundle.id, e)}
            className="text-foreground-muted hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity focus:opacity-100"
            title="Delete document"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </Card>
      ))}
    </div>
  );
}
