"use client";

import type { DocumentBundle } from "@papia/text-core";
import { exportBundle } from "@/lib/storage/export";
import { Button } from "@/components/ui/Button";
import { Download } from "lucide-react";

interface ExportButtonProps {
  bundle: DocumentBundle;
  className?: string;
}

export function ExportButton({ bundle, className }: ExportButtonProps) {
  return (
    <Button
      variant="secondary"
      onClick={() => void exportBundle(bundle)}
      className={className}
    >
      <Download className="mr-2 h-4 w-4" />
      Export
    </Button>
  );
}
