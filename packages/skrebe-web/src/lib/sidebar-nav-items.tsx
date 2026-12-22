import type { ReactNode } from "react";

export interface SidebarNavItem {
  id: string;
  /**
   * Key under the `appNav` namespace, not a display string — resolved by
   * `Sidebar` at render (spec 070 FR-003). Unlike `NAV_ITEMS`, this list is
   * built by a function rather than frozen at module scope, so a literal here
   * would not have cached across requests; it is a key for consistency with
   * `nav-items.ts` and so both nav surfaces read one set of catalog entries.
   */
  labelKey: string;
  shortcut?: string;
  icon: ReactNode;
  type: "button" | "link";
  href?: string;
  /** See `NavItem.comingSoon` in `nav-items.ts`. */
  comingSoon?: boolean;
  onClick?: () => void;
  isActive?: (activeBundleId: string | null) => boolean;
}

interface SidebarNavCallbacks {
  onNewBundle: () => void;
  onGoHome: () => void;
}

export function getSidebarNavItems(
  callbacks: SidebarNavCallbacks
): SidebarNavItem[] {
  return [
    {
      id: "new-document",
      labelKey: "newDocument",
      shortcut: "\u2318N",
      icon: (
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 4v16m8-8H4"
          />
        </svg>
      ),
      type: "button",
      onClick: callbacks.onNewBundle,
    },
    {
      id: "dashboard",
      labelKey: "dashboard",
      icon: (
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
          />
        </svg>
      ),
      type: "button",
      onClick: callbacks.onGoHome,
      isActive: (activeBundleId) => activeBundleId === null,
    },
    {
      id: "papia-asr",
      labelKey: "papia",
      icon: (
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 11a7 7 0 01-14 0m14 0a7 7 0 00-14 0m14 0v1a7 7 0 01-14 0v-1m14 0H5m7 7v3m-3 0h6"
          />
        </svg>
      ),
      type: "link",
      href: "/papia",
      comingSoon: true,
    },
    {
      id: "dictionary",
      labelKey: "dictionary",
      icon: (
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.75}
            d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
          />
        </svg>
      ),
      type: "link",
      href: "/dictionary",
    },
    {
      id: "marketplace",
      labelKey: "marketplace",
      icon: (
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.75}
            d="M4 7l1.5-3h13L20 7M4 7h16M4 7v12a1 1 0 001 1h14a1 1 0 001-1V7M9 11h6"
          />
        </svg>
      ),
      type: "link",
      href: "/marketplace",
    },
  ];
}
