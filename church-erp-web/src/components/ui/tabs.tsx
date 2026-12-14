"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;
const TabsList = ({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) => (
  <TabsPrimitive.List className={cn("flex w-full gap-1 overflow-x-auto border-b border-[color:var(--color-border)]", className)} {...props} />
);
const TabsTrigger = ({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) => (
  <TabsPrimitive.Trigger className={cn("shrink-0 border-b-2 border-transparent px-4 py-3 text-sm font-semibold text-[color:var(--color-muted)] outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)] data-[state=active]:border-[color:var(--color-accent)] data-[state=active]:text-[color:var(--color-accent)]", className)} {...props} />
);
const TabsContent = ({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) => (
  <TabsPrimitive.Content className={cn("mt-6 outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-accent)]", className)} {...props} />
);
export { Tabs, TabsList, TabsTrigger, TabsContent };
