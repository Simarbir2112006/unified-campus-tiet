import { useMemo, useRef } from "react";

/** Focus return for dialogs opened without a DialogTrigger (Radix only returns
 * focus to its own trigger). `remember()` when opening (a row-menu item resolves
 * to its "Actions for …" button), `restore()` when closing. */
export function useReturnFocus() {
  const ref = useRef(null);
  return useMemo(
    () => ({
      remember() {
        const el = document.activeElement;
        const menu = el?.closest?.('[role="menu"]');
        ref.current = menu ? document.getElementById(menu.getAttribute("aria-labelledby")) : el;
      },
      restore() {
        const el = ref.current;
        setTimeout(() => el?.isConnected && el.focus());
      },
    }),
    []
  );
}
