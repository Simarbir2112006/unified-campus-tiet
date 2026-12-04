import { Children, cloneElement, isValidElement, useId } from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { Label } from "./label";

/** A label, one control, an optional hint and an error (icon + text, never
 * colour alone). Wires id, aria-describedby and aria-invalid onto the control. */
function Field({ label, hint, error, labelHidden = false, labelAside, className, children, id: givenId }) {
  const autoId = useId();
  const id = givenId || autoId;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const control = Children.only(children);

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex min-h-6 items-end justify-between gap-3">
        <Label htmlFor={id} className={cn(labelHidden && "sr-only")}>
          {label}
        </Label>
        {labelAside}
      </div>
      {isValidElement(control) &&
        cloneElement(control, {
          id,
          "aria-invalid": error ? true : control.props["aria-invalid"],
          "aria-describedby": [control.props["aria-describedby"], hintId, errorId].filter(Boolean).join(" ") || undefined,
        })}
      {hint && (
        <p id={hintId} className="text-small text-ink-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="flex items-start gap-1.5 text-small font-medium text-danger">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export { Field };
