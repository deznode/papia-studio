import { TOOLS } from "./tools";
import { ToolCard } from "./ToolCard";

// Per-card transforms — emitted as inline style because Tailwind 4's JIT
// scanner only reads class names from literal JSX, not JS array strings.
const SCATTERED = [
  "translate(-12px, -8px) rotate(-3deg)",
  "translate(8px, -12px) rotate(2deg)",
  "translate(12px, 4px) rotate(-2deg)",
  "translate(-8px, 12px) rotate(3deg)",
  "translate(4px, 8px) rotate(-1deg)",
  "translate(12px, -4px) rotate(2deg)",
] as const;

export function ToolGrid() {
  return (
    <div className="group mx-auto grid max-w-5xl grid-cols-1 gap-6 px-6 py-12 md:grid-cols-2 lg:grid-cols-3">
      {TOOLS.map((tool, i) => (
        <div
          key={tool.id}
          data-tool-card
          style={{ transform: SCATTERED[i % SCATTERED.length] }}
          className="transition-transform duration-200 ease-in-out group-focus-within:[transform:none]! group-hover:[transform:none]! motion-reduce:[transform:none]! motion-reduce:transition-none max-md:[transform:none]!"
        >
          <ToolCard
            name={tool.name}
            description={tool.description}
            audiences={tool.audiences}
            cta={tool.cta}
            install={tool.install}
            Mark={tool.Mark}
          />
        </div>
      ))}
    </div>
  );
}
