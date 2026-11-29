import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/badge";
import type { BoardStatus } from "@/lib/boards/status";

const tone: Record<BoardStatus, "neutral" | "highlight" | "success" | "danger"> = {
  draft: "neutral",
  collecting: "highlight",
  closed: "neutral",
  gift_chosen: "neutral",
  revealed: "success",
  archived: "neutral",
  cancelled: "danger",
};

export async function StatusBadge({ status }: { status: BoardStatus }) {
  const t = await getTranslations("status");
  return (
    <Badge tone={tone[status]} data-testid="board-status">
      {t(status)}
    </Badge>
  );
}
