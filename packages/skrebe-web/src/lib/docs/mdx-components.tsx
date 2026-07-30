import type { ComponentPropsWithoutRef, ReactElement, ReactNode } from "react";
import { isValidElement } from "react";
import { codeToHtml } from "shiki";
import { Callout } from "@/components/marketing/docs/Callout";
import { Kbd } from "@/components/marketing/docs/Kbd";
import { Steps } from "@/components/marketing/docs/Steps";
import "@/components/marketing/docs/shiki.css";
import { headingTextToSlug } from "@/lib/docs/slugify";

async function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const html = await codeToHtml(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
  });
  return (
    // `max-w-full min-w-0` are the containment guard; `overflow-hidden` clips
    // the highlighted block to the radius and the inner `pre` is what actually
    // scrolls. Deliberately *not* `whitespace-pre-wrap` — reflowing a
    // syntax-highlighted block would break its alignment, and unlike the
    // fallback below this element has a real scroller inside it.
    <div
      className="my-6 max-w-full min-w-0 overflow-hidden rounded-lg border border-border text-sm [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:p-4"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function langFromClassName(className: string | undefined): string {
  if (!className) return "text";
  const m = /language-([\w-]+)/.exec(className);
  return m ? (m[1] ?? "text") : "text";
}

/**
 * Flatten a `<code>`'s children to source text.
 *
 * MDX does not always hand back a bare string: some fences arrive as a
 * single-element array. The old `typeof text !== "string"` check rejected
 * those, dropping them through to the unstyled fallback `<pre>` — which is how
 * two ` ```text ` fences ended up driving `scrollWidth` to 1003px inside a
 * 390px viewport (audit P1-1). Returns null for anything that is not plain
 * text, so a fence containing real elements still takes the fallback.
 */
function flattenText(node: ReactNode): string | null {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) {
    const parts: string[] = [];
    for (const child of node) {
      const text = flattenText(child as ReactNode);
      if (text === null) return null;
      parts.push(text);
    }
    return parts.join("");
  }
  return null;
}

function extractCodeChild(children: ReactNode): {
  code: string;
  lang: string;
} | null {
  if (!isValidElement(children)) return null;
  const element = children as ReactElement<{
    className?: string;
    children?: ReactNode;
  }>;
  if (element.type !== "code") return null;
  const text = flattenText(element.props.children);
  if (text === null) return null;
  return {
    code: text.replace(/\n$/, ""),
    lang: langFromClassName(element.props.className),
  };
}

/**
 * Header height plus 24px of breathing room, so an anchored heading is never
 * hidden underneath the sticky header. The ToC rail's IntersectionObserver
 * reads the same `--header-h` token for its rootMargin.
 */
const SCROLL_MARGIN = "scroll-mt-[calc(var(--header-h)+24px)]";

const HEADING_CLASS = {
  2: "mt-10 mb-3 text-[22px] font-bold tracking-[-0.02em]",
  3: "mt-8 mb-2 text-[18px] font-semibold tracking-[-0.015em]",
  4: "mt-6 mb-2 text-[16px] font-semibold tracking-[-0.01em]",
} as const;

function HeadingAnchor({
  level,
  children,
  ...rest
}: { level: 2 | 3 | 4 } & ComponentPropsWithoutRef<"h2">) {
  const id = headingTextToSlug(children);
  const Tag = `h${level}` as "h2" | "h3" | "h4";
  return (
    <Tag
      id={id}
      className={`${SCROLL_MARGIN} ${HEADING_CLASS[level]} group`}
      {...rest}
    >
      <a
        href={`#${id}`}
        className="text-foreground no-underline hover:text-primary"
      >
        {children}
      </a>
    </Tag>
  );
}

export const mdxComponents = {
  h1: (props: ComponentPropsWithoutRef<"h1">) => (
    <h1
      className="mt-2 mb-4 text-3xl font-semibold tracking-tight text-foreground"
      {...props}
    />
  ),
  h2: (props: ComponentPropsWithoutRef<"h2">) => (
    <HeadingAnchor level={2} {...props} />
  ),
  h3: (props: ComponentPropsWithoutRef<"h3">) => (
    <HeadingAnchor level={3} {...props} />
  ),
  h4: (props: ComponentPropsWithoutRef<"h4">) => (
    <HeadingAnchor level={4} {...props} />
  ),
  p: (props: ComponentPropsWithoutRef<"p">) => (
    <p className="my-4 text-[16px] leading-[1.65] text-foreground" {...props} />
  ),
  ul: (props: ComponentPropsWithoutRef<"ul">) => (
    <ul
      className="my-4 flex list-disc flex-col gap-2 pl-5 text-[16px]"
      {...props}
    />
  ),
  ol: (props: ComponentPropsWithoutRef<"ol">) => (
    <ol
      className="my-4 flex list-decimal flex-col gap-2 pl-5 text-[16px]"
      {...props}
    />
  ),
  li: (props: ComponentPropsWithoutRef<"li">) => (
    <li className="leading-[1.6]" {...props} />
  ),
  a: ({ href, children, ...rest }: ComponentPropsWithoutRef<"a">) => (
    <a
      href={href}
      className="text-primary underline-offset-2 hover:underline"
      {...rest}
    >
      {children}
    </a>
  ),
  blockquote: (props: ComponentPropsWithoutRef<"blockquote">) => (
    <blockquote
      className="my-6 border-l-2 border-border-muted pl-4 text-foreground-muted italic"
      {...props}
    />
  ),
  table: (props: ComponentPropsWithoutRef<"table">) => (
    <div className="my-6 w-full overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm" {...props} />
    </div>
  ),
  th: (props: ComponentPropsWithoutRef<"th">) => (
    <th
      className="border-b border-border bg-background-secondary px-3 py-2 text-left font-semibold"
      {...props}
    />
  ),
  td: (props: ComponentPropsWithoutRef<"td">) => (
    <td className="border-b border-border px-3 py-2 align-top" {...props} />
  ),
  hr: () => <hr className="my-8 border-border" />,
  code: ({ className, ...props }: ComponentPropsWithoutRef<"code">) => (
    <code
      className={`rounded-[4px] bg-background-tertiary px-[5px] py-[2px] font-mono text-[13.5px] text-foreground ${className ?? ""}`}
      {...props}
    />
  ),
  pre: ({ children }: ComponentPropsWithoutRef<"pre">) => {
    const extracted = extractCodeChild(children);
    if (extracted) {
      return <CodeBlock code={extracted.code} lang={extracted.lang} />;
    }
    // The audit's only page-breaking bug was this element rendering bare.
    // It carries its own containment on purpose: the fallback has to be safe
    // *independently* of extractCodeChild, so the next fence shape nobody
    // anticipated cannot break the page again. `whitespace-pre-wrap` wraps
    // long lines, `overflow-wrap` breaks unbreakable tokens, `overflow-x-auto`
    // scrolls whatever still does not fit, and `max-w-full`/`min-w-0` stop the
    // box widening its container in a flex or grid context.
    return (
      <pre className="my-6 max-w-full min-w-0 overflow-x-auto rounded-lg border border-border bg-background-secondary px-4 py-3.5 font-mono text-[13px] leading-[1.6] [overflow-wrap:break-word] whitespace-pre-wrap text-foreground">
        {children}
      </pre>
    );
  },
  Callout,
  Kbd,
  Steps,
};

export type MdxComponents = typeof mdxComponents;
