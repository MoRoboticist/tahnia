"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Camera, Mic, Smile, Square, Trash2, Video, X } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { rules } from "@/lib/config/rules";
import type { MediaItem } from "@/lib/db/schema";
import { createClient } from "@/lib/supabase/client";
import { deletePostAction, prepareUploadsAction, submitPostAction } from "@/app/[locale]/b/[slug]/actions";
import { gifPath, type GifResult } from "@/lib/gifs/giphy";
import { GifPicker } from "./gif-picker";

/** A media item in the composer: already stored (editing), a new file to upload, or a GIF. */
type Draft = {
  key: string;
  kind: "photo" | "video" | "voice" | "gif";
  previewUrl: string;
  mimeType: string;
  bytes: number;
  durationSeconds?: number;
  width?: number;
  height?: number;
  alt: string;
  stored?: MediaItem;
  blob?: Blob;
  /** A GIF picked from GIPHY: saved as-is, nothing to upload. */
  gif?: MediaItem;
};

export type ComposerPost = {
  id: string;
  authorName: string;
  authorEmail: string;
  body: string;
  language: "en" | "ar";
  media: (MediaItem & { url: string | null })[];
};

type Props = {
  slug: string;
  locale: "en" | "ar";
  existing?: ComposerPost;
};

const STORE = "tahnia_contributor";
const MAX_SIDE = rules.media.photoMaxDimensionPx;

/** Resize photos in the browser before upload (brief → US-03), to WebP or JPEG. */
async function compressPhoto(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const toBlob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.85));
  let blob = await toBlob("image/webp");
  // Browsers that can't encode WebP return PNG instead: use JPEG there.
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
  if (!blob) throw new Error("compress");
  return { blob, width, height };
}

function mediaDuration(file: Blob, kind: "video" | "audio"): Promise<number> {
  return new Promise((resolve) => {
    const el = document.createElement(kind);
    el.preload = "metadata";
    el.onloadedmetadata = () => {
      const d = el.duration;
      URL.revokeObjectURL(el.src);
      resolve(Number.isFinite(d) ? d : 0);
    };
    el.onerror = () => resolve(0);
    el.src = URL.createObjectURL(file);
  });
}

function pickRecorderType(): string {
  const types = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"];
  return types.find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) ?? "";
}

