import { clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge our token names (src/styles/ui.css), or it reads
// `text-body` as a colour and drops `text-primary-foreground`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["display", "h1", "h2", "h3", "lead", "body", "nav", "small", "caption"],
      radius: ["chip", "field", "card", "modal", "pill"],
      shadow: ["1", "2", "3"],
      tracking: ["caption", "eyebrow"],
      ease: ["out", "press"],
    },
  },
});

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
