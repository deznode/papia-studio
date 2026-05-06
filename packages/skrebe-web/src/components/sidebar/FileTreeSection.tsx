"use client";

import { useMemo } from "react";
import type { FileNode } from "@/lib/storage/adapter";
import { FileItem } from "./FileItem";

interface FileTreeSectionProps {
  title: string;
  files: FileNode[];
  activeFilePath: string | null;
  onSelectFile: (path: string) => void;
}

export function FileTreeSection({
  title,
  files,
  activeFilePath,
  onSelectFile,
}: FileTreeSectionProps) {
  const sortedFiles = useMemo(
    () => [...files].sort((a, b) => a.name.localeCompare(b.name)),
    [files]
  );

  if (sortedFiles.length === 0) return null;

  return (
    <div className="mb-6 px-3">
      <div className="mb-2 flex items-center justify-between px-2">
        <h3 className="text-[10px] font-bold tracking-[0.15em] text-foreground-faint uppercase">
          {title}
        </h3>
        <span className="rounded bg-background-tertiary px-1 text-[9px] font-bold text-foreground-faint">
          {sortedFiles.length}
        </span>
      </div>
      <nav className="space-y-0.5">
        {sortedFiles.map((file) => (
          <FileItem
            key={file.path}
            path={file.path}
            name={file.name}
            active={activeFilePath === file.path}
            onSelect={onSelectFile}
          />
        ))}
      </nav>
    </div>
  );
}
