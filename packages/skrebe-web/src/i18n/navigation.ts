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
 * `createNavigation` also returns `redirect` and `getPathname`; they are left
 * undestructured until something needs them, so the barrel names only what the
 * app actually imports.
 */
export const { Link, usePathname, useRouter } = createNavigation(routing);
