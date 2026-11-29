import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold", {
  variants: {
    tone: {
      neutral: "bg-ink-900/8 text-ink-900",
      highlight: "bg-saffron-400/35 text-ink-900",
      success: "bg-teal-600/15 text-ink-900",
      danger: "bg-danger-600/12 text-danger-600",
    },
  },
  defaultVariants: { tone: "neutral" },
});

function Badge({ className, tone, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export { Badge };
