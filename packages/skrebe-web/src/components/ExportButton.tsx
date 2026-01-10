'use client';

import type { DocumentBundle } from '@papia-asr/text-core';
import { exportBundle } from '@/lib/storage/export';
import { Button } from '@/components/ui/Button';
import { Download } from 'lucide-react';

interface ExportButtonProps {
  bundle: DocumentBundle;
  className?: string;
}

export function ExportButton({ bundle, className }: ExportButtonProps) {
  return (
    <Button
      variant="secondary"
      onClick={() => exportBundle(bundle)}
      className={className}
    >
      <Download className="w-4 h-4 mr-2" />
      Export
    </Button>
  );
}
