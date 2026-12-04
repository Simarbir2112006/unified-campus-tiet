import { useRef } from "react";

// Radix only returns focus to a DialogTrigger; our dialogs are opened from several buttons,
// so remember the opener and focus it again after the dialog closes.
export function useReturnFocus() {
  const opener = useRef(null);
  return {
    remember: () => {
      opener.current = document.activeElement;
    },
    restore: () => requestAnimationFrame(() => opener.current?.isConnected && opener.current.focus()),
  };
}
