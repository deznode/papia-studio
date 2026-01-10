'use client';

import { useRef, useState } from 'react';
import type { DocumentBundle } from '@papia-asr/text-core';
import { parseImportedBundle } from '@/lib/storage/export';
import { Button } from '@/components/ui/Button';

interface ImportButtonProps {
  onImport: (bundle: DocumentBundle) => void;
  className?: string;
}

export function ImportButton({ onImport, className }: ImportButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setError(null);
      const bundle = await parseImportedBundle(file);
      onImport(bundle);
    } catch (err) {
      console.error('Import failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to import bundle');
    }

    // Reset input so same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.papia.json"
        onChange={handleFileChange}
        className="hidden"
      />
      <Button
        variant="secondary"
        onClick={() => fileInputRef.current?.click()}
        className={className}
      >
        Import
      </Button>
      {error && (
        <p className="text-destructive text-sm mt-1">{error}</p>
      )}
    </div>
  );
}
