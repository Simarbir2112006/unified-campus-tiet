import { useLayoutEffect, useRef } from "react";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Fades the element in whenever `key` changes (route changes), without
 * remounting the page, so page state survives. Skipped under reduced motion. */
export function useEnterOnChange(key) {
  const ref = useRef(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!ref.current || prefersReducedMotion() || !ref.current.animate) return;
    ref.current.animate(
      [
        { opacity: 0, transform: "translateY(6px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  }, [key]);
  return ref;
}
