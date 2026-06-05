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
    <div
      className="my-6 overflow-hidden rounded-lg border border-border text-sm [&_pre]:overflow-x-auto [&_pre]:p-4"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

function langFromClassName(className: string | undefined): string {
  if (!className) return "text";
  const m = /language-([\w-]+)/.exec(className);
  return m ? (m[1] ?? "text") : "text";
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
  const text = element.props.children;
  if (typeof text !== "string") return null;
  return {
    code: text.replace(/\n$/, ""),
    lang: langFromClassName(element.props.className),
  };
}

function HeadingAnchor({
  level,
  children,
  ...rest
}: { level: 2 | 3 | 4 } & ComponentPropsWithoutRef<"h2">) {
  const id = headingTextToSlug(children);
  const baseClass =
    level === 2
      ? "mt-10 mb-3 scroll-mt-24 text-2xl font-semibold tracking-tight"
      : level === 3
        ? "mt-8 mb-2 scroll-mt-24 text-xl font-semibold tracking-tight"
        : "mt-6 mb-2 scroll-mt-24 text-lg font-semibold tracking-tight";
  const Tag = `h${level}` as "h2" | "h3" | "h4";
  return (
    <Tag id={id} className={`${baseClass} group`} {...rest}>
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
    <p className="my-4 leading-7" {...props} />
  ),
  ul: (props: ComponentPropsWithoutRef<"ul">) => (
    <ul className="my-4 ml-6 list-disc space-y-2" {...props} />
  ),
  ol: (props: ComponentPropsWithoutRef<"ol">) => (
    <ol className="my-4 ml-6 list-decimal space-y-2" {...props} />
  ),
  li: (props: ComponentPropsWithoutRef<"li">) => (
    <li className="leading-7" {...props} />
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
      className={`rounded border border-border-muted bg-background-tertiary px-1 py-0.5 font-mono text-[0.85em] text-foreground ${className ?? ""}`}
      {...props}
    />
  ),
  pre: ({ children }: ComponentPropsWithoutRef<"pre">) => {
    const extracted = extractCodeChild(children);
    if (extracted) {
      return <CodeBlock code={extracted.code} lang={extracted.lang} />;
    }
    return <pre>{children}</pre>;
  },
  Callout,
  Kbd,
  Steps,
};

export type MdxComponents = typeof mdxComponents;
