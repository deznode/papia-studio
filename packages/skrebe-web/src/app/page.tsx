import type { DocumentBundle } from '@papia-asr/text-core';

export default function Home() {
  // Type check: ensure text-core types are working
  const _bundle: DocumentBundle = {
    version: '1.0.0',
    meta: {
      id: 'test',
      title: 'Test Bundle',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    content: {
      text: '',
    },
  };

  return (
    <main className="min-h-screen p-8">
      <h1 className="text-3xl font-bold mb-4">Skrebe</h1>
      <p className="text-gray-600">
        Cape Verdean Kriolu writing and transcription tool
      </p>
      <p className="mt-4 text-sm text-gray-400">
        Bundle version: {_bundle.version}
      </p>
    </main>
  );
}
