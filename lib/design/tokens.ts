/**
 * Brand colours as plain hex values, for places that can't use the Tailwind
 * tokens: generated images (Open Graph) and HTML emails. Components must use the
 * Tailwind token classes instead. Keep in sync with app/globals.css.
 */
export const tokens = {
  coral500: "#E8573A",
  coral700: "#B83F24",
  saffron400: "#F4B43C",
  cream50: "#FFF3E6",
  ink900: "#2B1B17",
  ink600: "#4A3A34",
  teal600: "#2E9E8F",
  white: "#FFFFFF",
} as const;
