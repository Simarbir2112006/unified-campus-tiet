import { cn } from "@/lib/utils";
import { fieldBase } from "./input";

function Textarea({ className, ...props }) {
  return <textarea data-slot="textarea" className={cn(fieldBase, "min-h-28 py-3 leading-normal", className)} {...props} />;
}

export { Textarea };
