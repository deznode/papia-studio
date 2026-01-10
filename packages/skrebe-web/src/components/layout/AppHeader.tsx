import { SearchInput } from "@/components/ui/SearchInput";

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export function AppHeader({ title, subtitle, actions }: AppHeaderProps) {
  return (
    <header className="h-16 border-b border-border bg-background px-6 flex items-center justify-between sticky top-0 z-10">
      <div className="flex items-center gap-8 flex-1">
        <div>
          {title && <h1 className="text-lg font-semibold text-foreground">{title}</h1>}
          {subtitle && (
            <p className="text-sm text-foreground-muted">{subtitle}</p>
          )}
        </div>
        <div className="max-w-md w-full">
           <SearchInput />
        </div>
      </div>
      
      <div className="flex items-center gap-3">
        {actions}
      </div>
    </header>
  );
}
