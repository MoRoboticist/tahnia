import { z } from "zod";
import { rules } from "@/lib/config/rules";

/** What the browser tells the server about each file it wants to upload. */
export const mediaRequestSchema = z.object({
  kind: z.enum(["photo", "video", "voice"]),
  mimeType: z.string().regex(/^(image|video|audio)\/[a-z0-9.+-]+$/i),
  bytes: z.number().int().positive(),
  durationSeconds: z.number().nonnegative().optional(),
});
export type MediaRequest = z.infer<typeof mediaRequestSchema>;

export type MediaError = "tooMany" | "photoTooLarge" | "videoTooLarge" | "tooLong" | "wrongType";

/** Checks against the brief's media limits (lib/config/rules.ts). */
export function checkMedia(items: MediaRequest[]): MediaError | null {
  if (items.length > rules.media.maxItemsPerPost) return "tooMany";
  for (const item of items) {
    const family = item.mimeType.split("/")[0];
    if (item.kind === "photo" && family !== "image") return "wrongType";
    if (item.kind === "video" && family !== "video") return "wrongType";
    if (item.kind === "voice" && family !== "audio" && item.mimeType !== "video/webm" && item.mimeType !== "video/mp4") {
      return "wrongType";
    }
    if (item.kind === "photo" && item.bytes > rules.media.photoMaxBytes) return "photoTooLarge";
    if (item.kind !== "photo") {
      if (item.bytes > rules.media.videoOrVoiceMaxBytes) return "videoTooLarge";
      const max = item.kind === "video" ? rules.media.videoMaxSeconds : rules.media.voiceMaxSeconds;
      // Allow a little rounding slack from browser duration readings.
      if (item.durationSeconds !== undefined && item.durationSeconds > max + 0.5) return "tooLong";
    }
  }
  return null;
}

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
};

export function extensionFor(mimeType: string): string {
  return EXT[mimeType.toLowerCase().split(";")[0]!] ?? "bin";
}

/** Storage paths are always under the board's own folder. */
export function mediaPathPrefix(boardId: string) {
  return `boards/${boardId}/`;
}
