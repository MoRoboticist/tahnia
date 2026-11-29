"use server";

import { revalidatePath } from "next/cache";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { ensureAuthorKey, readAuthorKey } from "@/lib/posts/author-key";
import type { MediaRequest } from "@/lib/posts/media";
import {
  createPost,
  deletePost,
  getPublicBoardBySlug,
  prepareUploads,
  updatePost,
  type PostError,
  type PostInput,
  type PrepareUploadsResult,
} from "@/lib/posts/service";
import { sendPostEditLink } from "@/lib/email/send";
import { removeMedia } from "@/lib/media/storage";

export async function prepareUploadsAction(slug: string, items: MediaRequest[]): Promise<PrepareUploadsResult> {
  const board = await getPublicBoardBySlug(slug);
  if (!board) return { ok: false, error: "closed" };
  await ensureAuthorKey();
  return prepareUploads(board, items);
}

export type SubmitPostResult =
  | { ok: true; held: boolean }
  | { ok: false; error: PostError };

export async function submitPostAction(
  slug: string,
  locale: string,
  editId: string | null,
  input: PostInput,
): Promise<SubmitPostResult> {
  const board = await getPublicBoardBySlug(slug);
  if (!board) return { ok: false, error: "closed" };
  const key = await ensureAuthorKey();
  const loc = hasLocale(routing.locales, locale) ? locale : board.locale;

  if (editId) {
    const result = await updatePost(board, editId, key, input);
    if (!result.ok) return result;
    if (result.removedPaths?.length) await removeMedia(result.removedPaths);
    revalidatePath(`/${loc}/b/${slug}`);
    return { ok: true, held: result.post.moderationStatus !== "approved" };
  }

  const result = await createPost(board, key, input);
  if (!result.ok) return result;
  if (result.post.authorEmail) {
    await sendPostEditLink({ board, post: result.post, authorKey: key, locale: loc });
  }
  revalidatePath(`/${loc}/b/${slug}`);
  return { ok: true, held: result.post.moderationStatus !== "approved" };
}

export async function deletePostAction(slug: string, locale: string, postId: string): Promise<{ ok: boolean }> {
  const board = await getPublicBoardBySlug(slug);
  const key = await readAuthorKey();
  if (!board || !key) return { ok: false };
  const result = await deletePost(board, postId, key);
  if (!result.ok) return { ok: false };
  await removeMedia(result.paths);
  revalidatePath(`/${hasLocale(routing.locales, locale) ? locale : board.locale}/b/${slug}`);
  return { ok: true };
}
