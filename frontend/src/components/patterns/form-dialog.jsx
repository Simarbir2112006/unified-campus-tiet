import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { InlineAlert } from "./states";

/**
 * A dialog that is a form: title, description, fields (`children`), an error line, Cancel + submit.
 * Controlled (`open`, `onOpenChange`) or with a `trigger` element. `onSubmit(event)` gets the native submit event.
 * With no children it is a confirm dialog; `destructive` styles the submit button for irreversible actions.
 */
export function FormDialog({ open, onOpenChange, trigger, title, description, submitLabel = "Save", cancelLabel = "Cancel", onSubmit, submitting = false, error, destructive = false, children, className }) {
  // Radix only returns focus to a DialogTrigger. Opened from a menu item or a row action, remember what had focus instead.
  const returnTo = useRef(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        className={className}
        onOpenAutoFocus={() => (returnTo.current = document.activeElement)}
        onCloseAutoFocus={(e) => {
          const el = returnTo.current;
          if (!trigger && el && el !== document.body && el.isConnected) {
            e.preventDefault();
            el.focus();
          }
        }}
      >
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit?.(e);
          }}
          className="flex min-w-0 flex-col gap-5"
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          {children && <div className="flex flex-col gap-4">{children}</div>}
          {error && <InlineAlert>{error}</InlineAlert>}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">{cancelLabel}</Button>
            </DialogClose>
            <Button type="submit" variant={destructive ? "destructive" : "primary"} loading={submitting}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
