import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { SkrebeIcon } from "@/components/icons/SkrebeIcon";
import { GithubIcon } from "./GithubIcon";

export function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
        <div className="flex items-center gap-2.5">
          <SkrebeIcon className="h-7 w-7 shrink-0 rounded-md shadow-sm" />
          <span className="font-semibold tracking-tight text-foreground">
            Papia Studio
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/docs"
            className="text-sm font-medium text-foreground-muted hover:text-foreground"
          >
            Docs
          </Link>
          <a
            href="https://github.com/deznode/papia-studio"
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground-muted hover:text-foreground"
            aria-label="Papia Studio on GitHub"
          >
            <GithubIcon className="h-5 w-5" />
          </a>
          <Button asChild size="sm" variant="secondary">
            <Link href="/skrebe">Open Skrebe</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
