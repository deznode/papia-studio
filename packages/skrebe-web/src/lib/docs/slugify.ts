export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function headingTextToSlug(children: unknown): string {
  if (typeof children === "string") return slugify(children);
  if (Array.isArray(children)) {
    return slugify(
      children
        .map((c) =>
          typeof c === "string"
            ? c
            : c &&
                typeof c === "object" &&
                "props" in c &&
                typeof (c as { props?: { children?: unknown } }).props
                  ?.children === "string"
              ? ((c as { props: { children: string } }).props
                  .children as string)
              : ""
        )
        .join("")
    );
  }
  return "";
}
