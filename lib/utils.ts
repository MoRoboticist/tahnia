import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge about our custom type and radius scales so it merges them correctly.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["sm", "base", "lg", "xl", "2xl", "3xl"],
      radius: ["input", "card", "tile", "full"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
