import * as React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

export type SearchInputProps = React.InputHTMLAttributes<HTMLInputElement>;

const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, ...props }, ref) => {
    return (
      <div className={cn("relative", className)}>
        <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-foreground-muted" />
        <Input
          type="search"
          placeholder="Search documents..."
          className="h-9 w-full max-w-[320px] border-border-muted bg-background pl-9 transition-colors focus:border-ring"
          ref={ref}
          {...props}
        />
      </div>
    );
  }
);
SearchInput.displayName = "SearchInput";

export { SearchInput };
