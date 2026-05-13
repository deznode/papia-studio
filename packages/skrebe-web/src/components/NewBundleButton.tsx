"use client";

import { type ReactNode } from "react";
import { Plus, ChevronDown } from "lucide-react";

interface NewBundleButtonProps {
  onNewBundle: () => void;
  onImport: () => void;
  onOpenFolder?: () => void;
  openFolderDisabledReason?: string;
  isImporting?: boolean;
}

export function NewBundleButton({
  onNewBundle,
}: NewBundleButtonProps): ReactNode {
  return (
    <div className="hidden h-11 items-stretch overflow-hidden rounded-md bg-primary text-primary-foreground shadow-sm sm:inline-flex">
      <button
        type="button"
        aria-label="New document"
        onClick={onNewBundle}
        className="flex items-center gap-2 px-4 text-sm font-semibold transition-colors hover:bg-[oklch(0_0_0/0.10)]"
      >
        <Plus className="h-4 w-4" />
        New
      </button>
      <button
        type="button"
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={false}
        aria-controls="new-bundle-menu"
        className="relative flex items-center px-2.5 transition-colors before:absolute before:top-2 before:bottom-2 before:left-0 before:w-px before:bg-[oklch(1_0_0/0.22)] hover:bg-[oklch(0_0_0/0.10)]"
      >
        <ChevronDown className="h-4 w-4" />
      </button>
    </div>
  );
}
