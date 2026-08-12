import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FlagBar } from "@/components/FlagBar";
import { REPO_URL } from "@/lib/docs/links";
import { CONTAINER, GUTTER, MUTED_LINK } from "./content";

export function Footer() {
  const t = useTranslations();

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
          {/* The first two reuse the header's labels rather than declaring
              their own — they are the same two destinations, and a second
              catalog entry is a second place for them to drift. */}
          <Link href="/docs" className={MUTED_LINK}>
            {t("nav.docs")}
          </Link>
          <Link href="/#tools" className={MUTED_LINK}>
            {t("nav.tools")}
          </Link>
          <Link href="/privacy" className={MUTED_LINK}>
            {t("footer.privacy")}
          </Link>
          {/* A proper noun — not translated, so not in the catalog. */}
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
