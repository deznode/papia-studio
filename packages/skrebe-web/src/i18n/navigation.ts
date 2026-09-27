import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/**
 * Locale-aware navigation primitives.
 *
 * Use these — not `next/link` — for internal navigation, so a visitor reading
 * `/kea` keeps their prefix when they click through. These work in **server**
 * components, which is what lets `MarketingHeader` stay a server component
 * (see the contract documented in `components/marketing/nav-links.ts`).
 *
 * `createNavigation` also returns `getPathname` and `permanentRedirect`; they
 * are left undestructured until something needs them, so the barrel names only
 * what the app actually imports. `redirect` is here for server components:
 * `next/navigation`'s version drops the prefix, and a signed-in `/kea` visitor
 * then relies on the `NEXT_LOCALE` cookie to get it back.
 * `src/__tests__/locale-aware-navigation.test.ts` keeps the `next/navigation`
 * and `next/link` equivalents out of app code.
 */
export const { Link, redirect, usePathname, useRouter } =
  createNavigation(routing);
