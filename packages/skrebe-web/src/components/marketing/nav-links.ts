/**
 * The marketing header's navigation, in handoff order.
 *
 * Hrefs are absolute (`/#tools`, not `#tools`) so `MarketingHeader` can stay a
 * **server** component: the App Router resolves a same-page hash on `/` without
 * a navigation, and cross-navigates from `/docs*` — no `usePathname()`.
 * `html { scroll-behavior: smooth }` (T-02) supplies the animation. next-intl's
 * `Link` adds the `/kea` prefix when one is active, which is why the contract
 * survived the locale segment intact (spec 068).
 *
 * Its own module rather than a const in `MarketingHeader.tsx`, because the
 * mobile disclosure menu is a client component and must not pull a server
 * component's import graph into the browser bundle.
 */
export interface NavLink {
  href: string;
  /** Key under `nav.*` in the message catalogs. */
  messageKey: string;
}

export const NAV_LINKS: readonly NavLink[] = [
  { href: "/#tools", messageKey: "tools" },
  { href: "/#how", messageKey: "howItWorks" },
  { href: "/docs", messageKey: "docs" },
] as const;
