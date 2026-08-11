import { getLocale, getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Callout } from "./Callout";

/**
 * Tells a Kriolu reader that this article is still English.
 *
 * Without it, an English article under `/kea/docs/...` reads as an abandoned
 * translation rather than a documented boundary — the docs are 7,650 words and
 * stay English this wave by design (FR-007).
 *
 * Composes `<Callout type="note">` rather than introducing a new visual. That
 * variant's `border-l-border-muted` treatment touches no `--primary` token, so
 * the UX-020 constraint holds by construction. This is `Callout`'s first real
 * consumer — nothing in `content/docs/` used it.
 *
 * Renders **nothing** on the default locale: an English reader is not in a
 * fallback, so there is nothing to explain.
 */
export async function DocsLocaleNotice({
  quadrant,
  slug,
}: {
  quadrant: string;
  slug: string;
}) {
  const locale = await getLocale();
  if (locale === routing.defaultLocale) return null;

  const t = await getTranslations("docsFallback");
  const englishHref = `/docs/${quadrant}/${slug}`;

  return (
    <Callout type="note" title={t("title")}>
      <p>
        {t("body")}{" "}
        {/* A plain anchor, deliberately — the one link on the site that must
            *leave* the active locale. next-intl's `Link` cannot express this:
            given `locale="en"` it emits `/en/docs/...`, which under
            `localePrefix: "as-needed"` is not the English URL but a 307 to it,
            costing the reader a redirect on the way to the article. The
            canonical English path is the bare one, by construction. */}
        <a
          href={englishHref}
          hrefLang={routing.defaultLocale}
          className="font-semibold text-primary transition-colors duration-150 ease-out hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          {t("link")}
        </a>
      </p>
    </Callout>
  );
}
