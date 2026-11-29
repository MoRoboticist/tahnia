import { cn } from "@/lib/utils";

/**
 * Placeholder Tahnia logo (docs/brief.md → Design system → Logo mark) until
 * the final SVG is supplied: a coral rounded speech bubble with a tail at the
 * bottom left, a cream four-point spark in the centre and a saffron dot at the
 * top right. Swap the <svg> body for the real artwork when it arrives.
 * The mark is not mirrored in right-to-left layouts.
 */
export function LogoMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("size-10 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      data-testid="logo-mark"
    >
      {/* Bubble with tail at the bottom left */}
      <path
        className="fill-coral-500"
        d="M14 4h22c5.5 0 10 4.5 10 10v14c0 5.5-4.5 10-10 10H18l-9 7c-.8.6-2 0-1.8-1l1.5-6.6C5.6 36 2 32.4 2 28V14C2 8.5 6.5 4 12 4z"
      />
      {/* Four-point spark */}
      <path
        className="fill-cream-50"
        d="M24 11.5c.6 4.9 2.6 6.9 7.5 7.5-4.9.6-6.9 2.6-7.5 7.5-.6-4.9-2.6-6.9-7.5-7.5 4.9-.6 6.9-2.6 7.5-7.5z"
        transform="translate(0 2)"
      />
      {/* Saffron dot at the top right */}
      <circle className="fill-saffron-400" cx="40" cy="9" r="4" />
    </svg>
  );
}

type LogoProps = {
  /** "en" shows the Latin wordmark first; "ar" shows the Arabic wordmark. */
  locale: "en" | "ar";
  className?: string;
  label: string;
};

/** Both lockups: mark + "tahnia" (ink-900, 700) or "تهنئة" (coral-700, 600). */
export function Logo({ locale, className, label }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)} aria-label={label} role="img">
      <LogoMark />
      {locale === "ar" ? (
        <span lang="ar" className="text-xl font-semibold text-coral-700" aria-hidden>
          تهنئة
        </span>
      ) : (
        <span lang="en" className="text-xl font-bold lowercase text-ink-900" aria-hidden>
          tahnia
        </span>
      )}
    </span>
  );
}
