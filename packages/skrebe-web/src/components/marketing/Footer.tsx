import Link from "next/link";
import { FlagBar } from "@/components/FlagBar";
import { REPO_URL } from "@/lib/docs/links";
import { CONTAINER, GUTTER, MUTED_LINK } from "./content";

export function Footer() {
  return (
    <footer className="mt-auto">
      {/* Full-bleed and flush — no radius, no gutter. This is the one place
          flag colours are allowed to appear (FlagBar reservation, FR-001). */}
      <FlagBar className="h-1" />
      <div
        className={`${CONTAINER} ${GUTTER} flex flex-wrap items-center justify-between gap-4 py-[26px]`}
      >
        <span className="text-[13px] text-foreground-faint">
          © {new Date().getFullYear()} Papia Studio
        </span>
        <div className="flex flex-wrap items-center gap-[18px] text-[13px]">
          <Link href="/docs" className={MUTED_LINK}>
            Docs
          </Link>
          <Link href="/#tools" className={MUTED_LINK}>
            Tools
          </Link>
          <Link href="/privacy" className={MUTED_LINK}>
            Privacy
          </Link>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={MUTED_LINK}
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  );
}
