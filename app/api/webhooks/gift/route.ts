import { NextResponse, type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema as t } from "@/lib/db/client";
import { verifyMockSignature, MOCK_SIGNATURE_HEADER } from "@/lib/providers/mock/payment";

/**
 * Gift provider webhook: delivery updates for issued gift cards. The mock issues
 * cards instantly and doesn't call this; a real partner (M5) will. Verified,
 * saved, and processed once only, like payment webhooks.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  try {
    verifyMockSignature(raw, request.headers.get(MOCK_SIGNATURE_HEADER), process.env.GIFT_WEBHOOK_SECRET || "tahnia-mock-gift-webhook");
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }
  const event = JSON.parse(raw) as { eventId: string; type: "gift.delivered" | "gift.failed"; providerRef: string };
  const db = getDb();
  const saved = await db
    .insert(t.webhookEvents)
    .values({ provider: process.env.GIFT_PROVIDER || "mock", eventId: event.eventId, type: event.type, payload: event })
    .onConflictDoNothing()
    .returning({ id: t.webhookEvents.id });
  if (saved.length === 0) return NextResponse.json({ result: "duplicate" });
  const status = event.type === "gift.delivered" ? "delivered" : "failed";
  await db.update(t.giftOrders).set({ status }).where(and(eq(t.giftOrders.providerRef, event.providerRef), eq(t.giftOrders.status, "issued")));
  await db.update(t.webhookEvents).set({ processedAt: new Date() }).where(eq(t.webhookEvents.id, saved[0]!.id));
  return NextResponse.json({ result: "processed" });
}
