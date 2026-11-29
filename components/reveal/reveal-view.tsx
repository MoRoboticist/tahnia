"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Presentation, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/logo";
import { PostCard } from "@/components/boards/post-card";
import type { VisiblePost } from "@/lib/posts/service";

const CONFETTI = ["bg-coral-500", "bg-saffron-400", "bg-teal-600", "bg-coral-700"];

/** Opening animation, then the wall of messages or a full-screen slideshow. */
export function RevealView({ posts, intro, gift }: { posts: VisiblePost[]; intro: React.ReactNode; gift?: React.ReactNode }) {
  const t = useTranslations("reveal");
  const rtl = useLocale() === "ar";
  const [opened, setOpened] = useState(false);
  const [slide, setSlide] = useState<number | null>(null);

  const go = useCallback(
    (delta: number) => setSlide((s) => (s === null ? s : (s + delta + posts.length) % posts.length)),
    [posts.length],
  );

  useEffect(() => {
    if (slide === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSlide(null);
      // Arrow keys follow reading direction.
      if (e.key === "ArrowRight") go(rtl ? -1 : 1);
      if (e.key === "ArrowLeft") go(rtl ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slide, go, rtl]);

  if (!opened) {
    return (
      <div className="flex min-h-[70dvh] flex-col items-center justify-center gap-6 text-center">
        <div className="tahnia-pop">
          <LogoMark className="size-28" />
        </div>
        {intro}
        <Button onClick={() => setOpened(true)} data-testid="open-board" className="min-w-40">
          {t("openButton")}
        </Button>
      </div>
    );
  }

  return (
    <>
      {/* Confetti burst that fades away. Decorative only. */}
      <div aria-hidden className="tahnia-fade-out pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {Array.from({ length: 28 }, (_, i) => (
          <span
            key={i}
            className={`tahnia-confetti-piece absolute top-0 block h-3 w-2 rounded-sm ${CONFETTI[i % CONFETTI.length]}`}
            style={{ insetInlineStart: `${(i * 37) % 100}%`, animationDelay: `${(i % 7) * 90}ms` }}
          />
        ))}
      </div>

      <div className="flex flex-col gap-4">
        {gift}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" disabled={posts.length === 0} onClick={() => setSlide(0)} data-testid="slideshow">
            <Presentation aria-hidden className="size-4" />
            {t("slideshow")}
          </Button>
        </div>
        {posts.length === 0 ? (
          <p className="rounded-card bg-white p-4 text-ink-600">{t("empty")}</p>
        ) : (
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 [&>*]:mb-4 [&>*]:break-inside-avoid" data-testid="reveal-wall">
            {posts.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        )}
      </div>

      {slide !== null && posts[slide] ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("slideshow")}
          className="fixed inset-0 z-50 flex flex-col bg-ink-900/95 p-4"
          onTouchStart={(e) => ((e.currentTarget as HTMLElement).dataset.x = String(e.touches[0]!.clientX))}
          onTouchEnd={(e) => {
            const start = Number((e.currentTarget as HTMLElement).dataset.x);
            const dx = e.changedTouches[0]!.clientX - start;
            if (Math.abs(dx) > 50) go((dx < 0) !== rtl ? 1 : -1);
          }}
        >
          <div className="flex items-center justify-between text-white">
            <span className="text-sm" aria-live="polite">
              {t("position", { current: slide + 1, total: posts.length })}
            </span>
            <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" aria-label={t("close")} onClick={() => setSlide(null)}>
              <X aria-hidden className="size-6" />
            </Button>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-y-auto py-4">
            <PostCard key={posts[slide]!.id} post={posts[slide]!} className="tahnia-pop w-full max-w-xl text-lg" />
          </div>
          <div className="flex items-center justify-center gap-4">
            <Button variant="secondary" size="icon" aria-label={t("prev")} onClick={() => go(-1)}>
              <ChevronLeft aria-hidden className="size-6 rtl:rotate-180" />
            </Button>
            <Button variant="secondary" size="icon" aria-label={t("next")} onClick={() => go(1)}>
              <ChevronRight aria-hidden className="size-6 rtl:rotate-180" />
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
