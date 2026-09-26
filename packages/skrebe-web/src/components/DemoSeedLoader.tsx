"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "@/i18n/navigation";

/**
 * Invisible component that detects ?seed=demo in the URL,
 * populates IndexedDB with demo fixture data, cleans the URL,
 * and redirects to the first demo document.
 *
 * Renders nothing — placed in root layout for global detection.
 */
export function DemoSeedLoader() {
  const router = useRouter();
  const hasRun = useRef(false);
  // Separate from the seeding effect on purpose: clearing a flag in *its*
  // cleanup would let StrictMode's simulated unmount cancel the dev redirect,
  // since `hasRun` then blocks the re-run.
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (hasRun.current) return;

    const params = new URLSearchParams(window.location.search);
    if (params.get("seed") !== "demo") return;

    hasRun.current = true;

    // Clean URL immediately to prevent re-triggering on refresh. The path is
    // read from `window.location`, like the query: `replaceState` needs the
    // real, locale-prefixed URL.
    params.delete("seed");
    const path = window.location.pathname;
    const cleanUrl = params.toString() ? `${path}?${params.toString()}` : path;
    window.history.replaceState({}, "", cleanUrl);

    // Dynamic import keeps seed code out of main bundle
    import("@/lib/seed/seed-demo")
      .then(({ seedDemo }) => seedDemo())
      .then((result) => {
        // Unmounted mid-seed — a locale switch remounts everything under
        // `[locale]`. `router` still carries the old locale, so navigating
        // with it would undo the switch.
        if (!mounted.current) return;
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
  }, [router]);

  return null;
}
