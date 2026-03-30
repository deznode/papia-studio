import * as React from "react";

import { cn } from "@/lib/utils";

// Assuming cva is not installed, manual variant handling or installing it.
// I'll stick to manual for now to avoid another install if not strictly needed,
// but shadcn uses cva. I'll just use manual object mapping for simplicity
// unless I decide to install cva.
// Simpler implementation without CVA for now to reduce deps.

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?:
    | "default"
    | "secondary"
    | "outline"
    | "destructive"
    | "success"
    | "warning";
}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  const variants = {
    default:
      "border-transparent bg-primary-muted text-primary hover:bg-primary/20",
    secondary:
      "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
    destructive:
      "border-transparent bg-destructive text-destructive-foreground shadow hover:bg-destructive/80",
    outline: "text-foreground",
    success:
      "border-transparent bg-success text-success-foreground hover:bg-success/80",
    warning:
      "border-transparent bg-warning text-warning-foreground hover:bg-warning/80",
  };

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-none",
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export { Badge };
