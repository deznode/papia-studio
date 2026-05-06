"use client";

interface FileItemProps {
  path: string;
  name: string;
  active: boolean;
  onSelect: (path: string) => void;
}

const MD_EXT_RE = /\.(md|mdx)$/i;

function stripMarkdownExtension(name: string): string {
  return name.replace(MD_EXT_RE, "");
}

export function FileItem({ path, name, active, onSelect }: FileItemProps) {
  const display = stripMarkdownExtension(name);
  return (
    <button
      onClick={() => onSelect(path)}
      title={path}
      className={`group flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
        active
          ? "bg-primary/10 text-primary"
          : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
      }`}
    >
      <div className="flex items-center gap-2.5 overflow-hidden">
        <svg
          className={`h-4 w-4 flex-shrink-0 ${
            active ? "text-primary" : "text-foreground-faint"
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
          />
        </svg>
        <span className="truncate">{display}</span>
      </div>
      {active && (
        <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary"></div>
      )}
    </button>
  );
}
