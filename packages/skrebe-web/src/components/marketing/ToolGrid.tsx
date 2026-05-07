import { TOOLS } from "./tools";
import { ToolCard } from "./ToolCard";

const SCATTERED = [
  "-translate-x-3 -translate-y-2 -rotate-3",
  "translate-x-2 -translate-y-3 rotate-2",
  "translate-x-3 translate-y-1 -rotate-2",
  "-translate-x-2 translate-y-3 rotate-3",
  "translate-x-1 translate-y-2 -rotate-1",
  "translate-x-3 -translate-y-1 rotate-2",
] as const;

export function ToolGrid() {
  return (
    <div className="group mx-auto grid max-w-5xl grid-cols-1 gap-6 px-6 py-12 md:grid-cols-2 lg:grid-cols-3">
      {TOOLS.map((tool, i) => (
        <div
          key={tool.id}
          className={`${SCATTERED[i]} transition-transform duration-200 ease-in-out group-focus-within:translate-x-0 group-focus-within:translate-y-0 group-focus-within:rotate-0 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:rotate-0 motion-reduce:translate-none motion-reduce:rotate-none motion-reduce:transition-none max-md:translate-none max-md:rotate-none`}
        >
          <ToolCard
            name={tool.name}
            description={tool.description}
            audiences={tool.audiences}
            cta={tool.cta}
            install={tool.install}
          />
        </div>
      ))}
    </div>
  );
}
