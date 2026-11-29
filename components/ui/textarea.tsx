"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

type TextareaProps = React.ComponentProps<"textarea"> & {
  /** Shows "used / max" under the box when set. */
  maxChars?: number;
  counterLabel?: (used: number, max: number) => string;
};

function Textarea({ className, maxChars, counterLabel, onChange, defaultValue, value, ...props }: TextareaProps) {
  const [length, setLength] = React.useState(String(value ?? defaultValue ?? "").length);
  return (
    <div className="flex flex-col gap-1">
      <textarea
        data-slot="textarea"
        className={cn(
          "min-h-32 w-full rounded-input border border-input bg-white px-3 py-2 text-base text-ink-900 placeholder:text-ink-600/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-50 aria-invalid:border-danger-600",
          className,
        )}
        maxLength={maxChars}
        defaultValue={defaultValue}
        value={value}
        onChange={(e) => {
          setLength(e.target.value.length);
          onChange?.(e);
        }}
        {...props}
      />
      {maxChars ? (
        <p className={cn("text-end text-sm", length >= maxChars ? "text-danger-600" : "text-ink-600")} aria-live="polite">
          {counterLabel ? counterLabel(length, maxChars) : `${length} / ${maxChars}`}
        </p>
      ) : null}
    </div>
  );
}

export { Textarea };
