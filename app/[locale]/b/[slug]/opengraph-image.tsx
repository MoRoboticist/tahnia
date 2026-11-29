import { ImageResponse } from "next/og";
import { tokens } from "@/lib/design/tokens";
import { getPublicBoardBySlug } from "@/lib/posts/service";

export const alt = "Tahnia";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const hasArabic = (s: string) => /[؀-ۿ]/.test(s);

/** Readex Pro for the Latin text, subset to just the characters used. Falls back to the default font. */
async function loadFont(text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch(`https://fonts.googleapis.com/css2?family=Readex+Pro:wght@700&text=${encodeURIComponent(text)}`)
    ).text();
    const url = css.match(/src: url\((.+?)\) format/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

function Mark({ px }: { px: number }) {
  return (
    <svg width={px} height={px} viewBox="0 0 48 48">
      <path
        fill={tokens.coral500}
        d="M14 4h22c5.5 0 10 4.5 10 10v14c0 5.5-4.5 10-10 10H18l-9 7c-.8.6-2 0-1.8-1l1.5-6.6C5.6 36 2 32.4 2 28V14C2 8.5 6.5 4 12 4z"
      />
      <path
        fill={tokens.cream50}
        transform="translate(0 2)"
        d="M24 11.5c.6 4.9 2.6 6.9 7.5 7.5-4.9.6-6.9 2.6-7.5 7.5-.6-4.9-2.6-6.9-7.5-7.5 4.9-.6 6.9-2.6 7.5-7.5z"
      />
      <circle fill={tokens.saffron400} cx="40" cy="9" r="4" />
    </svg>
  );
}

/**
 * The preview image WhatsApp and other apps show for a board link (brief → US-02).
 * Satori, which draws these images, can't shape Arabic script, so Arabic titles
 * are left to the text preview (og:title) and the image shows the brand mark.
 */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const board = await getPublicBoardBySlug(slug);
  const title = board?.title ?? "";
  const showTitle = Boolean(title) && !hasArabic(title);
  const font = await loadFont(`tahnia${showTitle ? title : ""}`);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 72,
          background: tokens.cream50,
          fontFamily: font ? "Readex Pro" : undefined,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Mark px={96} />
          <span style={{ fontSize: 56, fontWeight: 700, color: tokens.ink900 }}>tahnia</span>
        </div>
        {showTitle ? (
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, color: tokens.ink900, lineHeight: 1.1 }}>{title}</div>
        ) : (
          <div style={{ display: "flex", justifyContent: "center" }}>
            <Mark px={220} />
          </div>
        )}
        <div style={{ display: "flex", height: 16, borderRadius: 8, background: tokens.coral700, width: 240 }} />
      </div>
    ),
    { ...size, fonts: font ? [{ name: "Readex Pro", data: font, weight: 700, style: "normal" }] : [] },
  );
}
