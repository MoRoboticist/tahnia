"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { hasLocale } from "next-intl";
import { z } from "zod";
import { routing, type Locale } from "@/i18n/routing";
import type { BoardFormState } from "@/components/boards/board-form";
import { boardFormFromFormData, parseBoardForm } from "@/lib/boards/form";
import {
  addCoOrganiser,
  BoardAccessError,
  cancelBoard,
  closeBoard,
  createBoard,
  deleteBoard,
  publishBoard,
  removeCoOrganiser,
  updateBoard,
  type AddCoOrganiserResult,
} from "@/lib/boards/service";
import { scheduleBoardJobs } from "@/lib/jobs/schedule";
import { removeMedia } from "@/lib/media/storage";
import { getCurrentUser } from "@/lib/supabase/server";
import { refundAll } from "@/lib/gift-pot/service";
import { chooseGift } from "@/lib/gift-pot/gifts";

function localeOf(formData: FormData): Locale {
  const v = formData.get("locale_ui");
  return typeof v === "string" && hasLocale(routing.locales, v) ? v : routing.defaultLocale;
}

async function userOrSignIn(locale: Locale) {
  const user = await getCurrentUser();
  if (!user) redirect(`/${locale}/signin?next=/${locale}/app`);
  return user;
}

const boardId = (formData: FormData) => z.uuid().parse(formData.get("boardId"));

export async function createBoardAction(locale: Locale, _prev: BoardFormState, formData: FormData): Promise<BoardFormState> {
  const user = await userOrSignIn(locale);
  const result = parseBoardForm(boardFormFromFormData(formData));
  if (!result.ok) return { errors: result.errors };
  const board = await createBoard(user.id, result.values);
  redirect(`/${locale}/app/b/${board.id}`);
}

export async function updateBoardAction(
  locale: Locale,
  id: string,
  _prev: BoardFormState,
  formData: FormData,
): Promise<BoardFormState> {
  const user = await userOrSignIn(locale);
  const result = parseBoardForm(boardFormFromFormData(formData));
  if (!result.ok) return { errors: result.errors };
  try {
    const board = await updateBoard(id, user.id, result.values);
    if (board.status !== "draft") await scheduleBoardJobs(board);
  } catch (e) {
    if (e instanceof BoardAccessError) return { errors: { form: "generic" } };
    throw e;
  }
  revalidatePath(`/${locale}/app/b/${id}`);
  return { saved: true };
}

export async function publishBoardAction(formData: FormData) {
  const locale = localeOf(formData);
  const user = await userOrSignIn(locale);
  const id = boardId(formData);
  const result = await publishBoard(id, user.id);
  if (!result.ok) redirect(`/${locale}/app/b/${id}?error=${result.error}`);
  await scheduleBoardJobs(result.board);
  redirect(`/${locale}/app/b/${id}?published=1`);
}

export async function closeBoardAction(formData: FormData) {
  const locale = localeOf(formData);
  const user = await userOrSignIn(locale);
  const id = boardId(formData);
  const board = await closeBoard(id, user.id);
  await scheduleBoardJobs(board);
  revalidatePath(`/${locale}/app/b/${id}`);
}

export async function cancelBoardAction(formData: FormData) {
  const locale = localeOf(formData);
  const user = await userOrSignIn(locale);
  const id = boardId(formData);
  await cancelBoard(id, user.id);
  // Everyone who chipped in gets a full refund, amount and fee (brief → Refunds).
  await refundAll(id, user.id);
  revalidatePath(`/${locale}/app/b/${id}`);
}

export async function deleteBoardAction(formData: FormData) {
  const locale = localeOf(formData);
  const user = await userOrSignIn(locale);
  const paths = await deleteBoard(boardId(formData), user.id);
  await removeMedia(paths);
  redirect(`/${locale}/app`);
}

export type CoOrganiserState = { result?: AddCoOrganiserResult | "invalid" };

export async function addCoOrganiserAction(
  locale: Locale,
  id: string,
  _prev: CoOrganiserState,
  formData: FormData,
): Promise<CoOrganiserState> {
  const user = await userOrSignIn(locale);
  const email = z.email().safeParse(String(formData.get("email") ?? "").trim());
  if (!email.success) return { result: "invalid" };
  const result = await addCoOrganiser(id, user.id, email.data);
  revalidatePath(`/${locale}/app/b/${id}/settings`);
  return { result };
}

export async function removeCoOrganiserAction(formData: FormData) {
  const locale = localeOf(formData);
  const user = await userOrSignIn(locale);
  const id = boardId(formData);
  await removeCoOrganiser(id, user.id, z.uuid().parse(formData.get("userId")));
  revalidatePath(`/${locale}/app/b/${id}/settings`);
}

/** Screen 7: the organiser picks the gift (payout check runs first; may be held for review). */
export async function chooseGiftAction(formData: FormData) {
  const locale = localeOf(formData);
  const user = await userOrSignIn(locale);
  const id = boardId(formData);
  const sku = z.string().regex(/^[a-z0-9-]{2,60}$/).parse(formData.get("sku"));
  const result = await chooseGift(id, user.id, sku);
  if (!result.ok) redirect(`/${locale}/app/b/${id}/gift?error=${result.error}`);
  redirect(`/${locale}/app/b/${id}?gift=${result.held ? "held" : "issued"}`);
}
