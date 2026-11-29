import "server-only";
import { and, asc, eq, or } from "drizzle-orm";
import { z } from "zod";
import { rules } from "@/lib/config/rules";
import { getDb, schema as t } from "@/lib/db/client";
import type { MediaItem } from "@/lib/db/schema";
import { audit, syncBoardStatus, type Board } from "@/lib/boards/service";
import { canPost, isPublicStatus } from "@/lib/boards/status";
import { moderateText, moderationStatusFor } from "@/lib/moderation";
import { hashToken } from "@/lib/security/tokens";
import { supabasePublicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/server";
import { MEDIA_BUCKET } from "@/lib/media/storage";
import { gifIdFromPath, gifUrl } from "@/lib/gifs/giphy";
import { checkMedia, extensionFor, mediaPathPrefix, mediaRequestSchema, type MediaError, type MediaRequest } from "./media";

/**
 * Contributor actions. Contributors have no accounts: they reach a board by its
 * unguessable slug, and their own posts are recognised by an "author key" kept
 * in an httpOnly cookie (stored hashed in posts.author_token).
 */

export type Post = typeof t.posts.$inferSelect;

/** A published board by its public slug (statuses synced), or null. */
export async function getPublicBoardBySlug(slug: string): Promise<Board | null> {
  if (!/^[0-9A-Za-z]{10,64}$/.test(slug)) return null;
  const [board] = await getDb().select().from(t.boards).where(eq(t.boards.slug, slug));
  if (!board) return null;
  const synced = await syncBoardStatus(board);
  return isPublicStatus(synced.status) ? synced : null;
}

/** A board by its recipient token (statuses synced), or null. */
export async function getBoardByRecipientToken(token: string): Promise<Board | null> {
  if (!/^[0-9A-Za-z]{20,64}$/.test(token)) return null;
  const [board] = await getDb().select().from(t.boards).where(eq(t.boards.recipientToken, token));
  if (!board) return null;
  const synced = await syncBoardStatus(board);
  return isPublicStatus(synced.status) ? synced : null;
}

export type VisiblePost = Pick<Post, "id" | "authorName" | "body" | "language" | "moderationStatus" | "moderationReason" | "createdAt"> & {
  mine: boolean;
  media: (MediaItem & { url: string | null })[];
};

/** Signed, time-limited URLs for media (brief → Security). */
export async function signMedia(items: MediaItem[], expiresInSeconds = 60 * 60): Promise<(MediaItem & { url: string | null })[]> {
  if (items.length === 0) return [];
  // GIFs are shown from GIPHY by ID; only uploaded files need signed URLs.
  const stored = items.filter((m) => m.kind !== "gif");
  let byPath = new Map<string, string>();
  if (stored.length > 0 && supabasePublicEnv()) {
    const { data } = await createAdminClient()
      .storage.from(MEDIA_BUCKET)
      .createSignedUrls(stored.map((m) => m.path), expiresInSeconds);
    byPath = new Map((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
  }
  return items.map((m) => {
    if (m.kind === "gif") {
      const id = gifIdFromPath(m.path);
      return { ...m, url: id ? gifUrl(id) : null };
    }
    return { ...m, url: byPath.get(m.path) ?? null };
  });
}

/**
 * Posts a contributor may see on the board page:
 * - surprise mode on: only their own posts;
 * - otherwise: everyone's approved posts, plus their own in any state.
 */
export async function listPostsForContributor(board: Board, authorKey: string | null): Promise<VisiblePost[]> {
  const authorHash = authorKey ? hashToken(authorKey) : null;
  const own = authorHash ? eq(t.posts.authorToken, authorHash) : null;
  const approved = eq(t.posts.moderationStatus, "approved");
  const visibility = board.surpriseMode ? own : own ? or(approved, own) : approved;
  if (!visibility) return [];
  const rows = await getDb()
    .select()
    .from(t.posts)
    .where(and(eq(t.posts.boardId, board.id), visibility))
    .orderBy(asc(t.posts.createdAt));
  return Promise.all(rows.map(async (p) => toVisible(p, authorHash)));
}

/** All approved posts, for the recipient's reveal. */
export async function listPostsForReveal(board: Board): Promise<VisiblePost[]> {
  const rows = await getDb()
    .select()
    .from(t.posts)
    .where(and(eq(t.posts.boardId, board.id), eq(t.posts.moderationStatus, "approved")))
    .orderBy(asc(t.posts.createdAt));
  return Promise.all(rows.map(async (p) => toVisible(p, null)));
}

async function toVisible(p: Post, authorHash: string | null): Promise<VisiblePost> {
  return {
    id: p.id,
    authorName: p.authorName,
    body: p.body,
    language: p.language,
    moderationStatus: p.moderationStatus,
    moderationReason: p.moderationReason,
    createdAt: p.createdAt,
    mine: authorHash !== null && p.authorToken === authorHash,
    media: await signMedia(p.media),
  };
}

// ---------------------------------------------------------------------------
// Uploads
// ---------------------------------------------------------------------------

export type PrepareUploadsResult =
  | { ok: true; uploads: { path: string; token: string }[] }
  | { ok: false; error: MediaError | "closed" | "notConfigured" };

/** Signed upload URLs for up to 3 files, all inside the board's own folder. */
export async function prepareUploads(board: Board, items: MediaRequest[]): Promise<PrepareUploadsResult> {
  if (!canPost(board)) return { ok: false, error: "closed" };
  const parsed = z.array(mediaRequestSchema).safeParse(items);
  if (!parsed.success) return { ok: false, error: "wrongType" };
  const mediaError = checkMedia(parsed.data);
  if (mediaError) return { ok: false, error: mediaError };
  if (!supabasePublicEnv()) return { ok: false, error: "notConfigured" };

  const storage = createAdminClient().storage.from(MEDIA_BUCKET);
  const uploads: { path: string; token: string }[] = [];
  for (const item of parsed.data) {
    const path = `${mediaPathPrefix(board.id)}${crypto.randomUUID()}.${extensionFor(item.mimeType)}`;
    const { data, error } = await storage.createSignedUploadUrl(path);
    if (error || !data) return { ok: false, error: "notConfigured" };
    uploads.push({ path, token: data.token });
  }
  return { ok: true, uploads };
}

// ---------------------------------------------------------------------------
// Creating, editing and deleting posts
// ---------------------------------------------------------------------------

const mediaItemSchema = z.object({
  kind: z.enum(["photo", "video", "voice", "gif"]),
  path: z.string(),
  mimeType: z.string(),
  bytes: z.number().int().positive(),
  durationSeconds: z.number().nonnegative().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  alt: z.string().max(300).optional(),
});

export const postInputSchema = z.object({
  authorName: z.string().trim().min(1, "nameRequired").max(80, "nameTooLong"),
  authorEmail: z
    .union([z.literal(""), z.email("emailInvalid")])
    .optional()
    .transform((v) => (v ? v.toLowerCase() : null)),
  body: z.string().trim().max(rules.post.maxChars, "bodyTooLong"),
  language: z.enum(["en", "ar"]),
  media: z.array(mediaItemSchema).max(rules.media.maxItemsPerPost, "tooMany"),
});
export type PostInput = z.input<typeof postInputSchema>;

export type PostError =
  | "nameRequired"
  | "nameTooLong"
  | "emailInvalid"
  | "bodyTooLong"
  | "empty"
  | "tooMany"
  | "badMedia"
  | "closed"
  | "notFound"
  | "invalid";

type PostResult = { ok: true; post: Post } | { ok: false; error: PostError };

function validate(board: Board, input: PostInput) {
  const parsed = postInputSchema.safeParse(input);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message;
    const known: PostError[] = ["nameRequired", "nameTooLong", "emailInvalid", "bodyTooLong", "tooMany"];
    return { ok: false as const, error: (known.includes(msg as PostError) ? msg : "invalid") as PostError };
  }
  const values = parsed.data;
  if (!values.body && values.media.length === 0) return { ok: false as const, error: "empty" as PostError };
  const prefix = mediaPathPrefix(board.id);
  const pathOk = values.media.every((m) =>
    m.kind === "gif"
      ? gifIdFromPath(m.path) !== null
      : new RegExp(`^${prefix}[0-9a-f-]{36}\\.[a-z0-9]{2,5}$`).test(m.path),
  );
  const uploads = values.media.filter((m) => m.kind !== "gif") as MediaRequest[];
  if (!pathOk || checkMedia(uploads) || values.media.length > rules.media.maxItemsPerPost) {
    return { ok: false as const, error: "badMedia" as PostError };
  }
  return { ok: true as const, values };
}

export async function createPost(board: Board, authorKey: string, input: PostInput): Promise<PostResult> {
  if (!canPost(board)) return { ok: false, error: "closed" };
  const v = validate(board, input);
  if (!v.ok) return v;
  const moderation = moderateText(`${v.values.authorName}\n${v.values.body}`);
  const authorHash = hashToken(authorKey);
  const [post] = await getDb()
    .insert(t.posts)
    .values({
      boardId: board.id,
      authorName: v.values.authorName,
      authorEmail: v.values.authorEmail,
      authorToken: authorHash,
      body: v.values.body,
      language: v.values.language,
      media: v.values.media,
      moderationStatus: moderationStatusFor(moderation),
      moderationReason: moderation.reason,
    })
    .returning();
  await audit({
    actorToken: authorHash,
    action: "post.created",
    entity: "post",
    entityId: post!.id,
    after: { boardId: board.id, moderationStatus: post!.moderationStatus, mediaCount: post!.media.length },
    reason: moderation.reason,
  });
  return { ok: true, post: post! };
}

async function ownPost(board: Board, postId: string, authorKey: string): Promise<Post | null> {
  if (!/^[0-9a-f-]{36}$/i.test(postId)) return null;
  const [post] = await getDb()
    .select()
    .from(t.posts)
    .where(and(eq(t.posts.id, postId), eq(t.posts.boardId, board.id), eq(t.posts.authorToken, hashToken(authorKey))));
  return post ?? null;
}

export async function getOwnPost(board: Board, postId: string, authorKey: string | null) {
  return authorKey ? ownPost(board, postId, authorKey) : null;
}

/** Edit your own post until the board closes to messages. Returns media paths that were removed. */
export async function updatePost(
  board: Board,
  postId: string,
  authorKey: string,
  input: PostInput,
): Promise<(PostResult & { removedPaths?: string[] })> {
  if (!canPost(board)) return { ok: false, error: "closed" };
  const existing = await ownPost(board, postId, authorKey);
  if (!existing) return { ok: false, error: "notFound" };
  const v = validate(board, input);
  if (!v.ok) return v;
  const moderation = moderateText(`${v.values.authorName}\n${v.values.body}`);
  const [post] = await getDb()
    .update(t.posts)
    .set({
      authorName: v.values.authorName,
      authorEmail: v.values.authorEmail,
      body: v.values.body,
      language: v.values.language,
      media: v.values.media,
      moderationStatus: moderationStatusFor(moderation),
      moderationReason: moderation.reason,
    })
    .where(eq(t.posts.id, existing.id))
    .returning();
  const keep = new Set(v.values.media.map((m) => m.path));
  const removedPaths = existing.media.map((m) => m.path).filter((p) => !keep.has(p));
  await audit({
    actorToken: existing.authorToken,
    action: "post.updated",
    entity: "post",
    entityId: existing.id,
    // No message text in the append-only audit log: deleted posts must really be gone.
    before: { mediaCount: existing.media.length },
    after: { mediaCount: post!.media.length, moderationStatus: post!.moderationStatus },
  });
  return { ok: true, post: post!, removedPaths };
}

export async function deletePost(board: Board, postId: string, authorKey: string) {
  if (!canPost(board)) return { ok: false as const, error: "closed" as PostError };
  const existing = await ownPost(board, postId, authorKey);
  if (!existing) return { ok: false as const, error: "notFound" as PostError };
  await getDb().delete(t.posts).where(eq(t.posts.id, existing.id));
  await audit({
    actorToken: existing.authorToken,
    action: "post.deleted",
    entity: "post",
    entityId: existing.id,
    before: { boardId: board.id, mediaCount: existing.media.length },
  });
  return { ok: true as const, paths: existing.media.map((m) => m.path) };
}
