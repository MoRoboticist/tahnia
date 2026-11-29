import { describe, expect, it } from "vitest";
import { checkMedia, extensionFor } from "@/lib/posts/media";
import { moderateText } from "@/lib/moderation";

const MB = 1024 * 1024;

describe("media limits (brief → Business rules: Media)", () => {
  it("allows up to 3 items", () => {
    const photo = { kind: "photo" as const, mimeType: "image/webp", bytes: MB };
    expect(checkMedia([photo, photo, photo])).toBeNull();
    expect(checkMedia([photo, photo, photo, photo])).toBe("tooMany");
  });

  it("limits photos to 10 MB and video/voice to 50 MB and 60 seconds", () => {
    expect(checkMedia([{ kind: "photo", mimeType: "image/jpeg", bytes: 11 * MB }])).toBe("photoTooLarge");
    expect(checkMedia([{ kind: "video", mimeType: "video/mp4", bytes: 51 * MB, durationSeconds: 10 }])).toBe("videoTooLarge");
    expect(checkMedia([{ kind: "video", mimeType: "video/mp4", bytes: MB, durationSeconds: 61 }])).toBe("tooLong");
    expect(checkMedia([{ kind: "voice", mimeType: "audio/webm", bytes: MB, durationSeconds: 60 }])).toBeNull();
  });

  it("checks the file type matches the kind", () => {
    expect(checkMedia([{ kind: "photo", mimeType: "video/mp4", bytes: MB }])).toBe("wrongType");
    expect(extensionFor("audio/webm;codecs=opus")).toBe("webm");
  });
});

describe("placeholder safety check", () => {
  it("holds charity and fundraising appeals in English and Arabic", () => {
    expect(moderateText("Please donate to help with her medical bills").decision).toBe("hold");
    expect(moderateText("We're fundraising for a cause").decision).toBe("hold");
    expect(moderateText("ساهموا في جمع التبرعات لعلاجه").decision).toBe("hold");
    expect(moderateText("صدقة جارية").decision).toBe("hold");
  });

  it("approves ordinary messages", () => {
    expect(moderateText("Good luck Sara, we'll miss you!").decision).toBe("approve");
    expect(moderateText("كل عام وأنت بخير يا عمر").decision).toBe("approve");
  });
});
