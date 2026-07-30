"use client";

import { useEffect, useState } from "react";
import { Eyebrow } from "@/components/marketing/primitives/Eyebrow";
import { ISSUES_URL } from "@/lib/docs/links";

export interface TocHeading {
  id: string;
  text: string;
}

const FOOTER_LINK_CLASS =
  "text-[12.5px] text-foreground-muted transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none";

/**
 * "On this page" — the table of contents long articles lacked entirely
 * (audit P2-2).
 *
 * Ids come from the server via `extractH2Headings`, which slugifies with the
 * same `headingTextToSlug` the MDX renderer uses, so a rail href can never
 * point at an id the page does not have.
 */
export function TocRail({
  headings,
  editUrl,
}: {
  headings: TocHeading[];
  editUrl: string;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (headings.length === 0) return;

    // Accumulated across callbacks, because a callback only carries the
    // headings whose intersection *changed*. Picking `entries[0]` from a
    // single callback highlights whichever heading last crossed the boundary,
    // which reads as the rail jumping backwards when you scroll up.
    const intersecting = new Set<string>();
    const order = headings.map((h) => h.id);

    const observer = new IntersectionObserver(
      (observed) => {
        for (const entry of observed) {
          if (entry.isIntersecting) intersecting.add(entry.target.id);
          else intersecting.delete(entry.target.id);
        }
        // The topmost heading still in the band wins.
        const first = order.find((id) => intersecting.has(id));
        if (first) setActiveId(first);
      },
      // Top offset clears the 56px sticky header; the -70% bottom keeps the
      // active band near the top of the viewport rather than the middle, so
      // the highlight tracks what you are reading, not what you scrolled past.
      { rootMargin: "-80px 0px -70% 0px" }
    );

    for (const heading of headings) {
      const el = document.getElementById(heading.id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [headings]);

  // No empty bordered column on short articles.
  if (headings.length === 0) return null;

  return (
    <>
      <Eyebrow className="mb-3">ON THIS PAGE</Eyebrow>

      <div className="border-l border-border">
        {headings.map((heading) => {
          const active = heading.id === activeId;
          return (
            <a
              key={heading.id}
              href={`#${heading.id}`}
              aria-current={active ? "location" : undefined}
              className={`-ml-px block border-l-2 px-3 py-1.5 text-[13px] leading-[1.45] transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
                active
                  ? "border-l-primary text-foreground"
                  : "border-transparent text-foreground-muted hover:text-foreground"
              }`}
            >
              {heading.text}
            </a>
          );
        })}
      </div>

      <div className="mt-[18px] flex flex-col gap-2 border-t border-border pt-3.5">
        <a
          href={editUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={FOOTER_LINK_CLASS}
        >
          Edit this page
        </a>
        <a
          href={ISSUES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={FOOTER_LINK_CLASS}
        >
          Suggest a fix
        </a>
      </div>
    </>
  );
}
