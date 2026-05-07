import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { Tool } from "./tools";

export function ToolCard({
  name,
  description,
  audiences,
  cta,
  install,
}: Omit<Tool, "id">) {
  return (
    <Card className="flex h-full flex-col gap-3 p-6">
      <h3 className="text-lg font-semibold text-foreground">{name}</h3>
      <p className="text-sm text-foreground-muted">{description}</p>
      <div className="flex flex-wrap gap-1.5">
        {audiences.map((a) => (
          <Badge key={a} variant="secondary">
            {a}
          </Badge>
        ))}
      </div>
      {install ? (
        <code className="block rounded bg-background-tertiary px-2 py-1 font-mono text-xs">
          {install}
        </code>
      ) : null}
      <div className="mt-auto pt-2">
        <Button asChild size="sm" variant="secondary">
          <a
            href={cta.href}
            {...(cta.external ? { target: "_blank", rel: "noopener" } : {})}
          >
            {cta.label}
          </a>
        </Button>
      </div>
    </Card>
  );
}
