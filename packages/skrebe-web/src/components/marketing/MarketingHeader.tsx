import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SkrebeIcon } from "@/components/icons/SkrebeIcon";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { CtaLink } from "./primitives/CtaLink";
import { MobileNavMenu } from "./MobileNavMenu";
import { NAV_LINKS } from "./nav-links";
import { MUTED_LINK, HERO_LINKS } from "./content";

/**
 * Still a **server** component (the `nav-links.ts` contract): `useTranslations`
 * is next-intl's shared API and resolves from the request config here, so this
 * file needs neither a client directive nor `usePathname()` to read the
 * catalog. Do not name the directive in this comment — the T-06 verification
 * greps this file for it.
 */
export function MarketingHeader() {
  const t = useTranslations();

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
            comfortable step. The product name is not translated. */}
        <span className="hidden text-[15px] font-bold tracking-[-0.01em] whitespace-nowrap min-[420px]:inline">
          Papia Studio
        </span>
      </Link>

      <nav className="ml-auto flex items-center gap-[clamp(10px,2vw,20px)] text-[14px]">
        {/* Inline from `sm` up; below that the same links live in the
            disclosure menu, so nothing is unreachable on a phone. */}
        {NAV_LINKS.map(({ href, messageKey }) => (
          <Link
            key={href}
            href={href}
            className={`hidden sm:inline ${MUTED_LINK}`}
          >
            {t(`nav.${messageKey}`)}
          </Link>
        ))}

        {/* 32×32 bordered squares (FR-003). `p-0` overrides the sidebar's
            `p-1.5` so the 16px icon centres inside the fixed box. The two
            device-level preference controls sit together, as a pair. */}
        <LocaleSwitcher
          className="h-8 w-8 shrink-0 border-border p-0 text-foreground-muted"
          strokeWidth={1.8}
        />
        <ThemeToggle
          className="h-8 w-8 shrink-0 border-border p-0 text-foreground-muted"
          strokeWidth={1.8}
        />

        {/* Deliberately the *same* key and href as the hero's primary CTA:
            these are one call to action shown twice, which is why the Skrebe
            card must say something else (audit P3, asserted in StudioGrid's
            tests). Sharing the key keeps them from drifting apart.

            Hidden below `sm`, where it moves inside the disclosure drawer —
            the same key again, so all three stay one string. */}
        <CtaLink
          href={HERO_LINKS.primaryCta}
          variant="primary"
          size="sm"
          className="hidden sm:inline-flex"
        >
          {t("hero.primaryCta")}
        </CtaLink>

        {/* Last, so the hamburger sits at the edge the drawer opens from and
            is the first control a right thumb reaches. Rendered here rather
            than inside the client component so `hero.primaryCta` resolves on
            the server — see `MobileNavMenu`'s `children` prop. */}
        <MobileNavMenu>
          <CtaLink
            href={HERO_LINKS.primaryCta}
            variant="primary"
            size="md"
            className="w-full"
          >
            {t("hero.primaryCta")}
          </CtaLink>
        </MobileNavMenu>
      </nav>
    </header>
  );
}
