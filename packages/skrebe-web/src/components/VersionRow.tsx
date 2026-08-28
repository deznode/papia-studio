"use client";

import { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import type { Version } from "@papia/text-core";

interface VersionRowProps {
  version: Version;
  isSelected: boolean;
  onSelect: () => void;
  onRename: (message: string) => void;
  onRestore: () => void;
  onDelete: () => void;
}

/** Time thresholds for relative formatting (in seconds) */
const TIME_UNITS = [
  { threshold: 3600, divisor: 60, suffix: "m ago" },
  { threshold: 86400, divisor: 3600, suffix: "h ago" },
  { threshold: 2592000, divisor: 86400, suffix: "d ago" },
] as const;

/** Format a timestamp as relative time (e.g., "2 hours ago") */
function formatRelativeTime(timestamp: string): string {
  const seconds = Math.floor(
    (Date.now() - new Date(timestamp).getTime()) / 1000
  );

  if (seconds < 60) return "just now";

  for (const { threshold, divisor, suffix } of TIME_UNITS) {
    if (seconds < threshold) {
      return `${Math.floor(seconds / divisor)}${suffix}`;
    }
  }

  return new Date(timestamp).toLocaleDateString();
}

export function VersionRow({
  version,
  isSelected,
  onSelect,
  onRename,
  onRestore,
  onDelete,
}: VersionRowProps) {
  const t = useTranslations("versionHistory");
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(version.message ?? "");
  const inputRef = useRef<HTMLInputElement>(null);

  const isNamed = !!version.message;

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleStartEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditValue(version.message ?? "");
    setIsEditing(true);
  };

  const handleConfirmEdit = () => {
    const trimmed = editValue.trim();
    if (trimmed) {
      onRename(trimmed);
    }
    setIsEditing(false);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditValue(version.message ?? "");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleConfirmEdit();
    }
    if (e.key === "Escape") {
      e.preventDefault();
      handleCancelEdit();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`group flex min-h-10 cursor-pointer items-start gap-3 border-b border-border/50 px-3 transition-colors last:border-0 ${
        isSelected ? "bg-primary/5" : "hover:bg-background-secondary"
      }`}
    >
      {/* Dot indicator */}
      <div className="mt-3.5 shrink-0">
        <div
          className={`size-2 rounded-full ${
            isNamed
              ? "bg-primary shadow-[0_0_8px_oklch(from_var(--primary)_l_c_h_/_0.4)]"
              : "bg-foreground-faint"
          }`}
        />
      </div>

      {/* Label and timestamp */}
      <div className="flex min-w-0 flex-1 flex-col justify-center py-2">
        {isEditing ? (
          <input
            ref={inputRef}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleConfirmEdit}
            className="rounded border border-border bg-background px-1.5 py-0.5 text-[13px] font-medium focus:ring-1 focus:ring-ring focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <p className="truncate text-[13px] leading-tight font-medium text-foreground">
            {version.message ?? t("autoSave")}
          </p>
        )}
        <p className="mt-0.5 text-[10px] text-foreground-faint">
          {formatRelativeTime(version.timestamp)}
        </p>
      </div>

      {/* Hover actions */}
      {!isEditing && (
        <div className="flex h-full shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          {/* Rename */}
          <button
            onClick={handleStartEdit}
            className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-tertiary hover:text-foreground"
            title={t("rename")}
            aria-label={t("rename")}
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
          </button>
          {/* Restore */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRestore();
            }}
            className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-tertiary hover:text-foreground"
            title={t("restore")}
            aria-label={t("restore")}
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </button>
          {/* Delete */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="rounded p-1 text-foreground-muted transition-colors hover:bg-destructive/10 hover:text-destructive"
            title={t("delete")}
            aria-label={t("delete")}
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
