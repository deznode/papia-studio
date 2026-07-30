import Link from "next/link";
import { FlagBar } from "@/components/FlagBar";
import { REPO_URL } from "@/lib/docs/links";

/** Shared by every footer link. */
const LINK_CLASS =
  "text-foreground-muted transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none";

export function Footer() {
  return (
    <footer className="mt-auto">
      {/* Full-bleed and flush — no radius, no gutter. This is the one place
          flag colours are allowed to appear (FlagBar reservation, FR-001). */}
      <FlagBar className="h-1" />
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-4 px-[clamp(20px,4vw,40px)] py-[26px]">
        <span className="text-[13px] text-foreground-faint">
          © {new Date().getFullYear()} Papia Studio
        </span>
        <div className="flex flex-wrap items-center gap-[18px] text-[13px]">
          <Link href="/docs" className={LINK_CLASS}>
            Docs
          </Link>
          <Link href="/#tools" className={LINK_CLASS}>
            Tools
          </Link>
          {/* Was an icon-only link; the design makes it text (T-07). */}
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={LINK_CLASS}
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
