'use client';

import { useRouter } from 'next/navigation';
import { BundleList } from '@/components/BundleList';
import { NewBundleButton } from '@/components/NewBundleButton';
import { ImportButton } from '@/components/ImportButton';
import { saveBundle } from '@/lib/storage/bundles';
import { AppShell } from '@/components/layout/AppShell';
import { AppHeader } from '@/components/layout/AppHeader';
import type { DocumentBundle } from '@papia-asr/text-core';

export default function Home() {
  const router = useRouter();

  const handleImport = async (bundle: DocumentBundle) => {
    await saveBundle(bundle);
    router.push(`/editor/${bundle.meta.id}`);
  };

  return (
    <AppShell>
      <AppHeader 
        title="Documents" 
        actions={
          <div className="flex items-center gap-2">
            <ImportButton onImport={handleImport} />
            <NewBundleButton />
          </div>
        }
      />
      <div className="flex-1 overflow-auto p-6 bg-background">
        <div className="max-w-5xl mx-auto">
          <BundleList />
        </div>
      </div>
    </AppShell>
  );
}
