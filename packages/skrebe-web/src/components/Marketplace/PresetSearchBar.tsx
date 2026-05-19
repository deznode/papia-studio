/**
 * PresetSearchBar — marketplace text search (spec-043 T-12, FR-004, FR-002b).
 *
 * Two layouts driven by the consumer's `isMobile` decision (no internal media
 * query so test/SSR behavior is deterministic):
 *   - desktop: visible input, always expanded
 *   - mobile:  collapses to a search icon; tapping opens a fullscreen overlay
 *              with a Cancel button.
 *
 * Pure presentational — URL-state syncing lives in the parent page.
 */

"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";

interface PresetSearchBarProps {
  value: string;
  onChange: (value: string) => void;
  isMobile: boolean;
  placeholder?: string;
}

export function PresetSearchBar({
  value,
  onChange,
  isMobile,
  placeholder = "Search presets…",
}: PresetSearchBarProps): ReactNode {
  const [mobileOpen, setMobileOpen] = useState(false);
  const overlayInputRef = useRef<HTMLInputElement>(null);

  // Auto-focus the overlay input when it opens.
  useEffect(() => {
    if (mobileOpen) overlayInputRef.current?.focus();
  }, [mobileOpen]);

  // Esc closes the overlay.
  useEffect(() => {
    if (!mobileOpen) return;
    const handler = (e: KeyboardEvent): void => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [mobileOpen]);

  if (!isMobile) {
    return (
      <div className="relative w-full max-w-md">
        <Search
          className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-foreground-muted"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label="Search presets"
          className="h-9 w-full border-border-muted bg-background pl-9"
        />
      </div>
    );
  }

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setMobileOpen(true)}
        aria-label="Search presets"
        aria-haspopup="dialog"
        aria-expanded={mobileOpen}
      >
        <Search className="h-4 w-4" />
        {value && (
          <span
            className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-primary"
            aria-hidden="true"
          />
        )}
      </Button>

      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Search presets"
          className="fixed inset-0 z-50 flex flex-col bg-background"
        >
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-foreground-muted"
                aria-hidden="true"
              />
              <Input
                ref={overlayInputRef}
                type="search"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                aria-label="Search presets"
                className="h-9 w-full border-border-muted bg-background pl-9"
              />
              {value && (
                <button
                  type="button"
                  onClick={() => onChange("")}
                  aria-label="Clear search"
                  className="absolute top-2.5 right-2.5 text-foreground-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMobileOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
