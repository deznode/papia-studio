"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export type Policy = "must" | "should" | "avoid" | "prefer";
export type PolicyChipSize = "sm" | "lg";

export interface PolicyChipProps {
  policy: Policy;
  size?: PolicyChipSize;
  className?: string;
}

const POLICY_TOKEN: Record<Policy, string> = {
  must: "--success",
  should: "--warning",
  avoid: "--destructive",
  prefer: "--primary",
};

const POLICY_LABEL: Record<Policy, string> = {
  must: "MUST",
  should: "SHOULD",
  avoid: "AVOID",
  prefer: "PREFER",
};

const SIZE_CLASSES: Record<PolicyChipSize, string> = {
  sm: "h-[18px] px-1.5 text-[10.5px] gap-1",
  lg: "h-[22px] px-2 text-[12px] gap-1.5",
};

const DOT_SIZE: Record<PolicyChipSize, string> = {
  sm: "h-[5px] w-[5px]",
  lg: "h-[6px] w-[6px]",
};

export const PolicyChip = React.forwardRef<HTMLSpanElement, PolicyChipProps>(
  function PolicyChip({ policy, size = "sm", className }, ref) {
    const token = POLICY_TOKEN[policy];
    const label = POLICY_LABEL[policy];
    const style: React.CSSProperties = {
      background: `oklch(from var(${token}) l c h / 0.12)`,
      color: `var(${token})`,
    };
    const dotStyle: React.CSSProperties = { background: `var(${token})` };
    return (
      <span
        ref={ref}
        data-policy={policy}
        data-size={size}
        className={cn(
          "inline-flex items-center rounded-full font-semibold tracking-[0.05em] uppercase select-none",
          SIZE_CLASSES[size],
          className
        )}
        style={style}
      >
        <span
          aria-hidden="true"
          className={cn("rounded-full", DOT_SIZE[size])}
          style={dotStyle}
        />
        {label}
      </span>
    );
  }
);
