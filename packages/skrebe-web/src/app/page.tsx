'use client';

import { useRouter } from 'next/navigation';
import { BundleList } from '@/components/BundleList';
import { NewBundleButton } from '@/components/NewBundleButton';
import { ImportButton } from '@/components/ImportButton';
import { saveBundle } from '@/lib/storage/bundles';
import type { DocumentBundle } from '@papia-asr/text-core';

export default function Home() {
  const router = useRouter();

  const handleImport = async (bundle: DocumentBundle) => {
    await saveBundle(bundle);
    router.push(`/editor/${bundle.meta.id}`);
  };

  return (
    <main className="min-h-screen p-8 max-w-4xl mx-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Skrebe</h1>
        <p className="text-gray-600">
          Cape Verdean Kriolu writing and transcription tool
        </p>
      </header>

      <div className="flex gap-4 mb-8">
        <NewBundleButton />
        <ImportButton onImport={handleImport} />
      </div>

      <section>
        <h2 className="text-xl font-semibold mb-4">Your Bundles</h2>
        <BundleList />
      </section>
    </main>
  );
}
