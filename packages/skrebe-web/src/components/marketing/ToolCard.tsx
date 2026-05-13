import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import type { Tool } from "./tools";

type ToolCardProps = Omit<Tool, "id">;

export function ToolCard({
  name,
  description,
  audiences,
  cta,
  install,
  Mark,
}: ToolCardProps) {
  return (
    <Card className="flex h-full flex-col gap-3 p-6">
      <div className="flex items-center gap-3">
        <Mark className="h-7 w-7 shrink-0 shadow-sm" />
        <h3 className="text-lg font-semibold text-foreground">{name}</h3>
      </div>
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
          {cta.external ? (
            <a href={cta.href} target="_blank" rel="noopener noreferrer">
              {cta.label}
            </a>
          ) : (
            <Link href={cta.href}>{cta.label}</Link>
          )}
        </Button>
      </div>
    </Card>
  );
}
