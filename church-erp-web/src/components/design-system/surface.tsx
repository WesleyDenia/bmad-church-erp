import type { HTMLAttributes, ReactNode } from "react";

type SurfaceProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
};

export function Surface({ children, className = "", ...props }: SurfaceProps) {
  return (
    <div
      className={`rounded-[var(--radius-surface)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
