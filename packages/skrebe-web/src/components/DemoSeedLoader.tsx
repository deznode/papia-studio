"use client";

import { useEffect, useRef } from "react";
import { useRouter, usePathname } from "next/navigation";

/**
 * Invisible component that detects ?seed=demo in the URL,
 * populates IndexedDB with demo fixture data, cleans the URL,
 * and redirects to the first demo document.
 *
 * Renders nothing — placed in root layout for global detection.
 */
export function DemoSeedLoader() {
  const router = useRouter();
  const pathname = usePathname();
  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current) return;

    const params = new URLSearchParams(window.location.search);
    if (params.get("seed") !== "demo") return;

    hasRun.current = true;

    // Clean URL immediately to prevent re-triggering on refresh
    params.delete("seed");
    const cleanUrl = params.toString()
      ? `${pathname}?${params.toString()}`
      : pathname;
    window.history.replaceState({}, "", cleanUrl);

    // Dynamic import keeps seed code out of main bundle
    import("@/lib/seed/seed-demo")
      .then(({ seedDemo }) => seedDemo())
      .then((result) => {
        if (result.seeded) {
          console.log("[DemoSeed] Seeded demo data, redirecting to editor");
          router.push(`/editor/${result.firstBundleId}`);
        } else {
          console.log("[DemoSeed] Demo data already exists, skipping");
        }
      })
      .catch((err) => {
        console.error("[DemoSeed] Failed to seed demo data:", err);
      });
  }, [router, pathname]);

  return null;
}
