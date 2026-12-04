import { createContext, useContext } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Select as SelectPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { fieldBase } from "./input";

// <Field> hands id / aria-* to its child; the Radix Root renders no element,
// so pass them on to the trigger, where the label must point.
const FieldProps = createContext({});

function Select({ id, "aria-invalid": invalid, "aria-describedby": describedBy, children, ...props }) {
  return (
    <SelectPrimitive.Root {...props}>
      <FieldProps.Provider value={{ id, "aria-invalid": invalid, "aria-describedby": describedBy }}>{children}</FieldProps.Provider>
    </SelectPrimitive.Root>
  );
}
const SelectGroup = SelectPrimitive.Group;
const SelectValue = SelectPrimitive.Value;

function SelectTrigger({ className, children, ...props }) {
  const fieldProps = useContext(FieldProps);
  return (
    <SelectPrimitive.Trigger
      {...fieldProps}
      data-slot="select-trigger"
      className={cn(fieldBase, "flex h-12 items-center justify-between gap-2 text-left data-[placeholder]:text-ink-600", className)}
      {...props}
    >
      <span className="truncate">{children}</span>
      <SelectPrimitive.Icon asChild>
        <ChevronDown aria-hidden="true" className="size-[18px] shrink-0 text-ink-600" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

function SelectContent({ className, children, position = "popper", ...props }) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        position={position}
        sideOffset={6}
        className={cn(
          "ui z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-y-auto rounded-field border border-border bg-white p-1.5 shadow-2",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
          className
        )}
        {...props}
      >
        <SelectPrimitive.Viewport>{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

function SelectLabel({ className, ...props }) {
  return <SelectPrimitive.Label className={cn("eyebrow-text px-3 pt-2 pb-1 text-burgundy-700", className)} {...props} />;
}

function SelectItem({ className, children, ...props }) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex min-h-11 cursor-pointer items-center rounded-chip py-2 pr-9 pl-3 text-body outline-none select-none",
        "data-[highlighted]:bg-tint data-[disabled]:pointer-events-none data-[disabled]:opacity-45",
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="absolute right-3">
        <Check aria-hidden="true" className="size-4 text-primary" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );
}

function SelectSeparator({ className, ...props }) {
  return <SelectPrimitive.Separator className={cn("my-1.5 h-px bg-border", className)} {...props} />;
}

export { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue };
