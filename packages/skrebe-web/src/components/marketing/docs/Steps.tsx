import { Children, type ReactNode } from "react";

interface StepsProps {
  children: ReactNode;
}

export function Steps({ children }: StepsProps) {
  const items = Children.toArray(children);
  return (
    <ol className="my-6 space-y-6">
      {items.map((child, idx) => (
        <li key={idx} className="flex gap-4">
          <span
            className="mt-[2px] inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
            aria-hidden="true"
          >
            {idx + 1}
          </span>
          <div className="min-w-0 flex-1 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
            {child}
          </div>
        </li>
      ))}
    </ol>
  );
}
