"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getBoardByRecipientToken } from "@/lib/posts/service";
import { sendGiftCode, verifyGiftCode } from "@/lib/gift-pot/gifts";
import { GIFT_VIEWER_COOKIE } from "@/lib/gift-pot/viewer-cookie";


export type GiftCodeState = { status: "idle" | "sent" | "noEmail" } | { status: "error"; error: "wrong" | "expired" | "tooMany" };

/** US-08: email a one-time code, then check it, before showing the gift card details. */
export async function giftCodeAction(token: string, locale: string, _prev: GiftCodeState, formData: FormData): Promise<GiftCodeState> {
  const board = await getBoardByRecipientToken(token);
  if (!board || board.status !== "revealed") return { status: "error", error: "expired" };

  if (formData.get("step") === "send") {
    return (await sendGiftCode(board)) ? { status: "sent" } : { status: "noEmail" };
  }
  const result = await verifyGiftCode(board, String(formData.get("code") ?? ""));
  if (!result.ok) return { status: "error", error: result.error };
  (await cookies()).set(GIFT_VIEWER_COOKIE, result.viewerKey, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: `/`,
    maxAge: 60 * 60 * 24 * 30,
  });
  revalidatePath(`/${locale}/r/${token}`);
  return { status: "idle" };
}
