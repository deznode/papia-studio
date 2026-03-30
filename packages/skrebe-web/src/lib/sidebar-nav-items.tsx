import type { ReactNode } from "react";

export interface SidebarNavItem {
  id: string;
  label: string;
  shortcut?: string;
  icon: ReactNode;
  type: "button" | "link";
  href?: string;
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
      label: "New Document",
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
      label: "Dashboard",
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
      label: "Papia ASR",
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
    },
  ];
}
