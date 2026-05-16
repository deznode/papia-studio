"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { Plus, ChevronDown, FolderOpen, Upload } from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import { cn } from "@/lib/utils";

interface NewBundleButtonProps {
  onNewBundle: () => void;
  onImport: () => void;
  onOpenFolder?: () => void;
  openFolderDisabledReason?: string;
  isImporting?: boolean;
}

const DEFAULT_FS_UNSUPPORTED_REASON =
  "Folder access isn't supported in this browser. Try Chrome or Edge on desktop.";

const MENU_ITEM_BASE =
  "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium";

interface MenuItemProps {
  icon: ReactNode;
  label: ReactNode;
  disabled?: boolean;
  title?: string;
  onClick?: () => void;
  onKeyDown: (e: ReactKeyboardEvent<HTMLButtonElement>) => void;
  itemRef: (el: HTMLButtonElement | null) => void;
}

function MenuItem({
  icon,
  label,
  disabled,
  title,
  onClick,
  onKeyDown,
  itemRef,
}: MenuItemProps): ReactNode {
  return (
    <button
      ref={itemRef}
      type="button"
      role="menuitem"
      aria-disabled={disabled || undefined}
      title={title}
      onClick={disabled ? undefined : onClick}
      onKeyDown={onKeyDown}
      className={cn(
        MENU_ITEM_BASE,
        disabled
          ? "cursor-not-allowed text-foreground-faint"
          : "text-foreground transition-colors hover:bg-background-secondary"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

export function NewBundleButton({
  onNewBundle,
  onImport,
  onOpenFolder,
  openFolderDisabledReason,
  isImporting,
}: NewBundleButtonProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const caretRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleClickOutside = useCallback(() => setIsOpen(false), []);
  useOnClickOutside(containerRef, handleClickOutside, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        caretRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen]);

  const close = () => setIsOpen(false);
  const handleOpenFolder = () => {
    onOpenFolder?.();
    close();
  };
  const handleImport = () => {
    onImport();
    close();
  };

  const openFolderDisabled = !onOpenFolder || Boolean(openFolderDisabledReason);
  const openFolderTitle = openFolderDisabled
    ? (openFolderDisabledReason ?? DEFAULT_FS_UNSUPPORTED_REASON)
    : undefined;

  const focusItem = (index: number) => {
    const items = itemRefs.current.filter(
      (el): el is HTMLButtonElement => el !== null
    );
    if (items.length === 0) return;
    const wrapped = (index + items.length) % items.length;
    items[wrapped]?.focus();
  };

  const handleTriggerKeyDown = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (!isOpen) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusItem(0);
    }
  };

  const handleItemKeyDown =
    (currentIndex: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        focusItem(currentIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        focusItem(currentIndex - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        focusItem(0);
      } else if (e.key === "End") {
        e.preventDefault();
        focusItem(itemRefs.current.length - 1);
      }
    };

  return (
    <div ref={containerRef} className="relative hidden sm:inline-flex">
      <div className="flex h-11 items-stretch overflow-hidden rounded-md bg-primary text-primary-foreground shadow-sm">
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
          ref={caretRef}
          type="button"
          aria-label="More options"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-controls="new-bundle-menu"
          onClick={() => setIsOpen((v) => !v)}
          onKeyDown={handleTriggerKeyDown}
          className="relative flex items-center px-2.5 transition-colors before:absolute before:top-2 before:bottom-2 before:left-0 before:w-px before:bg-[oklch(1_0_0/0.22)] hover:bg-[oklch(0_0_0/0.10)]"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      {isOpen && (
        <div
          id="new-bundle-menu"
          role="menu"
          className="absolute top-[calc(100%+6px)] right-0 z-50 min-w-[220px] rounded-lg border border-border bg-background p-1 shadow-lg"
        >
          <MenuItem
            itemRef={(el) => {
              itemRefs.current[0] = el;
            }}
            disabled={openFolderDisabled}
            title={openFolderTitle}
            onClick={handleOpenFolder}
            onKeyDown={handleItemKeyDown(0)}
            icon={<FolderOpen className="h-4 w-4" />}
            label="Open folder"
          />
          <MenuItem
            itemRef={(el) => {
              itemRefs.current[1] = el;
            }}
            disabled={isImporting}
            onClick={handleImport}
            onKeyDown={handleItemKeyDown(1)}
            icon={
              isImporting ? (
                <Spinner className="h-4 w-4" />
              ) : (
                <Upload className="h-4 w-4" />
              )
            }
            label={isImporting ? "Importing…" : "Import"}
          />
        </div>
      )}
    </div>
  );
}
