import { NextResponse, type NextRequest } from "next/server";
import { getPaymentProvider } from "@/lib/providers";
import { processPaymentEvent } from "@/lib/gift-pot/service";

/**
 * Payment provider webhook (brief → Webhooks): verify the signature, save the raw
 * event, and process it once only (idempotent by event ID).
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  let event;
  try {
    event = await getPaymentProvider().verifyWebhook(raw, request.headers);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }
  const result = await processPaymentEvent(process.env.PAYMENT_PROVIDER || "mock", event);
  return NextResponse.json({ result });
}
