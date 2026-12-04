import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

const Tabs = TabsPrimitive.Root;

function TabsList({ className, ...props }) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("inline-flex items-center gap-1 rounded-pill bg-blush-100 p-1", className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "focus-ring inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-pill px-3 text-small whitespace-nowrap sm:px-5 font-semibold text-ink-600 transition-colors duration-150",
        "hover:text-wine-900 data-[state=active]:bg-white data-[state=active]:text-wine-900 data-[state=active]:shadow-1 disabled:opacity-45",
        className
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }) {
  return <TabsPrimitive.Content data-slot="tabs-content" className={cn("focus-ring rounded-field", className)} {...props} />;
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
