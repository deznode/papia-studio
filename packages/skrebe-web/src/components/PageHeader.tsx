import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  icon?: ReactNode;
  actions?: ReactNode;
  maxWidth?: string;
}

export function PageHeader({
  title,
  icon,
  actions,
  maxWidth = 'max-w-4xl',
}: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div
        className={cn(
          'mx-auto flex h-14 items-center justify-between px-4 sm:px-6',
          maxWidth,
        )}
      >
        {/* Left: Back link + divider + icon + title */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-1.5 p-1.5 hover:bg-background-tertiary rounded-md text-foreground-muted hover:text-foreground transition-colors"
            title="Back to Skrebe"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-xs font-medium hidden sm:inline">Back</span>
          </Link>
          <div className="h-4 w-px bg-border" />
          <div className="flex items-center gap-2">
            {icon}
            <h1 className="text-sm font-bold text-foreground">{title}</h1>
          </div>
        </div>

        {/* Right: page-specific actions slot */}
        {actions && (
          <div className="flex items-center gap-3">{actions}</div>
        )}
      </div>
    </header>
  );
}
