import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { OG_LOCALE, asLocale } from "@/i18n/routing";
import SkrebeApp from "./SkrebeApp";

/**
 * Page metadata **overrides** the root layout's, so a static `metadata` export
 * here left the editor's tab title, share card, and `og:locale` in English on
 * `/kea` no matter what the root layout resolved. It also hard-coded
 * `locale: "en_US"`, which was simply wrong under `/kea`.
 *
 * Same shape as the marketing landing page (spec 068): read `getLocale()`
 * rather than taking `params`, since next-intl has already negotiated the
 * value and threading the segment through only widens it to `string` and
 * narrows it back.
 *
 * `skrebeMeta` is deliberately **not** in `APP_NAMESPACES`
 * (`src/i18n/client-namespaces.ts`): this runs on the server and the strings
 * never reach a client component, so shipping them across the RSC boundary
 * would be pure payload on a `force-dynamic` route (ADR-0033).
 */
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations({ locale, namespace: "skrebeMeta" });

  const shareTitle = t("shareTitle");
  const shareDescription = t("shareDescription");

  return {
    title: t("title"),
    description: t("description"),
    openGraph: {
      title: shareTitle,
      description: shareDescription,
      type: "website",
      locale: OG_LOCALE[asLocale(locale)],
      siteName: t("title"),
    },
    twitter: {
      card: "summary",
      title: shareTitle,
      description: shareDescription,
    },
  };
}

export default function SkrebePage() {
  return <SkrebeApp />;
}
