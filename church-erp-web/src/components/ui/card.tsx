import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-[var(--radius-surface)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]", className)} {...props} />;
}
