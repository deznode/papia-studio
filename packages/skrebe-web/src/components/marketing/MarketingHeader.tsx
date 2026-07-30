import Link from "next/link";
import { SkrebeIcon } from "@/components/icons/SkrebeIcon";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CtaLink } from "./primitives/CtaLink";
import { MobileNavMenu } from "./MobileNavMenu";
import { NAV_LINKS } from "./nav-links";
import { MUTED_LINK } from "./content";

export function MarketingHeader() {
  return (
    // `--header-h` is the token anchor landings and the docs ToC both derive
    // their offsets from; it must stay this element's height.
    <header className="sticky top-0 z-40 flex h-[var(--header-h)] items-center gap-3 border-b border-border bg-background/95 px-[clamp(16px,4vw,40px)] backdrop-blur-[10px] supports-[backdrop-filter]:bg-background/75">
      <Link
        href="/"
        className="flex items-center gap-2.5 text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      >
        {/* No `rounded-md`: the mark's own 32×32 rect already carries rx=7. */}
        <SkrebeIcon className="h-6 w-6 shrink-0" />
        {/* The mark alone carries the brand on the narrowest phones; the
            wordmark returns as soon as there is room. Measured: with the
            wordmark shown, the header needs 357px, so 420px is the first
            comfortable step. */}
        <span className="hidden text-[15px] font-bold tracking-[-0.01em] whitespace-nowrap min-[420px]:inline">
          Papia Studio
        </span>
      </Link>

      <nav className="ml-auto flex items-center gap-[clamp(10px,2vw,20px)] text-[14px]">
        {/* Inline from `sm` up; below that the same links live in the
            disclosure menu, so nothing is unreachable on a phone. */}
        {NAV_LINKS.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={`hidden sm:inline ${MUTED_LINK}`}
          >
            {label}
          </Link>
        ))}

        <MobileNavMenu />

        {/* 32×32 bordered square (FR-003). `p-0` overrides the sidebar's
            `p-1.5` so the 16px icon centres inside the fixed box. */}
        <ThemeToggle
          className="h-8 w-8 shrink-0 border-border p-0 text-foreground-muted"
          strokeWidth={1.8}
        />

        <CtaLink href="/skrebe" variant="primary" size="sm">
          Open Skrebe
        </CtaLink>
      </nav>
    </header>
  );
}
