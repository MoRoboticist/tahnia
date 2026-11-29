import { getDesign } from "@/lib/boards/designs";
import { cn } from "@/lib/utils";

/** The board's title block on its design background. */
export function BoardHeader({
  title,
  subtitle,
  designId,
  className,
  children,
}: {
  title: string;
  subtitle?: React.ReactNode;
  designId: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={cn("overflow-hidden rounded-tile", className)} style={getDesign(designId).style}>
      <div className="flex flex-col gap-2 bg-white/70 px-5 py-8 sm:px-8">
        <h1 dir="auto" className="text-start text-2xl font-bold text-ink-900">
          {title}
        </h1>
        {subtitle ? <div className="text-ink-600">{subtitle}</div> : null}
        {children}
      </div>
    </div>
  );
}