export function Composer({ slug, locale, existing }: Props) {
  const t = useTranslations("composer");
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState(existing?.body ?? "");
  const [language, setLanguage] = useState<"en" | "ar">(existing?.language ?? locale);
  const [drafts, setDrafts] = useState<Draft[]>(
    () =>
      existing?.media.map((m) => ({
        key: m.path,
        kind: m.kind,
        previewUrl: m.url ?? "",
        mimeType: m.mimeType,
        bytes: m.bytes,
        durationSeconds: m.durationSeconds,
        width: m.width,
        height: m.height,
        alt: m.alt ?? "",
        stored: m,
      })) ?? [],
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "preparing" | "uploading" | "posting">(null);
  const [recording, setRecording] = useState<{ seconds: number } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [gifOpen, setGifOpen] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  // Remember name and email on this device for next time.
  useEffect(() => {
    if (existing) return;
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}") as { name?: string; email?: string };
      if (saved.name && nameRef.current && !nameRef.current.value) nameRef.current.value = saved.name;
      if (saved.email && emailRef.current && !emailRef.current.value) emailRef.current.value = saved.email;
    } catch {
      /* storage unavailable */
    }
  }, [existing]);

  const full = drafts.length >= rules.media.maxItemsPerPost;
  const err = (code: string) => t(`errors.${code}` as "errors.invalid");

  async function addPhoto(file: File) {
    setError(null);
    setBusy("preparing");
    try {
      const { blob, width, height } = await compressPhoto(file);
      if (blob.size > rules.media.photoMaxBytes) return setError(err("photoTooLarge"));
      setDrafts((d) => [
        ...d,
        { key: crypto.randomUUID(), kind: "photo", previewUrl: URL.createObjectURL(blob), mimeType: blob.type, bytes: blob.size, width, height, alt: "", blob },
      ]);
    } catch {
      setError(err("wrongType"));
    } finally {
      setBusy(null);
    }
  }

  function addGif(gif: GifResult) {
    setGifOpen(false);
    const item: MediaItem = { kind: "gif", path: gifPath(gif.id), mimeType: "image/webp", bytes: 1, width: gif.width, height: gif.height, alt: gif.title || undefined };
    setDrafts((d) => [...d, { key: crypto.randomUUID(), kind: "gif", previewUrl: gif.previewUrl, mimeType: "image/webp", bytes: 1, width: gif.width, height: gif.height, alt: gif.title, gif: item }]);
  }

  async function addVideo(file: File) {
    setError(null);
    if (file.size > rules.media.videoOrVoiceMaxBytes) return setError(err("videoTooLarge"));
    const duration = await mediaDuration(file, "video");
    if (duration > rules.media.videoMaxSeconds + 0.5) return setError(err("tooLong"));
    setDrafts((d) => [
      ...d,
      { key: crypto.randomUUID(), kind: "video", previewUrl: URL.createObjectURL(file), mimeType: file.type || "video/mp4", bytes: file.size, durationSeconds: duration, alt: "", blob: file },
    ]);
  }

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickRecorderType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      const started = Date.now();
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const type = (recorder.mimeType || mimeType || "audio/webm").split(";")[0]!;
        const blob = new Blob(chunks, { type });
        const seconds = Math.min((Date.now() - started) / 1000, rules.media.voiceMaxSeconds);
        setRecording(null);
        recorderRef.current = null;
        if (blob.size > rules.media.videoOrVoiceMaxBytes) return setError(err("videoTooLarge"));
        setDrafts((d) => [
          ...d,
          { key: crypto.randomUUID(), kind: "voice", previewUrl: URL.createObjectURL(blob), mimeType: type, bytes: blob.size, durationSeconds: seconds, alt: "", blob },
        ]);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording({ seconds: 0 });
    } catch {
      setError(err("micDenied"));
    }
  }

  // Recording timer: stops automatically at the 60-second limit.
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => {
      setRecording((r) => {
        if (!r) return r;
        const next = r.seconds + 1;
        if (next >= rules.media.voiceMaxSeconds) recorderRef.current?.stop();
        return { seconds: next };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [recording]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const name = nameRef.current?.value ?? "";
    const email = emailRef.current?.value ?? "";
    if (!name.trim()) return setError(err("nameRequired"));
    if (!body.trim() && drafts.length === 0) return setError(err("empty"));

    try {
      // 1. Upload new files straight to private storage with one-time signed URLs.
      const fresh = drafts.filter((d) => d.blob);
      const uploaded: MediaItem[] = [];
      if (fresh.length > 0) {
        setBusy("uploading");
        const prep = await prepareUploadsAction(
          slug,
          fresh.map((d) => ({ kind: d.kind as "photo" | "video" | "voice", mimeType: d.mimeType, bytes: d.bytes, durationSeconds: d.durationSeconds })),
        );
        if (!prep.ok) return setError(err(prep.error));
        const storage = createClient().storage.from("board-media");
        for (const [i, d] of fresh.entries()) {
          const target = prep.uploads[i]!;
          const { error: upErr } = await storage.uploadToSignedUrl(target.path, target.token, d.blob!, {
            contentType: d.mimeType,
          });
          if (upErr) return setError(err("uploadFailed"));
          uploaded.push({ kind: d.kind, path: target.path, mimeType: d.mimeType, bytes: d.bytes, durationSeconds: d.durationSeconds, width: d.width, height: d.height, alt: d.alt || undefined });
        }
      }

      // 2. Save the post.
      setBusy("posting");
      const kept = drafts.filter((d) => d.stored).map((d) => ({ ...d.stored!, alt: d.alt || undefined }));
      let next = 0;
      const media = drafts.map((d) => (d.stored ? kept.shift()! : d.gif ? d.gif : uploaded[next++]!));
      const result = await submitPostAction(slug, locale, existing?.id ?? null, {
        authorName: name,
        authorEmail: email,
        body,
        language,
        media,
      });
      if (!result.ok) return setError(err(result.error));
      try {
        localStorage.setItem(STORE, JSON.stringify({ name, email }));
      } catch {
        /* storage unavailable */
      }
      router.push(`/b/${slug}?posted=${result.held ? "held" : "1"}`);
    } catch {
      setError(err("invalid"));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!existing || !window.confirm(t("deleteConfirm"))) return;
    setBusy("posting");
    const result = await deletePostAction(slug, locale, existing.id);
    setBusy(null);
    if (!result.ok) return setError(err("invalid"));
    router.push(`/b/${slug}`);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      <Field id="authorName" label={t("name")}>
        <Input id="authorName" ref={nameRef} defaultValue={existing?.authorName ?? ""} required maxLength={80} autoComplete="name" placeholder={t("namePlaceholder")} />
      </Field>

      <Field id="body" label={t("message")}>
        <Textarea
          id="body"
          dir="auto"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxChars={rules.post.maxChars}
          counterLabel={(used, max) => t("counter", { used, max })}
          placeholder={t("messagePlaceholder")}
          rows={6}
        />
      </Field>

      <div className="flex flex-col gap-2">
        <p className="text-sm text-ink-600">{t("mediaHint")}</p>
        {drafts.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {drafts.map((d) => (
              <li key={d.key} className="flex flex-col gap-2 rounded-card border bg-white p-3">
                <div className="flex items-start gap-3">
                  {(d.kind === "photo" || d.kind === "gif") && d.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- local preview of an unsaved file
                    <img src={d.previewUrl} alt="" className="size-20 rounded-input object-cover" />
                  ) : d.kind === "video" ? (
                    <video src={d.previewUrl} className="size-20 rounded-input bg-ink-900 object-cover" muted playsInline />
                  ) : (
                    <audio src={d.previewUrl} controls className="w-full min-w-0" />
                  )}
                  <Button type="button" variant="ghost" size="icon" aria-label={t("remove")} className="ms-auto" onClick={() => setDrafts((all) => all.filter((x) => x.key !== d.key))}>
                    <X aria-hidden className="size-5" />
                  </Button>
                </div>
                {d.kind === "photo" ? (
                  <Input aria-label={t("altLabel")} placeholder={t("altLabel")} value={d.alt} maxLength={300} onChange={(e) => setDrafts((all) => all.map((x) => (x.key === d.key ? { ...x, alt: e.target.value } : x)))} />
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <input ref={photoInput} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void addPhoto(f); }} />
          <input ref={videoInput} type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void addVideo(f); }} />
          <Button type="button" variant="secondary" size="sm" disabled={full || !!busy || !!recording} onClick={() => photoInput.current?.click()}>
            <Camera aria-hidden className="size-4" />
            {t("addPhoto")}
          </Button>
          <Button type="button" variant="secondary" size="sm" disabled={full || !!busy || !!recording} onClick={() => videoInput.current?.click()}>
            <Video aria-hidden className="size-4" />
            {t("addVideo")}
          </Button>
          <Button type="button" variant="secondary" size="sm" disabled={full || !!busy || !!recording} onClick={() => setGifOpen((o) => !o)} aria-expanded={gifOpen} data-testid="add-gif">
            <Smile aria-hidden className="size-4" />
            {t("addGif")}
          </Button>
          {recording ? (
            <Button type="button" variant="primary" size="sm" onClick={() => recorderRef.current?.stop()}>
              <Square aria-hidden className="size-4" />
              {t("stopRecording", { seconds: rules.media.voiceMaxSeconds - recording.seconds })}
            </Button>
          ) : (
            <Button type="button" variant="secondary" size="sm" disabled={full || !!busy} onClick={() => void startRecording()}>
              <Mic aria-hidden className="size-4" />
              {t("recordVoice")}
            </Button>
          )}
        </div>
        {gifOpen ? <GifPicker onPick={addGif} onClose={() => setGifOpen(false)} /> : null}
      </div>

      <Field id="language" label={t("language")}>
        <Select id="language" value={language} onChange={(e) => setLanguage(e.target.value as "en" | "ar")}>
          <option value="en">{t("en")}</option>
          <option value="ar">{t("ar")}</option>
        </Select>
      </Field>

      <Field id="authorEmail" label={t("email")} hint={t("emailHint")}>
        <Input id="authorEmail" ref={emailRef} type="email" inputMode="email" dir="ltr" defaultValue={existing?.authorEmail ?? ""} autoComplete="email" />
      </Field>

      {error ? (
        <p role="alert" className="rounded-input bg-danger-600/10 px-3 py-2 text-sm text-danger-600">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!!busy || !!recording} data-testid="submit-post">
          {busy === "uploading" ? t("uploading") : busy === "preparing" ? t("preparing") : busy === "posting" ? t("posting") : existing ? t("save") : t("submit")}
        </Button>
        {existing ? (
          <Button type="button" variant="ghost" className="text-danger-600" disabled={!!busy} onClick={() => void remove()}>
            <Trash2 aria-hidden className="size-4" />
            {t("delete")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
