import { Switch as SwitchPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

/** 44x24 track; the ::after keeps a 44px tall hit area. */
function Switch({ className, ...props }) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "focus-ring peer relative inline-flex h-6 w-11 shrink-0 items-center rounded-pill border-[1.5px] border-ink-600 bg-blush-200 transition-colors duration-150",
        "after:absolute after:-inset-y-2.5 after:inset-x-0 after:content-['']",
        "data-[state=checked]:border-primary data-[state=checked]:bg-primary disabled:opacity-45",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          "pointer-events-none block size-[18px] rounded-pill bg-white shadow-1 transition-transform duration-150 ease-out",
          "translate-x-[2px] data-[state=checked]:translate-x-[20px]"
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
