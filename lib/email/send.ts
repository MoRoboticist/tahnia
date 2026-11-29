import "server-only";
import type { Board } from "@/lib/boards/service";
import type { Post } from "@/lib/posts/service";

/** Email sending is wired up in the reveal step of M1 (Resend or the test outbox). */
export async function sendPostEditLink(input: { board: Board; post: Post; authorKey: string; locale: "en" | "ar" }) {
  void input;
}
