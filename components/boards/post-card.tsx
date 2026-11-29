import { useTranslations } from "next-intl";
import { Mic } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { VisiblePost } from "@/lib/posts/service";
import { cn } from "@/lib/utils";

/** One message tile: author, text, photos, videos, voice notes. Used on the board and the reveal. */
export function PostCard({
  post,
  className,
  actions,
}: {
  post: VisiblePost;
  className?: string;
  actions?: React.ReactNode;
}) {
  const t = useTranslations("board");
  const initial = post.authorName.trim().charAt(0).toUpperCase();
  return (
    <article
      className={cn("flex flex-col gap-3 rounded-tile bg-white p-5 shadow-sm", className)}
      data-testid="post-card"
      aria-label={post.authorName}
    >
      {post.media
        .filter((m) => m.kind === "photo" && m.url)
        .map((m) => (
          // eslint-disable-next-line @next/next/no-img-element -- signed URLs change hourly; next/image would cache per URL
          <img
            key={m.path}
            src={m.url!}
            alt={m.alt || t("photoBy", { name: post.authorName })}
            loading="lazy"
            decoding="async"
            width={m.width}
            height={m.height}
            className="h-auto w-full rounded-card object-cover"
          />
        ))}
      {post.media
        .filter((m) => m.kind === "gif" && m.url)
        .map((m) => (
          // eslint-disable-next-line @next/next/no-img-element -- animated GIF from GIPHY
          <img
            key={m.path}
            src={m.url!}
            alt={m.alt || t("gifBy", { name: post.authorName })}
            loading="lazy"
            width={m.width}
            height={m.height}
            className="h-auto w-full rounded-card"
          />
        ))}
      {post.media
        .filter((m) => m.kind === "video" && m.url)
        .map((m) => (
          <video
            key={m.path}
            src={m.url!}
            controls
            playsInline
            preload="metadata"
            className="w-full rounded-card bg-ink-900"
            aria-label={t("videoBy", { name: post.authorName })}
          />
        ))}
      {post.body ? (
        <p dir="auto" className="whitespace-pre-wrap text-start text-base text-ink-900">
          {post.body}
        </p>
      ) : null}
      {post.media
        .filter((m) => m.kind === "voice" && m.url)
        .map((m) => (
          <div key={m.path} className="flex items-center gap-2">
            <Mic aria-hidden className="size-5 shrink-0 text-coral-700" />
            <audio src={m.url!} controls preload="metadata" className="w-full" aria-label={t("playVoice", { name: post.authorName })} />
          </div>
        ))}
      <footer className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-cream-50 text-sm font-semibold text-coral-700">
            {initial}
          </span>
          <span dir="auto" className="font-semibold">
            {post.authorName}
          </span>
          {post.mine ? <Badge tone="highlight">{t("you")}</Badge> : null}
          {post.mine && post.moderationStatus === "pending" ? <Badge>{t("pending")}</Badge> : null}
          {post.mine && post.moderationStatus === "held" ? <Badge tone="danger">{t("held")}</Badge> : null}
          {post.mine && post.moderationStatus === "blocked" ? <Badge tone="danger">{t("blocked")}</Badge> : null}
        </span>
        {actions}
      </footer>
      {post.mine && post.moderationStatus === "held" ? <p className="text-sm text-ink-600">{t("heldReason")}</p> : null}
      {post.mine && post.moderationStatus === "blocked" ? <p className="text-sm text-ink-600">{t("blockedReason")}</p> : null}
    </article>
  );
}
