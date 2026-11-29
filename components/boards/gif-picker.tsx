"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { GifResult } from "@/lib/gifs/giphy";

type State =
  | { status: "loading" }
  | { status: "ready"; results: GifResult[] }
  | { status: "unavailable" }
  | { status: "error" };

/**
 * Search GIPHY (through our /api/gifs, workplace-safe rating) and pick a GIF.
 * Shows "Powered by GIPHY", as GIPHY's terms require.
 */
export function GifPicker({ onPick, onClose }: { onPick: (gif: GifResult) => void; onClose: () => void }) {
  const t = useTranslations("composer.gifs");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [state, setState] = useState<State>({ status: "loading" });

  // Debounced search; empty query shows trending GIFs.
  useEffect(() => {
    const controller = new AbortController();
    const id = setTimeout(async () => {
      setState({ status: "loading" });
      try {
        const res = await fetch(`/api/gifs?locale=${locale}&q=${encodeURIComponent(query)}`, { signal: controller.signal });
        if (res.status === 404) return setState({ status: "unavailable" });
        if (!res.ok) return setState({ status: "error" });
        const body = (await res.json()) as { results: GifResult[] };
        setState({ status: "ready", results: body.results });
      } catch (e) {
        if (!(e instanceof DOMException && e.name === "AbortError")) setState({ status: "error" });
      }
    }, 300);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [query, locale]);

  return (
    <div className="flex flex-col gap-3 rounded-card border bg-white p-3" data-testid="gif-picker">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-600" />
          <Input
            aria-label={t("search")}
            placeholder={t("search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="ps-9"
            autoFocus
          />
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label={t("close")} onClick={onClose}>
          <X aria-hidden className="size-5" />
        </Button>
      </div>

      {state.status === "unavailable" ? <p className="text-sm text-ink-600">{t("unavailable")}</p> : null}
      {state.status === "error" ? <p className="text-sm text-danger-600">{t("error")}</p> : null}
      {state.status === "loading" ? <p className="text-sm text-ink-600" role="status">{t("loading")}</p> : null}
      {state.status === "ready" && state.results.length === 0 ? <p className="text-sm text-ink-600">{t("none")}</p> : null}

      {state.status === "ready" && state.results.length > 0 ? (
        <ul className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {state.results.map((gif) => (
            <li key={gif.id}>
              <button
                type="button"
                onClick={() => onPick(gif)}
                className="block w-full overflow-hidden rounded-input bg-cream-50 focus-visible:outline-2 focus-visible:outline-ring"
                aria-label={gif.title || t("gif")}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- animated GIPHY preview */}
                <img src={gif.previewUrl} alt="" loading="lazy" width={gif.width} height={gif.height} className="h-28 w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-end text-xs font-semibold text-ink-600">{t("poweredBy")}</p>
    </div>
  );
}
