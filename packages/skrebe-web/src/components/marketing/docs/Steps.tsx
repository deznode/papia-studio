import { Children, type ReactNode } from "react";

interface StepsProps {
  children: ReactNode;
}

export function Steps({ children }: StepsProps) {
  const items = Children.toArray(children);
  return (
    <ol className="my-6 flex list-none flex-col gap-[22px] pl-0">
      {items.map((child, idx) => (
        <li key={idx} className="flex gap-4">
          <span
            className="mt-0.5 inline-flex size-6 flex-none items-center justify-center rounded-full bg-primary/10 text-[12px] font-semibold text-primary"
            aria-hidden="true"
          >
            {idx + 1}
          </span>
          {/* `min-w-0` is the P1 mechanism: without it a wide code fence inside
              a step pins this column to its min-content width and the page
              scrolls sideways. Do not remove it. */}
          <div className="min-w-0 flex-1 [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
            {child}
          </div>
        </li>
      ))}
    </ol>
  );
}
