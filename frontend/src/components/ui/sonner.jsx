import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";
import { Toaster as Sonner } from "sonner";

/** Mount once. Call `toast("...")`, `toast.success(...)` or `toast.error(...)` from "sonner". */
function Toaster(props) {
  return (
    <Sonner
      className="ui print:hidden"
      position="bottom-right"
      closeButton
      icons={{
        success: <CircleCheck aria-hidden="true" className="size-[18px] text-success" />,
        info: <Info aria-hidden="true" className="size-[18px] text-info" />,
        warning: <TriangleAlert aria-hidden="true" className="size-[18px] text-warning" />,
        error: <CircleAlert aria-hidden="true" className="size-[18px] text-danger" />,
      }}
      toastOptions={{
        classNames: { toast: "font-sans !rounded-field !shadow-2", title: "!text-body !font-medium", description: "!text-small !text-ink-600" },
      }}
      style={{
        "--normal-bg": "var(--color-white)",
        "--normal-text": "var(--color-ink-900)",
        "--normal-border": "var(--color-blush-200)",
        "--border-radius": "var(--radius-field)",
      }}
      {...props}
    />
  );
}

export { Toaster };
