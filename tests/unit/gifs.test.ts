import { describe, expect, it, vi } from "vitest";
import { gifIdFromPath, gifPath, gifUrl, mapGiphyResponse, searchGifs } from "@/lib/gifs/giphy";

describe("GIPHY GIFs", () => {
  it("stores only the GIF ID and rebuilds the URL from it", () => {
    expect(gifPath("abc123XYZ")).toBe("giphy:abc123XYZ");
    expect(gifIdFromPath("giphy:abc123XYZ")).toBe("abc123XYZ");
    expect(gifUrl("abc123XYZ")).toBe("https://i.giphy.com/abc123XYZ.webp");
  });

  it("rejects paths that could point elsewhere", () => {
    expect(gifIdFromPath("giphy:../../evil")).toBeNull();
    expect(gifIdFromPath("giphy:https://evil.example/x.gif")).toBeNull();
    expect(gifIdFromPath("boards/1/x.webp")).toBeNull();
  });

  it("maps GIPHY results and skips malformed ones", () => {
    const results = mapGiphyResponse({
      data: [
        { id: "good1234", title: "Party", images: { fixed_width: { url: "https://media.giphy.com/x", width: "200", height: "150" } } },
        { id: "bad id!", images: { fixed_width: { url: "x" } } },
        { id: "noimage12" },
      ],
    });
    expect(results).toEqual([{ id: "good1234", title: "Party", previewUrl: "https://i.giphy.com/good1234.webp", width: 200, height: 150 }]);
  });

  it("always asks GIPHY for the workplace-safe rating", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ data: [] })));
    await searchGifs("key", "congrats", "ar", fetcher as unknown as typeof fetch);
    const url = new URL(String((fetcher.mock.calls[0] as unknown[])[0]));
    expect(url.pathname).toBe("/v1/gifs/search");
    expect(url.searchParams.get("rating")).toBe("g");
    expect(url.searchParams.get("lang")).toBe("ar");
  });

  it("returns null when no API key is set", async () => {
    expect(await searchGifs(undefined, "x", "en")).toBeNull();
  });
});
