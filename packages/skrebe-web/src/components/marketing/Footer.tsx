import { FlagBar } from "@/components/FlagBar";
import { GithubIcon } from "./GithubIcon";

export function Footer() {
  return (
    <footer className="mt-auto">
      <FlagBar />
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-6 text-sm text-foreground-muted">
        <span>© {new Date().getFullYear()} Papia Studio</span>
        <a
          href="https://github.com/deznode/papia-studio"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-foreground"
          aria-label="Papia Studio on GitHub"
        >
          <GithubIcon className="h-4 w-4" />
        </a>
      </div>
    </footer>
  );
}
