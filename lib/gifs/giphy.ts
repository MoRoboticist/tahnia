/**
 * GIFs from GIPHY (founder decision 29 Nov 2026; brief updated).
 * - Searches go through our server so the API key stays private and the
 *   workplace-safe rating is always applied.
 * - Posts store only "giphy:<id>"; the image address is rebuilt from the ID,
 *   so a post can never point at another website.
 * GIPHY's terms require a visible "Powered by GIPHY" label in the picker.
 */
export const GIPHY_RATING = "g";
export const GIF_PATH_PREFIX = "giphy:";
const ID = /^[A-Za-z0-9]{6,40}$/;

export type GifResult = { id: string; title: string; previewUrl: string; width: number; height: number };

export function isGifId(id: string): boolean {
  return ID.test(id);
}

export function gifPath(id: string): string {
  return `${GIF_PATH_PREFIX}${id}`;
}

export function gifIdFromPath(path: string): string | null {
  if (!path.startsWith(GIF_PATH_PREFIX)) return null;
  const id = path.slice(GIF_PATH_PREFIX.length);
  return isGifId(id) ? id : null;
}

/** The display URL for a stored GIF (GIPHY's CDN, animated WebP). */
export function gifUrl(id: string): string {
  return `https://i.giphy.com/${id}.webp`;
}

type GiphyImage = { url?: string; width?: string; height?: string };
type GiphyItem = { id: string; title?: string; images?: Record<string, GiphyImage> };

/** Map GIPHY's API response to what the picker needs. Skips anything malformed. */
export function mapGiphyResponse(body: unknown): GifResult[] {
  const data = (body as { data?: GiphyItem[] })?.data;
  if (!Array.isArray(data)) return [];
  return data.flatMap((item) => {
    if (!item || !isGifId(item.id)) return [];
    const img = item.images?.fixed_width ?? item.images?.fixed_width_downsampled;
    if (!img?.url) return [];
    return [
      {
        id: item.id,
        title: item.title ?? "",
        previewUrl: `https://i.giphy.com/${item.id}.webp`,
        width: Number(img.width) || 200,
        height: Number(img.height) || 200,
      },
    ];
  });
}

/** Search (or trending when the query is empty). Returns null if GIPHY isn't configured. */
export async function searchGifs(
  apiKey: string | undefined,
  query: string,
  locale: "en" | "ar",
  fetcher: typeof fetch = fetch,
): Promise<GifResult[] | null> {
  if (!apiKey) return null;
  const q = query.trim().slice(0, 50);
  const params = new URLSearchParams({ api_key: apiKey, limit: "24", rating: GIPHY_RATING, lang: locale, bundle: "messaging_non_clips" });
  if (q) params.set("q", q);
  const endpoint = q ? "search" : "trending";
  const res = await fetcher(`https://api.giphy.com/v1/gifs/${endpoint}?${params}`, { next: { revalidate: 300 } } as RequestInit);
  if (!res.ok) throw new Error(`GIPHY ${res.status}`);
  return mapGiphyResponse(await res.json());
}
